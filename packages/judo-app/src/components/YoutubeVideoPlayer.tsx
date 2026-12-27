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
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { LIGHT_COLORS, RADIUS, SPACE, useThemeColors } from '@/theme/colors';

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
  /** 상단 고정 상태(외부 컨트롤 독의 핀 토글 버튼용) */
  pinned?: boolean;
  /** 전달 시 컨트롤 줄 우측에 핀 토글 버튼을 렌더링한다 */
  onTogglePin?: () => void;
  /** 개인 참고 영상 등 지정 시각(초)에서 즉시 시작할 때 사용 */
  startAtOverride?: number;
}

interface PlayerEvent {
  type: 'ready' | 'state' | 'time' | 'error';
  state?: number;
  currentTime?: number;
  duration?: number;
  code?: number;
}

const YT_BASE_URL = 'https://www.youtube-nocookie.com';
// 오류 대체 카드(colors.scrim 어두운 배경) 위 고정 밝은 전경색 (YouTube RMF: 활성 WebView 위에는 사용하지 않음)
const ERROR_SCRIM_FG = LIGHT_COLORS.onAccent;
const A11Y_SCRUB_STEP_SECONDS = 5;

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
  <script src="https://www.youtube.com/iframe_api"></script>
  <script>
    var player = null;
    var timer = null;
    function send(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }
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
      pinned,
      onTogglePin,
      startAtOverride,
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
    const normalizedOverride =
      typeof startAtOverride === 'number' &&
      Number.isFinite(startAtOverride) &&
      startAtOverride >= 0
        ? Math.floor(startAtOverride)
        : undefined;
    const startAt = useMemo(
      () =>
        normalizedOverride !== undefined
          ? normalizedOverride
          : firstPlayStart(skipAt, videoPrefs.introSkip),
      [normalizedOverride, skipAt, videoPrefs.introSkip],
    );
    const startAtRef = useRef(startAt);
    startAtRef.current = startAt;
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

    const clearTimers = useCallback(() => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    }, []);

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
      const skipIntroDelay = normalizedOverride !== undefined;
      setIntroPassed(skipIntroDelay);
      introPassedRef.current = skipIntroDelay;
      pendingJumpRef.current = null;
      deferredAutoplayRef.current = false;
      return clearTimers;
    }, [videoId, normalizedOverride, retryNonce, clearTimers]);

    const runCmd = useCallback((js: string) => {
      webViewRef.current?.injectJavaScript(`window.__judoCmd && ${js}; true;`);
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
            runCmd(`window.__judoCmd('seek', ${seconds})`);
            runCmd(`window.__judoCmd('play')`);
          }
        } else {
          runCmd(`window.__judoCmd('play')`);
        }
      }
    }, [canPlay, runCmd]);

    const performJump = useCallback(
      (seconds: number, pause: boolean) => {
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
      [duration, runCmd],
    );

    useImperativeHandle(
      ref,
      () => ({
        jumpTo: (seconds: number, options?: { pause?: boolean }) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
              runCmd(`window.__judoCmd('seek', ${seconds})`);
              runCmd(`window.__judoCmd('play')`);
            }
          } else {
            runCmd(`window.__judoCmd('play')`);
          }
          return;
        }

        if (data.type === 'state') {
          if (typeof data.duration === 'number' && data.duration > 0) setDuration(data.duration);
          if (typeof data.currentTime === 'number') setCurrentTime(data.currentTime);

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
                : normalizedOverride !== undefined
                  ? normalizedOverride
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
          if (typeof data.currentTime === 'number' && !scrubbingRef.current) {
            setCurrentTime(data.currentTime);
            if (repeatingRef.current && repeatRange && data.currentTime >= repeatRange.end) {
              runCmd(`window.__judoCmd('seek', ${repeatRange.start})`);
              setCurrentTime(repeatRange.start);
            }
          }
          return;
        }

        if (data.type === 'error') {
          setErrorCode(data.code ?? -1);
          setPlaying(false);
        }
      },
      [normalizedOverride, repeatRange, runCmd, skipAt, videoPrefs.introSkip],
    );

    const togglePlay = useCallback(() => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (playing) {
        setRepeating(false);
        runCmd(`window.__judoCmd('pause')`);
        setPlaying(false);
      } else {
        if (!ready) return;
        runCmd(`window.__judoCmd('play')`);
        setPlaying(true);
      }
    }, [playing, ready, runCmd]);

    const handleStepFrame = useCallback(
      (delta: number) => {
        void Haptics.selectionAsync();
        performJump(stepFrom(currentTimeRef.current, delta), true);
      },
      [performJump],
    );

    const toggleHalfSpeed = useCallback(() => {
      void Haptics.selectionAsync();
      setRepeating(false);
      updateVideoPrefs({ halfSpeed: !videoPrefs.halfSpeed });
    }, [updateVideoPrefs, videoPrefs.halfSpeed]);

    const toggleRepeat = useCallback(() => {
      if (!repeatRange) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (repeating) {
        setRepeating(false);
      } else {
        setRepeating(true);
        runCmd(`window.__judoCmd('rate', ${REPEAT_RATE})`);
        runCmd(`window.__judoCmd('seek', ${repeatRange.start})`);
        runCmd(`window.__judoCmd('play')`);
        setCurrentTime(repeatRange.start);
        setPlaying(true);
      }
    }, [repeatRange, repeating, runCmd]);

    const toggleMute = useCallback(() => {
      void Haptics.selectionAsync();
      updateVideoPrefs({ muted: !videoPrefs.muted });
    }, [updateVideoPrefs, videoPrefs.muted]);

    const handleRetry = useCallback(() => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setRetryNonce((prev) => prev + 1);
    }, []);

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
          Animated.spring(thumbScale, {
            toValue,
            stiffness: 420,
            damping: 41,
            mass: 1,
            useNativeDriver: true,
          }).start();
          return;
        }
        Animated.timing(thumbScale, {
          toValue,
          duration: 90,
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
        scrubbingRef.current = true;
        scrubTimeRef.current = target;
        lastDetentRef.current = null;
        lastSeekSentRef.current = Date.now();
        setRepeating(false);
        setIsScrubbing(true);
        setScrubTime(target);
        setCurrentTime(target);
        animateThumb(1.3, false);
        void Haptics.selectionAsync();
        commitScrubSeek(target);
      },
      [animateThumb, barWidth, commitScrubSeek, duration, scrubTargetFromEvent],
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
      [videoId, normalizedOverride, retryNonce],
    );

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
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
          rounded && {
            borderRadius: RADIUS.lg,
            overflow: 'hidden',
            borderBottomWidth: 0,
            borderWidth: 1,
            borderColor: colors.border,
          },
        ]}
      >
        {/* 16:9 비디오 프레임 — YouTube RMF 준수: 플레이어 앞에 어떠한 덮개도 두지 않음 */}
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
                key={`${videoId}:${normalizedOverride ?? 'default'}:${retryNonce}`}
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
                onError={() => setErrorCode(-2)}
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
              <Ionicons name="videocam-off-outline" size={28} color={ERROR_SCRIM_FG} />
              <Text style={styles.errorTitle}>앱 안에서 영상을 열지 못했어요</Text>
              <Text style={styles.errorSub} lineBreakStrategyIOS="hangul-word">
                오류 코드 {errorCode} · 오프라인이거나 임베드가 제한될 수 있어요
              </Text>
              <View style={styles.errorActions}>
                <ScalePressable
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel="영상 다시 시도"
                  onPress={handleRetry}
                  contentStyle={[styles.openYtBtn, { backgroundColor: colors.accent }]}
                >
                  <Ionicons name="refresh" size={15} color={colors.onAccent} />
                  <Text
                    style={[styles.openYtBtnText, { color: colors.onAccent }]}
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
                    { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                  ]}
                >
                  <Ionicons name="logo-youtube" size={16} color={colors.text} />
                  <Text
                    style={[styles.openYtBtnText, { color: colors.text }]}
                    maxFontSizeMultiplier={1.2}
                  >
                    YouTube에서 열기
                  </Text>
                </ScalePressable>
              </View>
            </View>
          )}
        </View>

        {/* 영상 밖 상태 줄 (장면 이름 · 라벨) */}
        {(activeScene || badgeLabel) && (
          <View style={styles.statusRow}>
            {activeScene ? (
              <Text
                style={[styles.statusText, { color: colors.textSecondary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.25}
              >
                현재 장면 · {markDisplayLabel(activeScene.label)}
              </Text>
            ) : (
              <View />
            )}
            {badgeLabel && (
              <View style={[styles.statusPill, { backgroundColor: colors.surfaceSecondary }]}>
                <Text
                  style={[styles.statusPillText, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.15}
                >
                  {badgeLabel}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 커스텀 시크바 */}
        <View style={styles.scrubRow}>
          <Text
            style={[
              styles.timeText,
              { color: isScrubbing ? colors.accent : colors.textSecondary },
            ]}
            maxFontSizeMultiplier={1.15}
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
            hitSlop={{ top: 10, bottom: 10 }}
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
            <View style={[styles.barTrack, { backgroundColor: colors.surfaceSecondary }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    backgroundColor: repeating ? colors.amber : colors.accent,
                    width: `${progressRatio * 100}%`,
                  },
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
                        backgroundColor: colors.textTertiary,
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
                        backgroundColor: colors.amber,
                        borderColor: colors.surface,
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
                      backgroundColor: repeating ? colors.amber : colors.accent,
                      borderColor: colors.surface,
                      transform: [{ scale: thumbScale }],
                    },
                  ]}
                />
              )}
            </View>
          </View>
          <Text
            style={[styles.timeText, { color: colors.textSecondary, textAlign: 'right' }]}
            maxFontSizeMultiplier={1.15}
          >
            {duration > 0 ? formatVideoTime(duration) : '--:--'}
          </Text>
        </View>

        {/* 엄지 컨트롤 줄 */}
        <View style={styles.controlsRow}>
          <View style={styles.controlsGroup}>
            <ScalePressable
              scaleTo={0.92}
              accessibilityRole="button"
              accessibilityLabel={playing ? '일시정지' : '재생'}
              accessibilityState={{ disabled: !ready }}
              hitSlop={4}
              onPress={togglePlay}
              contentStyle={[
                styles.ctrlBtnPrimary,
                { backgroundColor: colors.accent, opacity: ready ? 1 : 0.5 },
              ]}
            >
              <Ionicons name={playing ? 'pause' : 'play'} size={18} color={colors.onAccent} />
            </ScalePressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="0.2초 뒤로"
              hitSlop={4}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => handleStepFrame(-FRAME_STEP_SECONDS)}
              style={({ pressed }) => [
                styles.ctrlBtn,
                { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text
                style={[styles.ctrlBtnText, { color: colors.text }]}
                maxFontSizeMultiplier={1.15}
              >
                −0.2
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="0.2초 앞으로"
              hitSlop={4}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => handleStepFrame(FRAME_STEP_SECONDS)}
              style={({ pressed }) => [
                styles.ctrlBtn,
                { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text
                style={[styles.ctrlBtnText, { color: colors.text }]}
                maxFontSizeMultiplier={1.15}
              >
                +0.2
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={videoPrefs.halfSpeed ? '0.5배속 끄기' : '0.5배속 켜기'}
              accessibilityState={{ selected: videoPrefs.halfSpeed && !repeating }}
              hitSlop={4}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={toggleHalfSpeed}
              style={({ pressed }) => [
                styles.ctrlBtn,
                {
                  backgroundColor:
                    videoPrefs.halfSpeed && !repeating
                      ? colors.accentSoft
                      : colors.surfaceSecondary,
                  borderColor: videoPrefs.halfSpeed && !repeating ? colors.accent : 'transparent',
                  borderWidth: 1,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.ctrlBtnText,
                  { color: videoPrefs.halfSpeed && !repeating ? colors.accent : colors.text },
                ]}
                maxFontSizeMultiplier={1.15}
              >
                0.5x
              </Text>
            </Pressable>

            {repeatRange && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="짓기에서 걸기까지 반복"
                accessibilityState={{ selected: repeating }}
                hitSlop={4}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={toggleRepeat}
                style={({ pressed }) => [
                  styles.ctrlBtnWide,
                  {
                    backgroundColor: repeating ? colors.amberSoft : colors.surfaceSecondary,
                    borderColor: repeating ? colors.amber : 'transparent',
                    borderWidth: 1,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons name="repeat" size={14} color={repeating ? colors.amber : colors.text} />
                <Text
                  style={[styles.ctrlBtnText, { color: repeating ? colors.amber : colors.text }]}
                  maxFontSizeMultiplier={1.15}
                >
                  반복
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.controlsGroup}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={videoPrefs.muted ? '소리 켜기' : '음소거'}
              accessibilityState={{ selected: videoPrefs.muted }}
              hitSlop={4}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={toggleMute}
              style={({ pressed }) => [
                styles.ctrlIconBtn,
                { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons
                name={videoPrefs.muted ? 'volume-mute-outline' : 'volume-high-outline'}
                size={17}
                color={videoPrefs.muted ? colors.textSecondary : colors.accent}
              />
            </Pressable>

            {onTogglePin && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={pinned ? '영상 상단 고정 해제' : '영상 상단 고정'}
                accessibilityState={{ selected: Boolean(pinned) }}
                hitSlop={4}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  void Haptics.selectionAsync();
                  onTogglePin();
                }}
                style={({ pressed }) => [
                  styles.ctrlIconBtn,
                  {
                    backgroundColor: pinned ? colors.accentSoft : colors.surfaceSecondary,
                    borderColor: pinned ? colors.accent : 'transparent',
                    borderWidth: 1,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={pinned ? 'pin' : 'pin-outline'}
                  size={16}
                  color={pinned ? colors.accent : colors.textSecondary}
                />
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="YouTube에서 열기"
              hitSlop={4}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => void Linking.openURL(youtubeWatchUrl(videoId, currentTime))}
              style={({ pressed }) => [
                styles.ctrlIconBtn,
                { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="open-outline" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* 단계 · 장면 바로가기 칩 줄 */}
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
                  accessibilityLabel={`${label}, ${timeLabel}로 이동`}
                  accessibilityState={{ selected: isNear }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    performJump(m.at, false);
                  }}
                  style={({ pressed }) => [
                    styles.shortcutChip,
                    {
                      backgroundColor: isNear
                        ? isStep
                          ? colors.amberSoft
                          : colors.accentSoft
                        : colors.surfaceSecondary,
                      borderColor: isNear ? (isStep ? colors.amber : colors.accent) : 'transparent',
                      borderWidth: 1,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={isStep ? 'locate-outline' : 'play-skip-forward-outline'}
                    size={13}
                    color={isStep ? colors.amber : colors.accent}
                  />
                  <Text
                    style={[
                      styles.shortcutText,
                      { color: isNear ? (isStep ? colors.amber : colors.accent) : colors.text },
                    ]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {label}
                  </Text>
                  <Text
                    style={[
                      styles.shortcutTime,
                      {
                        color: isNear
                          ? isStep
                            ? colors.amber
                            : colors.accent
                          : colors.textTertiary,
                      },
                    ]}
                    maxFontSizeMultiplier={1.15}
                  >
                    {timeLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  errorSub: {
    color: ERROR_SCRIM_FG,
    opacity: 0.84,
    fontSize: 12,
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
    fontSize: 13,
    fontWeight: '600',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: 4,
    gap: SPACE.sm,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusPill: {
    flexShrink: 1,
    maxWidth: '60%',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingTop: 2,
    gap: SPACE.sm,
  },
  timeText: {
    width: 44,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  barTouch: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
  },
  barTrack: {
    height: 4,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  barFill: {
    height: 4,
    borderRadius: 2,
  },
  sceneTick: {
    position: 'absolute',
    width: 2,
    height: 8,
    borderRadius: 1,
    marginLeft: -1,
  },
  stepDot: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    marginLeft: -4.5,
  },
  scrubThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    marginLeft: -6,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.md,
    paddingVertical: 4,
    gap: 4,
  },
  controlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ctrlBtnPrimary: {
    width: 34,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtn: {
    minWidth: 34,
    height: 36,
    paddingHorizontal: 4,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnWide: {
    height: 36,
    paddingHorizontal: 6,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  ctrlIconBtn: {
    width: 34,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  shortcutRow: {
    paddingHorizontal: SPACE.lg,
    paddingTop: 0,
    paddingBottom: 6,
    gap: SPACE.sm,
  },
  shortcutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 32,
    borderRadius: RADIUS.pill,
  },
  shortcutText: {
    fontSize: 13,
    fontWeight: '600',
  },
  shortcutTime: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
