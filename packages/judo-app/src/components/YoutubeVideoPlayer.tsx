import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  AppState,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { useIsFocused } from 'expo-router';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import type { IOSWebViewProps } from 'react-native-webview/lib/WebViewTypes';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import {
  FRAME_STEP_SECONDS,
  HALF_SPEED_RATE,
  POSITION_POLL_MS,
  REPEAT_RATE,
  REVEAL_AFTER_PLAYING_MS,
  firstPlayStart,
  formatVideoTime,
  introSkipFor,
  markDisplayLabel,
  repeatRangeFor,
  sceneAt,
  shortcutsFor,
  stepFrom,
  youtubeThumbnailUrl,
  youtubeWatchUrl,
  type VideoMark,
} from '@/data/video-scenes';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { EASE_OUT, PRESS, SETTLE } from '@/lib/motion';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { DISABLED_OPACITY, LIGHT_COLORS, PAGE_MARGIN, RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import {
  LOAD_TIMEOUT_ERROR_CODE,
  OFFLINE_SCRIPT_ERROR_CODE,
  PLAYER_LOAD_TIMEOUT_MS,
  WEBVIEW_ERROR_CODE,
  offlineBarMessage,
  shouldAutoCollapseError,
} from '@/lib/player-offline';

// react-native-webview v14의 generic index.d.ts가 RN 0.88 타입과 충돌해 명시적 컴포넌트 타입으로 사용한다.
const TypedWebView = WebView as unknown as React.ComponentType<
  IOSWebViewProps & {
    domStorageEnabled?: boolean;
    allowsFullscreenVideo?: boolean;
    ref?: React.Ref<{ injectJavaScript: (js: string) => void }>;
  }
>;

export interface YoutubeVideoPlayerHandle {
  jumpTo: (seconds: number, options?: { pause?: boolean }) => void;
}

interface YoutubeVideoPlayerProps {
  videoId: string;
  marks?: { steps: readonly VideoMark[]; scenes: readonly VideoMark[] };
  /** 시크바 위 상태 줄에 표시할 라벨(예: 기술명/탈출법). 영상 프레임 자체는 가리지 않는다. */
  badgeLabel?: string;
  /** true면 부모가 너비를 제한할 때 16:9 계산에서 뺀 좌우 패딩 */
  horizontalInset?: number;
  /** rounded card 안인지 (true면 모서리 둥글게) */
  rounded?: boolean;
  /** 재생 위치가 의미 있게(0.25초 이상) 바뀔 때 호출된다. 단계 카드 활성 표시에 쓴다. */
  onTimeChange?: (seconds: number) => void;
  /**
   * 이어보기 시각(초). 0보다 크면 플레이어가 준비된 뒤 이 위치로 이동해 재생한다.
   * WebView를 다시 만들지 않도록 HTML 시작값·준비 상태 초기화 의존성에는 넣지 않는다.
   */
  resumeAt?: number;
}

interface PlayerEvent {
  type: 'ready' | 'state' | 'time' | 'error';
  state?: number;
  currentTime?: number;
  duration?: number;
  code?: number;
}

const YT_BASE_URL = 'https://www.youtube-nocookie.com';
// 오류 대체 카드(colors.scrim 어두운 배경) 위 고정 흰 전경색 (onBlue는 양쪽 테마 모두 흰색) (YouTube RMF: 활성 WebView 위에는 사용하지 않음)
const ERROR_SCRIM_FG = LIGHT_COLORS.onBlue;
const A11Y_SCRUB_STEP_SECONDS = 5;
/** 이어보기 seek 후 재생이 시작되지 않았는지 한 번 확인하는 시점 */
const RESUME_RECOVERY_MS = 1500;

function buildEmbedHtml(videoId: string, start: number, mediaBg: string, pollMs: number): string {
  const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeStart = Math.max(0, Math.floor(start));
  const safeBg = /^#[0-9a-fA-F]{3,8}$/.test(mediaBg) ? mediaBg : LIGHT_COLORS.mediaBg;
  const safePollMs = Math.max(100, Math.round(pollMs));

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: ${safeBg};
      overflow: hidden;
    }
    #player {
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <div id="player"></div>
  <script>
    // send는 iframe_api 스크립트의 onerror보다 먼저 있어야 한다.
    function send(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }
    // 오프라인으로 열리면 빈 16:9 칸에서 기다리지 않고 바로 알린다.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      send({ type: 'error', code: ${OFFLINE_SCRIPT_ERROR_CODE} });
    }
  </script>
  <script src="https://www.youtube.com/iframe_api" onerror="send({type:'error',code:${OFFLINE_SCRIPT_ERROR_CODE}})"></script>
  <script>
    var player = null;
    var timer = null;
    function stopPoll() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }
    function startPoll() {
      if (timer) return;
      timer = setInterval(function() {
        if (!player || typeof player.getCurrentTime !== 'function') return;
        try {
          send({
            type: 'time',
            currentTime: player.getCurrentTime() || 0,
            duration: player.getDuration() || 0
          });
        } catch (e) {}
      }, ${safePollMs});
    }
    function onYouTubeIframeAPIReady() {
      player = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: '${safeId}',
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          playsinline: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          autoplay: 0,
          mute: 1,
          start: ${safeStart},
          origin: '${YT_BASE_URL}'
        },
        events: {
          onReady: function() {
            // iOS WKWebView 자동 재생 신뢰도를 위해 시작 전에는 음소거를 유지하고, 포커스 상태일 때만 React 쪽에서 재생을 시작한다.
            send({
              type: 'ready',
              currentTime: player.getCurrentTime() || 0,
              duration: player.getDuration() || 0
            });
          },
          onStateChange: function(e) {
            if (e.data === 1) startPoll();
            else if (e.data === 2 || e.data === 0 || e.data === -1) stopPoll();
            send({
              type: 'state',
              state: e.data,
              currentTime: player.getCurrentTime() || 0,
              duration: player.getDuration() || 0
            });
          },
          onError: function(e) {
            stopPoll();
            send({ type: 'error', code: e.data });
          }
        }
      });
    }
    window.__judoCmd = function(cmd, arg1) {
      if (!player) return;
      try {
        if (cmd === 'play') player.playVideo();
        else if (cmd === 'pause') {
          stopPoll();
          player.pauseVideo();
        }
        else if (cmd === 'seek') player.seekTo(arg1, true);
        else if (cmd === 'stepSeek') {
          stopPoll();
          player.pauseVideo();
          player.seekTo(arg1, true);
        }
        else if (cmd === 'rate') player.setPlaybackRate(arg1);
        else if (cmd === 'mute') { if (arg1) player.mute(); else player.unMute(); }
      } catch (e) {}
    };
  </script>
</body>
</html>`;
}

export const YoutubeVideoPlayer = forwardRef<YoutubeVideoPlayerHandle, YoutubeVideoPlayerProps>(
  function YoutubeVideoPlayer(
    {
      videoId,
      marks,
      badgeLabel,
      horizontalInset = 0,
      rounded = false,
      onTimeChange,
      resumeAt,
    },
    ref,
  ) {
    const colors = useThemeColors();
    const reducedMotion = useReducedMotion();
    const isFocused = useIsFocused();
    const { width } = useWindowDimensions();
    const { videoPrefs, updateVideoPrefs } = usePreferences();
    const webViewRef = useRef<{ injectJavaScript: (js: string) => void }>(null);
    const [appActive, setAppActive] = useState(AppState.currentState === 'active');
    const [retryNonce, setRetryNonce] = useState(0);
    // 오프라인 지하 도장: 실패한 영상 칸을 얇은 줄로 접어 아래 단계를 바로 보이게 한다.
    const [collapsedError, setCollapsedError] = useState(false);

    useEffect(() => {
      setCollapsedError(false);
    }, [videoId, retryNonce]);

    useEffect(() => {
      const sub = AppState.addEventListener('change', (nextState) => {
        setAppActive(nextState === 'active');
      });
      return () => sub.remove();
    }, []);

    const canPlay = isFocused && appActive;
    const canPlayRef = useRef(canPlay);
    canPlayRef.current = canPlay;

    const playerWidth = Math.max(240, width - horizontalInset * 2);
    // YouTube RMF 최소 플레이어 크기(200×200) 보장
    const playerHeight = Math.max(200, Math.round((playerWidth * 9) / 16));

    const skipAt = useMemo(() => introSkipFor(videoId), [videoId]);
    const startAt = useMemo(
      () => firstPlayStart(skipAt, videoPrefs.introSkip),
      [skipAt, videoPrefs.introSkip],
    );
    const startAtRef = useRef(startAt);
    startAtRef.current = startAt;
    const resumeAtRef = useRef(resumeAt);
    resumeAtRef.current = resumeAt;
    const effectiveMarks = marks ?? { steps: [], scenes: [] };
    const shortcuts = useMemo(() => shortcutsFor(effectiveMarks), [effectiveMarks]);
    const repeatRange = useMemo(() => repeatRangeFor(effectiveMarks.steps), [effectiveMarks.steps]);

    const [ready, setReady] = useState(false);
    const [hasPlayed, setHasPlayed] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(startAt);
    const [duration, setDuration] = useState(0);
    const [errorCode, setErrorCode] = useState<number | null>(null);
    const [repeating, setRepeating] = useState(false);
    const [barWidth, setBarWidth] = useState(playerWidth - 32);
    const [thumbFailed, setThumbFailed] = useState(false);
    const [isScrubbing, setIsScrubbing] = useState(false);
    const [scrubTime, setScrubTime] = useState(startAt);
    // 시각적 덮개 없이 0.5배속 적용 시점만 인트로 이후로 미루기 위한 플래그
    const [introPassed, setIntroPassed] = useState(false);

    const repeatingRef = useRef(repeating);
    repeatingRef.current = repeating;
    const readyRef = useRef(ready);
    readyRef.current = ready;
    const introPassedRef = useRef(introPassed);
    introPassedRef.current = introPassed;
    const playingRef = useRef(playing);
    playingRef.current = playing;
    const currentTimeRef = useRef(currentTime);
    currentTimeRef.current = currentTime;
    const scrubbingRef = useRef(false);
    const scrubTimeRef = useRef(startAt);
    const lastDetentRef = useRef<number | null>(null);
    const lastSeekSentRef = useRef(0);
    const thumbScale = useRef(new Animated.Value(0.85)).current;
    const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pendingJumpRef = useRef<{ seconds: number; pause: boolean } | null>(null);
    const deferredAutoplayRef = useRef(false);
    /**
     * 이어보기 seek 진행 중 목표 시각. 설정돼 있는 동안 YouTube가 seek 이전 위치(0:01 등)를 보고해도
     * 표시·onTimeChange 값으로 쓰지 않는다. 목표 근처 시각이 보고되면 해제한다.
     */
    const resumeTargetRef = useRef<number | null>(null);
    const resumeRecoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    /** 마지막 YT.PlayerState (-1 시작 전, 0 끝, 1 재생, 2 정지, 3 버퍼링, 5 대기) */
    const lastPlayerStateRef = useRef<number | null>(null);

    const cancelResumeRecovery = useCallback(() => {
      if (resumeRecoveryTimerRef.current) {
        clearTimeout(resumeRecoveryTimerRef.current);
        resumeRecoveryTimerRef.current = null;
      }
      resumeTargetRef.current = null;
    }, []);

    const clearTimers = useCallback(() => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      cancelResumeRecovery();
    }, [cancelResumeRecovery]);

    // 영상·지정 시작 시각이 바뀌거나 재시도할 때만 WebView 준비 상태·타이머 초기화 (introSkip 설정 토글로는 ready를 잠그지 않음)
    useEffect(() => {
      clearTimers();
      const initialStart = startAtRef.current;
      setReady(false);
      setHasPlayed(false);
      setPlaying(false);
      setCurrentTime(initialStart);
      setScrubTime(initialStart);
      setDuration(0);
      setErrorCode(null);
      setRepeating(false);
      setThumbFailed(false);
      setIntroPassed(false);
      introPassedRef.current = false;
      pendingJumpRef.current = null;
      deferredAutoplayRef.current = false;
      lastPlayerStateRef.current = null;
      // 미니 플레이어에서 돌아온 이어보기: 준비되면 seek (introSkip 시작값은 HTML에 그대로 둔다)
      const resume = resumeAtRef.current;
      if (typeof resume === 'number' && Number.isFinite(resume) && resume > 0) {
        pendingJumpRef.current = { seconds: resume, pause: false };
        setCurrentTime(resume);
        setScrubTime(resume);
      }
      return clearTimers;
    }, [videoId, retryNonce, clearTimers]);

    const runCmd = useCallback((js: string) => {
      webViewRef.current?.injectJavaScript(`window.__judoCmd && ${js}; true;`);
    }, []);

    /**
     * 준비 직후 대기 중이던 이동을 재생과 함께 적용한다. 이어보기 seek가 YouTube 로딩 스피너에서
     * 멈추는 경우(QA P2-3)를 위해, 약 1.5초 뒤에도 버퍼링·시작 전 상태로 목표를 넘기지 못했으면
     * 같은 seek+play를 한 번만 다시 보낸다. WebView는 절대 다시 불러오지 않는다.
     */
    const seekAndPlayPending = useCallback(
      (seconds: number) => {
        cancelResumeRecovery();
        resumeTargetRef.current = seconds;
        runCmd(`window.__judoCmd('seek', ${seconds})`);
        runCmd(`window.__judoCmd('play')`);
        resumeRecoveryTimerRef.current = setTimeout(() => {
          resumeRecoveryTimerRef.current = null;
          if (!canPlayRef.current) return;
          const state = lastPlayerStateRef.current;
          // 사용자가 정지했거나 영상이 끝났으면 건드리지 않는다.
          if (state === 2 || state === 0) return;
          const advanced = state === 1 && currentTimeRef.current > seconds + 0.25;
          if (advanced) return;
          runCmd(`window.__judoCmd('seek', ${seconds})`);
          runCmd(`window.__judoCmd('play')`);
        }, RESUME_RECOVERY_MS);
      },
      [cancelResumeRecovery, runCmd],
    );

    /** 이어보기 seek 중 seek 이전 위치 보고는 버리고, 목표 근처에 닿으면 가드를 푼다. */
    const acceptReportedTime = useCallback((seconds: number) => {
      const target = resumeTargetRef.current;
      if (target === null) return true;
      if (seconds >= target - 1.5) {
        resumeTargetRef.current = null;
        return true;
      }
      return false;
    }, []);

    // 탭 전환·모달 표시·화면 푸시·앱 백그라운드 진입 시 재생과 폴링을 즉시 일시정지
    useEffect(() => {
      if (!canPlay) {
        setRepeating(false);
        setPlaying(false);
        if (readyRef.current) {
          runCmd(`window.__judoCmd('pause')`);
        }
        return;
      }
      if (deferredAutoplayRef.current && readyRef.current) {
        deferredAutoplayRef.current = false;
        if (pendingJumpRef.current) {
          const { seconds, pause } = pendingJumpRef.current;
          pendingJumpRef.current = null;
          if (pause) {
            runCmd(`window.__judoCmd('stepSeek', ${seconds})`);
            setPlaying(false);
          } else {
            seekAndPlayPending(seconds);
          }
        } else {
          runCmd(`window.__judoCmd('play')`);
        }
      }
    }, [canPlay, runCmd, seekAndPlayPending]);

    const performJump = useCallback(
      (seconds: number, pause: boolean) => {
        cancelResumeRecovery();
        const clamped =
          duration > 0 ? Math.min(Math.max(0, seconds), duration) : Math.max(0, seconds);
        setCurrentTime(clamped);
        if (pause) {
          setRepeating(false);
          setPlaying(false);
          if (!readyRef.current) {
            pendingJumpRef.current = { seconds: clamped, pause: true };
            return;
          }
          runCmd(`window.__judoCmd('stepSeek', ${clamped})`);
          return;
        }
        if (!readyRef.current) {
          pendingJumpRef.current = { seconds: clamped, pause: false };
          return;
        }
        runCmd(`window.__judoCmd('seek', ${clamped})`);
        runCmd(`window.__judoCmd('play')`);
        setPlaying(true);
      },
      [cancelResumeRecovery, duration, runCmd],
    );

    useImperativeHandle(
      ref,
      () => ({
        jumpTo: (seconds: number, options?: { pause?: boolean }) => {
          performJump(seconds, options?.pause ?? false);
        },
      }),
      [performJump],
    );

    // 0.5배속은 인트로 구간이 지난 뒤(또는 정지 후) 적용해 첫 시연 진입을 늦추지 않는다.
    useEffect(() => {
      if (!ready) return;
      if (!introPassed && playing && !repeating) return;
      const rate = repeating ? REPEAT_RATE : videoPrefs.halfSpeed ? HALF_SPEED_RATE : 1;
      runCmd(`window.__judoCmd('rate', ${rate})`);
    }, [ready, introPassed, playing, repeating, videoPrefs.halfSpeed, runCmd]);

    useEffect(() => {
      if (!ready || !hasPlayed) return;
      runCmd(`window.__judoCmd('mute', ${videoPrefs.muted ? 'true' : 'false'})`);
    }, [ready, hasPlayed, videoPrefs.muted, runCmd]);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        let data: PlayerEvent;
        try {
          data = JSON.parse(event.nativeEvent.data) as PlayerEvent;
        } catch {
          return;
        }

        if (data.type === 'ready') {
          setReady(true);
          if (typeof data.duration === 'number' && data.duration > 0) setDuration(data.duration);
          // 끝 1초 안쪽으로 이어보기하면 곧바로 반복 재생으로 넘어가므로 기본 시작점에서 연다.
          if (
            pendingJumpRef.current &&
            typeof data.duration === 'number' &&
            data.duration > 0 &&
            pendingJumpRef.current.seconds >= data.duration - 1
          ) {
            pendingJumpRef.current = null;
            setCurrentTime(startAtRef.current);
          }
          if (!canPlayRef.current) {
            deferredAutoplayRef.current = true;
            runCmd(`window.__judoCmd('pause')`);
            return;
          }
          if (pendingJumpRef.current) {
            const { seconds, pause } = pendingJumpRef.current;
            pendingJumpRef.current = null;
            if (pause) {
              runCmd(`window.__judoCmd('stepSeek', ${seconds})`);
              setPlaying(false);
            } else {
              seekAndPlayPending(seconds);
            }
          } else {
            runCmd(`window.__judoCmd('play')`);
          }
          return;
        }

        if (data.type === 'state') {
          if (typeof data.duration === 'number' && data.duration > 0) setDuration(data.duration);
          lastPlayerStateRef.current = data.state ?? null;
          if (typeof data.currentTime === 'number' && acceptReportedTime(data.currentTime)) {
            setCurrentTime(data.currentTime);
          }

          // YT.PlayerState: 1 PLAYING, 2 PAUSED, 0 ENDED
          if (data.state === 1) {
            if (!canPlayRef.current) {
              runCmd(`window.__judoCmd('pause')`);
              setPlaying(false);
              return;
            }
            setHasPlayed(true);
            setPlaying(true);
            if (!introPassedRef.current && !revealTimerRef.current) {
              revealTimerRef.current = setTimeout(() => {
                revealTimerRef.current = null;
                introPassedRef.current = true;
                setIntroPassed(true);
              }, REVEAL_AFTER_PLAYING_MS);
            }
          } else if (data.state === 2) {
            setPlaying(false);
          } else if (data.state === 0) {
            if (!canPlayRef.current) {
              setPlaying(false);
              return;
            }
            const loopStart =
              repeatingRef.current && repeatRange
                ? repeatRange.start
                : videoPrefs.introSkip
                  ? skipAt
                  : 0;
            runCmd(`window.__judoCmd('seek', ${loopStart})`);
            runCmd(`window.__judoCmd('play')`);
            setCurrentTime(loopStart);
            setPlaying(true);
          }
          return;
        }

        if (data.type === 'time') {
          if (typeof data.duration === 'number' && data.duration > 0) setDuration(data.duration);
          if (
            typeof data.currentTime === 'number' &&
            !scrubbingRef.current &&
            acceptReportedTime(data.currentTime)
          ) {
            setCurrentTime(data.currentTime);
            if (repeatingRef.current && repeatRange && data.currentTime >= repeatRange.end) {
              runCmd(`window.__judoCmd('seek', ${repeatRange.start})`);
              setCurrentTime(repeatRange.start);
            }
          }
          return;
        }

        if (data.type === 'error') {
          const code = typeof data.code === 'number' ? data.code : -1;
          setErrorCode(code);
          setPlaying(false);
          // 연결 오류는 죽은 16:9 칸을 오프라인 줄로 바로 접어 01/02/03 단계를 첫 화면에 보인다.
          if (shouldAutoCollapseError(code)) setCollapsedError(true);
        }
      },
      [acceptReportedTime, repeatRange, runCmd, seekAndPlayPending, skipAt, videoPrefs.introSkip],
    );

    const togglePlay = useCallback(() => {
      if (playing) {
        cancelResumeRecovery();
        setRepeating(false);
        runCmd(`window.__judoCmd('pause')`);
        setPlaying(false);
      } else {
        if (!ready) return;
        runCmd(`window.__judoCmd('play')`);
        setPlaying(true);
      }
    }, [cancelResumeRecovery, playing, ready, runCmd]);

    const handleStepFrame = useCallback(
      (delta: number) => {
        void Haptics.selectionAsync();
        performJump(stepFrom(currentTimeRef.current, delta), true);
      },
      [performJump],
    );

    const toggleHalfSpeed = useCallback(() => {
      setRepeating(false);
      updateVideoPrefs({ halfSpeed: !videoPrefs.halfSpeed });
    }, [updateVideoPrefs, videoPrefs.halfSpeed]);

    const toggleRepeat = useCallback(() => {
      if (!repeatRange) return;
      if (repeating) {
        setRepeating(false);
      } else {
        cancelResumeRecovery();
        setRepeating(true);
        runCmd(`window.__judoCmd('rate', ${REPEAT_RATE})`);
        runCmd(`window.__judoCmd('seek', ${repeatRange.start})`);
        runCmd(`window.__judoCmd('play')`);
        setCurrentTime(repeatRange.start);
        setPlaying(true);
      }
    }, [cancelResumeRecovery, repeatRange, repeating, runCmd]);

    const toggleMute = useCallback(() => {
      updateVideoPrefs({ muted: !videoPrefs.muted });
    }, [updateVideoPrefs, videoPrefs.muted]);

    const handleRetry = useCallback(() => {
      setErrorCode(null);
      setCollapsedError(false);
      setRetryNonce((prev) => prev + 1);
    }, []);

    const handleWebViewError = useCallback(() => {
      setErrorCode(WEBVIEW_ERROR_CODE);
      setPlaying(false);
      setCollapsedError(true);
    }, []);

    // 느린 연결: 화면이 보이고 앱이 앞에 있을 때만 준비를 기다린다(뒤에 깔린 화면은 잘못 접지 않는다).
    useEffect(() => {
      if (!canPlay || ready || errorCode !== null) return;
      const timer = setTimeout(() => {
        setErrorCode(LOAD_TIMEOUT_ERROR_CODE);
        setPlaying(false);
        setCollapsedError(true);
      }, PLAYER_LOAD_TIMEOUT_MS);
      return () => clearTimeout(timer);
    }, [canPlay, ready, errorCode, videoId, retryNonce]);

    const handleSeekbarAccessibilityAction = useCallback(
      (event: AccessibilityActionEvent) => {
        if (duration <= 0) return;
        const delta =
          event.nativeEvent.actionName === 'increment'
            ? A11Y_SCRUB_STEP_SECONDS
            : event.nativeEvent.actionName === 'decrement'
              ? -A11Y_SCRUB_STEP_SECONDS
              : 0;
        if (delta === 0) return;
        void Haptics.selectionAsync();
        performJump(currentTimeRef.current + delta, !playingRef.current);
      },
      [duration, performJump],
    );

    const handleBarLayout = useCallback((e: LayoutChangeEvent) => {
      const w = e.nativeEvent.layout.width;
      if (w > 0) setBarWidth(w);
    }, []);

    const scrubTargetFromEvent = useCallback(
      (e: GestureResponderEvent) => {
        const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / barWidth));
        return ratio * duration;
      },
      [barWidth, duration],
    );

    const animateThumb = useCallback(
      (toValue: number, springRelease = false) => {
        if (reducedMotion) {
          thumbScale.stopAnimation();
          thumbScale.setValue(0.85);
          return;
        }
        thumbScale.stopAnimation();
        if (springRelease) {
          Animated.spring(thumbScale, { toValue, ...SETTLE, useNativeDriver: true }).start();
          return;
        }
        Animated.timing(thumbScale, {
          toValue,
          duration: PRESS.durationMs,
          easing: EASE_OUT,
          useNativeDriver: true,
        }).start();
      },
      [reducedMotion, thumbScale],
    );

    const commitScrubSeek = useCallback(
      (target: number) => {
        if (playingRef.current) {
          runCmd(`window.__judoCmd('seek', ${target})`);
        } else {
          runCmd(`window.__judoCmd('stepSeek', ${target})`);
        }
      },
      [runCmd],
    );

    const handleScrubGrant = useCallback(
      (e: GestureResponderEvent) => {
        if (duration <= 0 || barWidth <= 0) return;
        const target = scrubTargetFromEvent(e);
        cancelResumeRecovery();
        scrubbingRef.current = true;
        scrubTimeRef.current = target;
        lastDetentRef.current = null;
        lastSeekSentRef.current = Date.now();
        setRepeating(false);
        setIsScrubbing(true);
        setScrubTime(target);
        setCurrentTime(target);
        animateThumb(1.3, false);
        commitScrubSeek(target);
      },
      [animateThumb, barWidth, cancelResumeRecovery, commitScrubSeek, duration, scrubTargetFromEvent],
    );

    const handleScrubMove = useCallback(
      (e: GestureResponderEvent) => {
        if (!scrubbingRef.current || duration <= 0 || barWidth <= 0) return;
        const target = scrubTargetFromEvent(e);
        scrubTimeRef.current = target;
        setScrubTime(target);

        // 단계 마커를 지날 때 교차당 정확히 1회 디텐트 햅틱
        const hitStep = effectiveMarks.steps.find((m) => Math.abs(target - m.at) <= 0.45);
        if (hitStep) {
          if (lastDetentRef.current !== hitStep.at) {
            lastDetentRef.current = hitStep.at;
            void Haptics.selectionAsync();
          }
        } else {
          lastDetentRef.current = null;
        }

        const now = Date.now();
        if (now - lastSeekSentRef.current >= 150) {
          lastSeekSentRef.current = now;
          commitScrubSeek(target);
        }
      },
      [barWidth, commitScrubSeek, duration, effectiveMarks.steps, scrubTargetFromEvent],
    );

    const handleScrubRelease = useCallback(() => {
      if (!scrubbingRef.current) return;
      const finalTime = scrubTimeRef.current;
      scrubbingRef.current = false;
      lastDetentRef.current = null;
      setIsScrubbing(false);
      setCurrentTime(finalTime);
      animateThumb(0.85, true);
      commitScrubSeek(finalTime);
    }, [animateThumb, commitScrubSeek]);

    const displayTime = isScrubbing ? scrubTime : currentTime;
    const activeScene = !playing ? sceneAt(effectiveMarks.scenes, displayTime) : undefined;
    const progressRatio = duration > 0 ? Math.min(1, Math.max(0, displayTime / duration)) : 0;

    const html = useMemo(
      () => buildEmbedHtml(videoId, startAtRef.current, colors.mediaBg, POSITION_POLL_MS),
      // videoId 또는 재시도 시에만 WebView HTML 재생성 (음소거/속도/배경색은 injectJavaScript로 제어)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [videoId, retryNonce],
    );

    // 부모(기술 상세)의 단계 카드 활성 표시용. 폴링 값이 0.25초 이상 바뀔 때만 알린다.
    const onTimeChangeRef = useRef(onTimeChange);
    onTimeChangeRef.current = onTimeChange;
    const lastReportedTimeRef = useRef<number | null>(null);
    useEffect(() => {
      const cb = onTimeChangeRef.current;
      if (!cb) return;
      const last = lastReportedTimeRef.current;
      if (last !== null && Math.abs(currentTime - last) < 0.25) return;
      lastReportedTimeRef.current = currentTime;
      cb(currentTime);
    }, [currentTime]);

    useEffect(() => {
      lastReportedTimeRef.current = null;
    }, [videoId]);

    // 정지·블러·언마운트 시에는 0.25초 임계와 관계없이 마지막 위치를 한 번 더 알린다.
    // (미니 플레이어 positionSec가 0:01처럼 낡은 값에 머무르지 않도록, QA P2-7)
    const flushTimeChange = useCallback(() => {
      const cb = onTimeChangeRef.current;
      if (!cb) return;
      const latest = currentTimeRef.current;
      if (!Number.isFinite(latest)) return;
      lastReportedTimeRef.current = latest;
      cb(latest);
    }, []);

    useEffect(() => {
      if (!playing) flushTimeChange();
    }, [playing, flushTimeChange]);

    useEffect(() => {
      if (!canPlay) flushTimeChange();
    }, [canPlay, flushTimeChange]);

    useEffect(() => flushTimeChange, [flushTimeChange]);

    useEffect(() => {
      const safeBg = /^#[0-9a-fA-F]{3,8}$/.test(colors.mediaBg)
        ? colors.mediaBg
        : LIGHT_COLORS.mediaBg;
      webViewRef.current?.injectJavaScript(
        `document.documentElement.style.background='${safeBg}';document.body.style.background='${safeBg}';true;`,
      );
    }, [colors.mediaBg]);

    return (
      <View
        style={[
          styles.wrapper,
          { backgroundColor: colors.bg },
          rounded && { borderRadius: RADIUS.photo, overflow: 'hidden' },
        ]}
      >
        {errorCode !== null && collapsedError ? (
          // 접힌 오프라인 줄: WebView가 없는 상태이므로 RMF 플레이어 크기 규칙과 무관하다.
          <View style={[styles.offlineBar, { backgroundColor: colors.fill }]}>
            <Ionicons
              name="cloud-offline-outline"
              size={18}
              color={colors.t2}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[styles.offlineBarText, { color: colors.t2 }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {offlineBarMessage(errorCode)}
            </Text>
            <ScalePressable
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel="영상 다시 시도"
              hitSlop={6}
              onPress={handleRetry}
              contentStyle={[styles.offlineRetryPill, { backgroundColor: colors.ink }]}
            >
              <Text
                style={[styles.openYtBtnText, { color: colors.bg }]}
                maxFontSizeMultiplier={1.2}
              >
                다시 시도
              </Text>
            </ScalePressable>
          </View>
        ) : (
          // 16:9 비디오 프레임. YouTube RMF 준수: 플레이어 앞에 어떠한 덮개도 두지 않음
          <View style={{ width: playerWidth, height: playerHeight, backgroundColor: colors.mediaBg }}>
            {errorCode === null ? (
              <>
                {/* 포스터 썸네일은 플레이어 뒤(아래 층)에만 두어 로딩 전 배경으로만 사용 */}
                {!hasPlayed && !thumbFailed && (
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Image
                      source={{ uri: youtubeThumbnailUrl(videoId) }}
                      style={StyleSheet.absoluteFill}
                      resizeMode="cover"
                      onError={() => setThumbFailed(true)}
                    />
                  </View>
                )}
                <TypedWebView
                  key={`${videoId}:${retryNonce}`}
                  ref={webViewRef}
                  source={{ html, baseUrl: YT_BASE_URL }}
                  style={styles.webview}
                  originWhitelist={['*']}
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  javaScriptEnabled
                  domStorageEnabled
                  scrollEnabled={false}
                  bounces={false}
                  allowsFullscreenVideo={false}
                  onMessage={handleMessage}
                  onError={handleWebViewError}
                />
              </>
            ) : (
              <View style={styles.errorBox}>
                {!thumbFailed && (
                  <Image
                    source={{ uri: youtubeThumbnailUrl(videoId) }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    onError={() => setThumbFailed(true)}
                  />
                )}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
                <Ionicons
                  name="cloud-offline-outline"
                  size={28}
                  color={ERROR_SCRIM_FG}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text style={styles.errorTitle} accessibilityRole="header">
                  영상을 불러올 수 없어요
                </Text>
                <Text
                  style={styles.errorSub}
                  lineBreakStrategyIOS="hangul-word"
                  accessibilityHint={errorCode > 0 ? `오류 코드 ${errorCode}` : undefined}
                >
                  오프라인이거나 연결이 불안정해요. 아래 동작 단계를 먼저 살펴보세요.
                </Text>
                <View style={styles.errorActions}>
                  <ScalePressable
                    scaleTo={0.96}
                    accessibilityRole="button"
                    accessibilityLabel="영상 다시 시도"
                    onPress={handleRetry}
                    contentStyle={[styles.openYtBtn, { backgroundColor: colors.ink }]}
                  >
                    <Ionicons name="refresh" size={15} color={colors.bg} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                    <Text
                      style={[styles.openYtBtnText, { color: colors.bg }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      다시 시도
                    </Text>
                  </ScalePressable>
                  <ScalePressable
                    scaleTo={0.96}
                    accessibilityRole="link"
                    accessibilityLabel="YouTube에서 열기"
                    onPress={() => void Linking.openURL(youtubeWatchUrl(videoId, currentTime))}
                    contentStyle={[
                      styles.openYtBtn,
                      { backgroundColor: colors.bg, borderColor: colors.line, borderWidth: 1 },
                    ]}
                  >
                    <Ionicons name="logo-youtube" size={16} color={colors.ink} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                    <Text
                      style={[styles.openYtBtnText, { color: colors.ink }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      YouTube에서 열기
                    </Text>
                  </ScalePressable>
                </View>
                <ScalePressable
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel="오프라인 영상 영역 접기"
                  hitSlop={8}
                  onPress={() => setCollapsedError(true)}
                  contentStyle={styles.collapseLink}
                >
                  <Text style={styles.collapseLinkText} maxFontSizeMultiplier={1.2}>
                    영상 접기
                  </Text>
                </ScalePressable>
              </View>
          )}
        </View>
        )}

        {!(errorCode !== null && collapsedError) && (
          <>
        {/* 영상 밖 상태 줄 (장면 이름 · 라벨). 영상 위에는 아무것도 얹지 않는다 */}
        {(activeScene || badgeLabel) && (
          <View style={styles.statusRow}>
            {activeScene ? (
              <Text
                style={[styles.statusText, { color: colors.t2 }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
              >
                현재 장면 · {markDisplayLabel(activeScene.label)}
              </Text>
            ) : (
              <View />
            )}
            {badgeLabel && (
              <Text
                style={[styles.statusText, styles.statusBadge, { color: colors.t2 }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
              >
                {badgeLabel}
              </Text>
            )}
          </View>
        )}

        {/* 시크바: 3pt 선 + 먹색 진행, 위쪽 눈금 = 장면, 선 위 점 = 단계 */}
        <View style={styles.scrubRow}>
          <Text
            style={[styles.timeText, { color: isScrubbing ? colors.ink : colors.t2 }]}
            maxFontSizeMultiplier={1.3}
          >
            {formatVideoTime(displayTime)}
          </Text>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="재생 위치"
            accessibilityValue={{
              min: 0,
              max: Math.round(duration),
              now: Math.round(displayTime),
              text:
                duration > 0
                  ? `${formatVideoTime(displayTime)} / ${formatVideoTime(duration)}`
                  : formatVideoTime(displayTime),
            }}
            accessibilityActions={[
              { name: 'increment', label: '5초 앞으로' },
              { name: 'decrement', label: '5초 뒤로' },
            ]}
            onAccessibilityAction={handleSeekbarAccessibilityAction}
            hitSlop={{ top: 6, bottom: 6 }}
            style={styles.barTouch}
            onLayout={handleBarLayout}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={handleScrubGrant}
            onResponderMove={handleScrubMove}
            onResponderRelease={handleScrubRelease}
            onResponderTerminate={handleScrubRelease}
          >
            <View style={[styles.barTrack, { backgroundColor: colors.line }]}>
              <View
                style={[
                  styles.barFill,
                  { backgroundColor: colors.ink, width: `${progressRatio * 100}%` },
                ]}
              />
              {duration > 0 &&
                effectiveMarks.scenes.map((m, idx) => (
                  <View
                    key={`sc-${idx}-${m.at}`}
                    style={[
                      styles.sceneTick,
                      {
                        left: `${Math.min(99, (m.at / duration) * 100)}%`,
                        backgroundColor: colors.t2,
                      },
                    ]}
                  />
                ))}
              {duration > 0 &&
                effectiveMarks.steps.map((m, idx) => (
                  <View
                    key={`st-${idx}-${m.at}`}
                    style={[
                      styles.stepDot,
                      {
                        left: `${Math.min(98, (m.at / duration) * 100)}%`,
                        backgroundColor: colors.ink,
                      },
                    ]}
                  />
                ))}
              {duration > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.scrubThumb,
                    {
                      left: `${progressRatio * 100}%`,
                      backgroundColor: colors.ink,
                      transform: [{ scale: thumbScale }],
                    },
                  ]}
                />
              )}
            </View>
          </View>
          <Text
            style={[styles.timeText, { color: colors.t2, textAlign: 'right' }]}
            maxFontSizeMultiplier={1.3}
          >
            {duration > 0 ? formatVideoTime(duration) : '--:--'}
          </Text>
        </View>

        {/* 조작 줄: 같은 너비의 칸, 높이 48. 켜진 토글은 채움 알약 */}
        <View style={styles.controlsRow}>
          <View style={[styles.ctrlCol, styles.ctrlColFirst]}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel={playing ? '일시정지' : '재생'}
              accessibilityState={{ disabled: !ready }}
              onPress={togglePlay}
              contentStyle={[
                styles.playBtn,
                { backgroundColor: colors.ink, opacity: ready ? 1 : DISABLED_OPACITY },
              ]}
            >
              <Ionicons
                name={playing ? 'pause' : 'play'}
                size={22}
                color={colors.bg}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </ScalePressable>
          </View>

          <ControlCell label="0.2초 뒤로" onPress={() => handleStepFrame(-FRAME_STEP_SECONDS)}>
            <Text
              style={[styles.ctrlText, { color: colors.ink }]}
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              −0.2
            </Text>
          </ControlCell>

          <ControlCell label="0.2초 앞으로" onPress={() => handleStepFrame(FRAME_STEP_SECONDS)}>
            <Text
              style={[styles.ctrlText, { color: colors.ink }]}
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              +0.2
            </Text>
          </ControlCell>

          <ControlCell
            label={videoPrefs.halfSpeed ? '0.5배속 끄기' : '0.5배속 켜기'}
            selected={videoPrefs.halfSpeed && !repeating}
            onPress={toggleHalfSpeed}
          >
            <Text
              style={[styles.ctrlText, { color: videoPrefs.halfSpeed && !repeating ? colors.bg : colors.ink }]}
              maxFontSizeMultiplier={1.3}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              0.5x
            </Text>
          </ControlCell>

          {repeatRange && (
            <ControlCell
              label="짓기에서 걸기까지 반복"
              selected={repeating}
              onPress={toggleRepeat}
            >
              <Ionicons
                name="repeat"
                size={22}
                color={repeating ? colors.bg : colors.ink}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </ControlCell>
          )}

          <ControlCell
            label={videoPrefs.muted ? '소리 켜기' : '음소거'}
            selected={videoPrefs.muted}
            showSelectedFill={false}
            onPress={toggleMute}
          >
            <Ionicons
              name={videoPrefs.muted ? 'volume-mute-outline' : 'volume-high-outline'}
              size={22}
              color={videoPrefs.muted ? colors.t2 : colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </ControlCell>
        </View>

        {/* 바로 가기 줄: 점은 단계, 눈금은 장면 */}
        {shortcuts.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shortcutRow}
          >
            {shortcuts.map((m) => {
              const isStep = m.kind === 'step';
              const isNear = Math.abs(currentTime - m.at) < 0.6;
              const label = markDisplayLabel(m.label);
              const timeLabel = formatVideoTime(m.at).replace(/\.0$/, '');
              return (
                <Pressable
                  key={`${m.kind}-${m.at}-${m.label}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${isStep ? '단계' : '장면'} ${label}, ${timeLabel}로 이동`}
                  accessibilityState={{ selected: isNear }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => performJump(m.at, false)}
                  style={({ pressed }) => [styles.shortcut, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <View
                    style={[
                      isStep ? styles.shortcutDot : styles.shortcutTick,
                      { backgroundColor: isStep ? colors.ink : colors.t2 },
                    ]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                  <Text
                    style={[styles.shortcutText, { color: colors.ink }]}
                    maxFontSizeMultiplier={1.4}
                  >
                    {label}
                  </Text>
                  <Text
                    style={[
                      styles.shortcutTime,
                      { color: isNear ? colors.ink : colors.t2 },
                    ]}
                    maxFontSizeMultiplier={1.4}
                  >
                    {timeLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
          </>
        )}
      </View>
    );
  },
);

/** 조작 줄의 한 칸: 칸 전체(높이 48)가 누르는 곳. 켜진 토글은 채움 알약을 깐다 */
function ControlCell({
  label,
  selected,
  showSelectedFill = true,
  onPress,
  children,
}: {
  label: string;
  selected?: boolean;
  showSelectedFill?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const colors = useThemeColors();
  const filled = Boolean(selected && showSelectedFill);
  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={styles.ctrlCol}
      contentStyle={styles.ctrlCell}
    >
      {/* 켜진 토글은 먹색 알약 (안의 글자 · 아이콘은 부르는 쪽에서 bg 색으로) */}
      <View style={[styles.ctrlPill, filled ? { backgroundColor: colors.ink } : null]}>
        {children}
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingBottom: SPACE.xs,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  errorBox: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    gap: SPACE.xs,
  },
  errorTitle: {
    color: ERROR_SCRIM_FG,
    ...TYPE.body,
    fontWeight: '700',
    marginTop: 4,
  },
  errorSub: {
    color: ERROR_SCRIM_FG,
    opacity: 0.88,
    ...TYPE.small,
    textAlign: 'center',
  },
  errorActions: {
    marginTop: SPACE.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  openYtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
  },
  openYtBtnText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  collapseLink: {
    minHeight: 32,
    paddingHorizontal: SPACE.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapseLinkText: {
    color: ERROR_SCRIM_FG,
    opacity: 0.88,
    ...TYPE.small,
    fontWeight: '600',
  },
  offlineBar: {
    minHeight: 52,
    marginHorizontal: SPACE.lg,
    marginVertical: SPACE.sm,
    paddingLeft: SPACE.md,
    paddingRight: SPACE.sm,
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  offlineBarText: {
    flex: 1,
    ...TYPE.small,
    fontWeight: '600',
  },
  offlineRetryPill: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.sm,
    gap: SPACE.sm,
  },
  statusText: {
    ...TYPE.cap,
  },
  statusBadge: {
    flexShrink: 1,
    maxWidth: '60%',
  },
  scrubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.sm,
    gap: SPACE.md,
  },
  timeText: {
    ...TYPE.cap,
    minWidth: 46,
    fontVariant: ['tabular-nums'],
  },
  barTouch: {
    flex: 1,
    height: 32,
    justifyContent: 'center',
  },
  barTrack: {
    height: 3,
    borderRadius: 1.5,
    position: 'relative',
    justifyContent: 'center',
  },
  barFill: {
    height: 3,
    borderRadius: 1.5,
  },
  sceneTick: {
    position: 'absolute',
    top: -10,
    width: 1.5,
    height: 7,
    marginLeft: -0.75,
  },
  stepDot: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginLeft: -3.5,
  },
  scrubThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xs,
  },
  ctrlCol: {
    flex: 1,
    height: 48,
  },
  ctrlColFirst: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  ctrlCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlPill: {
    minWidth: 44,
    maxWidth: '100%',
    minHeight: 32,
    paddingHorizontal: SPACE.xs + 2,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlText: {
    ...TYPE.body,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  shortcutRow: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.xl,
  },
  shortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  shortcutDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  shortcutTick: {
    width: 1.5,
    height: 10,
  },
  shortcutText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  shortcutTime: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
});
