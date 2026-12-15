import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Slider } from '@astryxdesign/core/Slider';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Token } from '@astryxdesign/core/Token';
import { VStack } from '@astryxdesign/core/VStack';
import {
  FRAME_STEP_SECONDS,
  HALF_SPEED_RATE,
  POSITION_POLL_MS,
  REVEAL_AFTER_PLAYING_MS,
  SCRUB_SEEK_MS,
  YOUTUBE_NOCOOKIE_HOST,
  firstPlayStart,
  formatVideoTime,
  halfSpeedPreference,
  introSkipFor,
  introSkipPreference,
  loadYouTubeIframeApi,
  marksFor,
  sceneAt,
  shortcutsFor,
  mutePreference,
  playerVarsFor,
  stepFrom,
  youtubeThumbnailUrl,
  type VideoMark,
} from '../lib/youtube';
import { PauseIcon, PlayIcon, SpeakerOffIcon, SpeakerOnIcon } from './MediaIcons';
import { APP_TOKENS, NARROW_SCREEN_QUERY } from '../design-tokens';

interface VideoPlayerProps {
  videoId: string;
  /** 영상이 무엇인지. 재생 버튼과 iframe의 접근성 이름에 쓴다. */
  title: string;
  /**
   * 화면에 들어오면 소리 없이 바로 재생한다(기획서 「새 기능 5」 2026-12-06 결정, 톱니 시트에서 끔).
   * false면 정지 화면 위 「재생」을 눌러야 재생한다.
   */
  autoplay?: boolean;
  /**
   * 위에 시트가 떠 있어 잠시 쉬는 중(헷갈리는 기술 시트, 스펙 7-4). 재생 중이면 멈추고, 풀리면 우리가 멈춘 것만 다시 튼다.
   * 영상 두 개가 동시에 소리 내지 않게 한다.
   */
  isSuspended?: boolean;
  /**
   * 단계·장면 자리. 없으면 `VIDEO_SCENES`(표의 「S씨 확인」 줄)에서 찾는다. 시험 데이터를 넣을 때만 넘긴다.
   */
  marks?: readonly VideoMark[];
  /**
   * 영상 칸 높이 상한(CSS 길이, 예 `'24svh'`). 폭을 높이 × 16/9로 줄여 가운데 둔다(16:9 그대로).
   * 헷갈리는 기술 시트만 쓴다: 320×568에서 「무엇이 다른지」 첫 문장이 첫 화면에 들어오게(2026-12-15).
   * 24svh는 375×812에서 195px라 그 폭의 영상(192px)은 줄지 않는다. 영상 도구 줄은 폭을 그대로 쓴다.
   */
  maxHeight?: string;
}

const YT_ENDED = 0;
const YT_PLAYING = 1;
const YT_PAUSED = 2;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 크기 규칙(4라운드 제보 「유튜브 프레임이 이상함」 수정).
 *
 * 바깥은 Astryx `AspectRatio`(aspect-ratio 16/9, 폭 100%)다. 그 안쪽 자식 칸은 Astryx가 absolute·100%로 채운다.
 * 정지 화면·플레이어·덮개는 모두 그 칸을 같이 쓰도록 `inset: 0`으로 겹친다.
 *
 * 전에는 플레이어 자리(div)에 높이가 없어서, IFrame API가 만든 iframe의 `height="100%"`가 기준을 잃고
 * 브라우저 기본값 150px로 떨어졌다. 그래서 iframe이 위에 납작하게 붙고(약 2.75:1), 유튜브가 영상을 좌우
 * 검은 띠로 줄이고, 아래에 빈 칸이 남았다. 지금은 iframe에도 직접 absolute·100%를 걸어 칸을 그대로 채운다.
 * 칸 밖으로는 `overflow: hidden`으로 잘라, iOS Safari가 iframe을 내용 폭으로 늘려도 페이지가 넓어지지 않는다.
 * 검증: `scripts/ui-check.mjs`(폭 320·375·768·1280에서 재생 전후 iframe 높이 = 폭 × 9/16, 가로 넘침 없음).
 */
/** 표시가 사라진 뒤 조금 더 기다렸다 멈춘다(사라지는 페이드) */
const HOLD_MARGIN_MS = 300;

const LAYER: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const STAGE: CSSProperties = { ...LAYER, overflow: 'hidden', borderRadius: APP_TOKENS.videoRadius };
const POSTER_IMAGE: CSSProperties = { ...LAYER, objectFit: 'cover', display: 'block' };

/**
 * 정지 화면 덮개. 재생이 시작돼도 YouTube 시작 표시(제목·채널 바, 가운데 일시정지)가 사라질 때까지
 * (`REVEAL_AFTER_PLAYING_MS`) 덮고 있다가 페이드로 걷는다. 5라운드 모션 토큰(225ms, --ease-standard),
 * 동작 줄이기 설정이면 바로.
 */
function posterLayer(isShown: boolean): CSSProperties {
  return {
    ...LAYER,
    opacity: isShown ? 1 : 0,
    pointerEvents: isShown ? 'auto' : 'none',
    transition: prefersReducedMotion() ? 'none' : 'opacity var(--duration-medium-min) var(--ease-standard)',
  };
}
const IFRAME_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  inset: '0',
  width: '100%',
  height: '100%',
  maxWidth: '100%',
  border: '0',
  display: 'block',
  // YouTube 자체 단추(일시정지 화면의 추천 영상, 「동영상 더보기」, 공유)가 뜨지 않게 iframe은 누를 수 없게 둔다.
  // 소리·멈춤은 우리 덮개와 아래 단추가 맡는다(7라운드 제보).
  pointerEvents: 'none',
};
/** 재생 중 영상 위를 덮는 투명 버튼. 누르면 소리를 켜고 끈다. */
const COVER: CSSProperties = {
  ...LAYER,
  margin: 0,
  padding: APP_TOKENS.videoOverlayPadding,
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  display: 'flex',
  // 아래 오른쪽: 위 양쪽은 강도관·IJF 로고, 아래 왼쪽은 영상 제목 자막이 있는 자리다.
  alignItems: 'flex-end',
  justifyContent: 'flex-end',
  WebkitTapHighlightColor: 'transparent',
};

/**
 * 덮개 위 상태 자리(오른쪽 아래). 준비 중에는 「영상 준비 중」, 덮개가 걷히면 같은 자리에 「눌러서 소리 켜기」(COVER)가 온다.
 * 상태 표시가 한 자리에서 바뀌게 둔다(디자인 라운드 6, 3-3). 누르는 것이 아니라 표시라 포인터를 받지 않는다.
 */
/**
 * 영상 도구 한 줄의 단추. 안쪽 여백을 줄이고 남는 폭은 나눠 갖되 **줄어들지는 않는다**(줄면 글자가 말줄임된다, 2차 써 보기 후속).
 * 높이는 lg(44px) 그대로, 폭도 44px 밑으로 가지 않는다.
 */
const TOOL: CSSProperties = {
  flex: '1 0 auto',
  minWidth: APP_TOKENS.videoToolMinWidth,
  paddingInline: APP_TOKENS.videoToolPaddingInline,
};
/**
 * 이보다 좁으면(Z씨 결정): 0.5배는 체크 없이 눌린 모양(primary)만, 재생/멈춤과 소리는 아이콘만(이름은 aria-label).
 * ±0.2초는 글자를 남긴다.
 */
const NARROW_QUERY = NARROW_SCREEN_QUERY;

function useIsNarrow(): boolean {
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(NARROW_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(NARROW_QUERY);
    const update = () => setIsNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isNarrow;
}

/**
 * 멈췄을 때 장면 이름 자리(스펙 9-2-3): 영상 왼쪽 위. 아래쪽은 발이 있어 비우고, 오른쪽 아래는 「눌러서 소리 켜기」「영상 준비 중」 자리다.
 * 표시라 포인터를 받지 않는다.
 */
const SCENE_SLOT: CSSProperties = {
  position: 'absolute',
  top: APP_TOKENS.videoSceneInset,
  left: APP_TOKENS.videoSceneInset,
  pointerEvents: 'none',
};

const STATUS_SLOT: CSSProperties = {
  ...LAYER,
  padding: APP_TOKENS.videoOverlayPadding,
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'flex-end',
  pointerEvents: 'none',
};

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * YouTube 영상. judo 사전 앱의 `VideoEmbed`를 옮겼다(설계 9-7 커스텀 목록).
 *
 * - 자동 재생(기본): 화면에 들어오면 **소리 없이** 재생한다. 덮개가 걷힐 때 첫 시연이 보이도록 인트로 건너뛰기 지점보다
 *   덮개 시간만큼 앞에서 틀고(`firstPlayStart`), 끝나면 건너뛰기 지점으로 돌아가 핵심 구간을 반복한다. 영상을 누르면 소리가 켜진다. 화면 밖으로 나가면 멈추고 돌아오면 이어 간다.
 * - 재생 전과 불러오는 동안에는 YouTube 정지 화면(`mqdefault`)을 깐다. 오프라인이면 깨진 그림 대신 차분한 자리 표시.
 * - iOS 저전력 모드처럼 무음 자동 재생까지 막히면 정지 화면 위 「재생」 버튼으로 돌아간다.
 * - 영상 도구(스펙 7-3, 2차 써 보기): 한 줄 고정 「0.5배」(기기 설정, 기술을 옮겨도 유지) · 「−0.2초」 · 「멈춤」↔「재생」 · 「+0.2초」 · 「소리」.
 *   ±0.2초는 늘 보이고(덮개가 한 번 걷힌 뒤 누를 수 있다), 재생 중에 누르면 멈춘 뒤 그만큼 옮긴다. 폭이 360 미만이면 「소리」는 아이콘만.
 *   「인트로 건너뛰기」는 톱니 시트 「영상」 묶음으로 옮겼다(늘 켜 두는 설정).
 *   0.5배는 덮개가 걷힌 뒤에 건다. 덮개 동안은 1배라야 걷히는 순간 첫 시연이 나온다(`firstPlayStart`).
 *   멈추면 그 프레임에 선다: 멈춘 시각으로 다시 seekTo해 YouTube 일시정지 표시를 지우고, 정지 화면 덮개는 다시 덮지 않는다
 *   (덮으면 썸네일, 곧 던지기 전 첫 장면이 멈춘 프레임을 가렸다. 2차 써 보기 1번 버그, scripts/check-video-pause.mjs).
 * - 「영상 준비 중」은 재생이 시작되면(PLAYING) 내린다. 덮개는 YouTube 시작 표시가 사라질 때까지 조금 더 덮는다.
 *
 * YT.Player가 DOM 노드를 iframe으로 바꿔 끼우므로 div가 필요하다. 그래서 화면 파일(`screens/`)이
 * 아니라 `components/`에 격리했다(설계 가정 A3).
 */
export default function VideoPlayer({ videoId, title, autoplay = true, isSuspended = false, marks, maxHeight }: VideoPlayerProps) {
  // 시트가 떠 있는 채로 열리면(#/tech/:id/vs로 바로 들어오면) 자동 재생을 미룬다. `autoplay: 1`이라 플레이어를 만들면
  // onReady 전에 이미 돌기 시작해, 시트 영상과 상세 영상이 함께 재생됐다. 시트가 내려가면 그때 만든다(deferredBySuspend)
  const [isRequested, setIsRequested] = useState(() => autoplay && isOnline() && !isSuspended);
  /** 사용자가 직접 「재생」을 눌렀는지. 눌렀으면 소리 설정을 따르고, 자동이면 늘 무음으로 시작한다. */
  const [isManual, setIsManual] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  /** 덮개를 걷었는지(재생 시작 뒤 YouTube 표시가 사라진 다음) */
  const [isRevealed, setIsRevealed] = useState(false);
  /** 사용자가 「멈춤」을 눌렀는지. 멈추면 덮개와 재생 단추를 다시 덮는다(YouTube 일시정지 화면의 추천 영상을 가린다) */
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [online, setOnline] = useState(isOnline);
  const [attempt, setAttempt] = useState(0);
  const [muted, setMuted] = useState(true);
  const [isHalfSpeed, setIsHalfSpeed] = useState(() => halfSpeedPreference.get());
  /** 멈춘 뒤 ‹ ›로 한 칸씩 보는 중. 덮개를 걷어 프레임을 보인다. 「재생」이면 끝난다 */
  const [isStepping, setIsStepping] = useState(false);
  /**
   * 이 플레이어에서 덮개가 한 번이라도 걷혔는지. 단계·장면 줄은 이때부터 보인다. 재생 시작 직후(YouTube 시작 표시가 아직 있을 때)
   * 멈추면 제목 바·큰 재생 단추가 프레임 위에 그대로 남는다(헤드리스 확인). 그래서 시작 표시가 사라진 뒤에만 옮겨 멈추게 한다.
   */
  const [hasRevealed, setHasRevealed] = useState(false);
  /** 마지막으로 옮긴 자리. 멈춘 채 seekTo한 직후 getCurrentTime이 옛 값을 줄 수 있어 이어 누를 때 이 값을 쓴다 */
  const stepCursor = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const revealTimer = useRef<number | null>(null);
  const suspendedRef = useRef(isSuspended);
  /** 시트 때문에 우리가 멈췄는지. 풀리면 이것만 다시 튼다 */
  const pausedBySuspend = useRef(false);
  /** 시트 때문에 자동 재생(플레이어 만들기)을 미뤘는지. 풀리면 그때 요청한다 */
  const deferredBySuspend = useRef(isSuspended && autoplay);
  /** 자동 재생 요청. 시트가 떠 있으면 미뤄 두고 플레이어를 만들지 않는다 */
  const requestAutoplay = () => {
    if (suspendedRef.current) {
      deferredBySuspend.current = true;
      setIsRequested(false);
    } else {
      deferredBySuspend.current = false;
      setIsRequested(true);
    }
  };
  /**
   * 사용자가 「멈춤」·‹ ›로 멈췄는지(onStateChange가 읽는다). 이때는 덮개를 다시 덮지 않는다: 덮개는 YouTube 정지 화면
   * (mqdefault, 대개 던지기 전 첫 장면)이라 덮으면 멈춘 프레임 대신 처음 장면이 보였다(2차 써 보기 1번 버그).
   */
  const userPausedRef = useRef(false);
  /**
   * YouTube 표시(제목 바·가운데 단추·아래 영상 띠)가 떠 있을 수 있는 때까지(ms). 재생이 시작되거나 이어질 때마다 그 뒤
   * `REVEAL_AFTER_PLAYING_MS` 동안 뜬다. 이 사이에 멈추면 표시가 멈춘 프레임 위에 그대로 남고, 옮겨도(seek) 지워지지 않는다(헤드리스 확인).
   */
  const chromeUntil = useRef(0);
  /** 표시가 사라지길 기다렸다 멈추는 타이머(`holdFrame`) */
  const holdTimer = useRef<number | null>(null);
  /** 멈춤을 눌렀지만 표시가 사라지길 기다리는 중. 그동안 덮개를 덮어 둔다 */
  const [isHolding, setIsHolding] = useState(false);
  const isNarrow = useIsNarrow();
  /** 막대 손잡이 자리(초)와 영상 길이(스펙 9-2-1). 길이는 메타데이터가 오면 채운다 */
  const [pos, setPos] = useState(0);
  const [duration, setDuration] = useState(0);
  /**
   * 방금 누른 바로 가기(S씨 써 보기 6). 그 칩은 눌린 표시(남색 채움)로 남고, 멈춘 프레임 위 장면 이름도 이 이름을 쓴다
   * (「걸기」를 눌렀는데 그 자리 장면 「옆 가까이」가 뜨지 않게). ±0.2초·막대로 다른 곳으로 옮기면 풀린다.
   */
  const [activeMark, setActiveMark] = useState<VideoMark | null>(null);
  /**
   * 영상이 준비되기 전에 누른 바로 가기(2026-12-16 PO 결정). 재생이 시작되면(PLAYING) 그 자리로 가서 멈춘다(`holdFrame`).
   * 그 사이 칩은 눌린 표시(`activeMark`)로 남는다. 다른 칩을 누르면 바뀌고, 다른 기술로 옮기면 비운다.
   */
  const pendingMark = useRef<VideoMark | null>(null);
  /** 막대를 끄는 중(손을 떼기 전). 그동안은 재생 위치를 읽어 손잡이를 옮기지 않는다 */
  const [isScrubbing, setIsScrubbing] = useState(false);
  const scrubbingRef = useRef(false);
  /** 끄는 동안 마지막으로 seekTo한 때(ms). `SCRUB_SEEK_MS`에 한 번만 옮긴다 */
  const lastScrubSeek = useRef(0);

  // 재생 위치를 읽어 손잡이를 옮긴다. 멈춰 옮긴 자리(stepCursor)가 있으면 그 값(멈춘 채 seekTo한 직후 getCurrentTime은 옛 값일 수 있다)
  useEffect(() => {
    const id = window.setInterval(() => {
      const player = playerRef.current;
      if (player === null || scrubbingRef.current) return;
      try {
        const d = player.getDuration();
        if (d > 0) setDuration((old) => (old === d ? old : d));
        const t = stepCursor.current ?? player.getCurrentTime();
        setPos((old) => (old === t ? old : t));
      } catch {
        // 플레이어가 아직 준비되지 않았다
      }
    }, POSITION_POLL_MS);
    return () => window.clearInterval(id);
  }, [videoId]);

  useEffect(() => {
    suspendedRef.current = isSuspended;
    if (!isSuspended && deferredBySuspend.current) {
      deferredBySuspend.current = false;
      setIsRequested(true);
      return;
    }
    const player = playerRef.current;
    if (player === null) return;
    if (isSuspended) {
      if (player.getPlayerState() === YT_PLAYING) {
        pausedBySuspend.current = true;
        player.pauseVideo();
      }
    } else if (pausedBySuspend.current) {
      pausedBySuspend.current = false;
      player.playVideo();
    }
  }, [isSuspended]);

  // 다른 기술로 옮겨 가면 처음 상태로 돌린다.
  useEffect(() => {
    deferredBySuspend.current = false;
    if (autoplay && isOnline()) requestAutoplay();
    else setIsRequested(false);
    setIsManual(false);
    setIsPlaying(false);
    setIsRevealed(false);
    setIsUserPaused(false);
    userPausedRef.current = false;
    setIsStepping(false);
    setIsHolding(false);
    setActiveMark(null);
    pendingMark.current = null;
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    stepCursor.current = null;
    scrubbingRef.current = false;
    setIsScrubbing(false);
    setPos(0);
    setDuration(0);
    setHasError(false);
    setPosterFailed(false);
    // autoplay는 기술을 열 때의 값만 따른다. 보는 도중 설정을 바꿔도 지금 영상은 그대로 둔다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // 지하철에서 연결이 끊겼다 돌아오면 정지 화면과 자동 재생을 다시 시도한다.
  useEffect(() => {
    const up = () => {
      setOnline(true);
      setPosterFailed(false);
      if (autoplay) requestAutoplay();
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, [autoplay]);

  useEffect(() => {
    if (!isRequested) return undefined;
    let cancelled = false;
    let player: YT.Player | null = null;
    let observer: IntersectionObserver | null = null;
    /** 화면 밖이라 우리가 멈췄는지. 돌아오면 이것만 다시 튼다(사용자가 멈춘 건 건드리지 않는다). */
    let pausedByScroll = false;
    const container = containerRef.current;
    const startMuted = !isManual || mutePreference.get();

    loadYouTubeIframeApi()
      .then((api) => {
        if (cancelled || container === null) return;
        const skipTo = introSkipFor(videoId);
        const startSeconds = firstPlayStart(skipTo, introSkipPreference.get());
        const clearReveal = () => {
          if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
          revealTimer.current = null;
        };

        // YT.Player는 넘겨받은 노드를 iframe으로 "교체"한다. React가 관리하는 노드를 넘기면
        // 언마운트 때 React가 이미 사라진 노드를 지우려다 NotFoundError를 낸다.
        const host = document.createElement('div');
        Object.assign(host.style, IFRAME_STYLE);
        container.appendChild(host);

        player = new api.Player(host, {
          videoId,
          host: YOUTUBE_NOCOOKIE_HOST,
          width: '100%',
          height: '100%',
          playerVars: playerVarsFor({
            auto: !isManual,
            muted: startMuted,
            start: startSeconds,
            origin: window.location.origin,
          }),
          events: {
            onReady: (event) => {
              // API가 붙인 width/height 속성과 상관없이 칸을 꽉 채운다.
              const iframe = event.target.getIframe();
              Object.assign(iframe.style, IFRAME_STYLE);
              iframe.title = title;
              if (startMuted) event.target.mute();
              else event.target.unMute();
              setMuted(startMuted);
              if (startSeconds > 0) event.target.seekTo(startSeconds, true);
              if (suspendedRef.current) pausedBySuspend.current = true;
              else event.target.playVideo();
              observer = new IntersectionObserver(
                ([entry]) => {
                  if (entry === undefined) return;
                  if (!entry.isIntersecting && event.target.getPlayerState() === YT_PLAYING) {
                    pausedByScroll = true;
                    event.target.pauseVideo();
                  } else if (entry.isIntersecting && pausedByScroll && !suspendedRef.current) {
                    pausedByScroll = false;
                    event.target.playVideo();
                  }
                },
                { threshold: 0.25 },
              );
              observer.observe(container);
            },
            onStateChange: (event) => {
              if (event.data === YT_PLAYING && suspendedRef.current) {
                // 시트가 떠 있는 동안에는 돌지 않는다(한 번에 영상 하나). 시트가 내려가면 이어서 튼다
                pausedBySuspend.current = true;
                event.target.pauseVideo();
                return;
              }
              if (event.data === YT_PLAYING) {
                setIsPlaying(true);
                chromeUntil.current = Date.now() + REVEAL_AFTER_PLAYING_MS;
                if (revealTimer.current === null) {
                  revealTimer.current = window.setTimeout(() => {
                    setIsRevealed(true);
                    setHasRevealed(true);
                    // 0.5배는 덮개가 걷힌 뒤에(덮개 동안 1배라야 걷히는 순간 첫 시연)
                    if (halfSpeedPreference.get()) event.target.setPlaybackRate(HALF_SPEED_RATE);
                  }, REVEAL_AFTER_PLAYING_MS);
                }
                // 준비 중에 누른 바로 가기: 이제 그 자리로 간다. YouTube 시작 표시가 사라질 때까지는 덮개를 둔 채 기다린다
                const pending = pendingMark.current;
                if (pending !== null) {
                  pendingMark.current = null;
                  holdFrame(event.target, pending.at);
                }
              }
              if (event.data === YT_PAUSED && !userPausedRef.current) {
                // 화면 밖·시트 때문에 멈추면 덮개를 다시 덮는다. 다시 틀면 YouTube 표시가 또 뜨므로 같은 시간을 기다린다.
                // 사용자가 멈춘 것은 덮지 않는다(멈춘 그 프레임이 보여야 한다)
                clearReveal();
                setIsRevealed(false);
              }
              // 반복재생: `loop` 파라미터는 다시 돌 때 `start`를 무시하고 0초부터 튼다. 그래서 끝나면 직접 인트로
              // 건너뛰기 지점으로 돌아간다(덮개는 그대로 걷힌 채).
              if (event.data === YT_ENDED) {
                event.target.seekTo(introSkipPreference.get() ? skipTo : 0, true);
                event.target.playVideo();
              }
            },
            onError: () => setHasError(true),
            onAutoplayBlocked: (event) => {
              if (!event.target.getIframe().isConnected) return;
              if (isManual) {
                // 소리 켠 채로 눌렀는데 막히면 무음으로라도 튼다.
                event.target.mute();
                event.target.playVideo();
                setMuted(true);
              } else {
                // 무음 자동 재생까지 막혔다(iOS 저전력 모드 등). 정지 화면 위 「재생」으로 돌아간다.
                setIsRequested(false);
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) setHasError(true);
      });

    return () => {
      cancelled = true;
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
      observer?.disconnect();
      try {
        player?.destroy();
      } catch {
        // 이미 DOM에서 사라진 뒤라면 destroy가 실패할 수 있다. 정리 중이라 무시한다.
      }
      if (container !== null) container.replaceChildren();
      playerRef.current = null;
      setHasRevealed(false);
      setIsPlaying(false);
      setIsRevealed(false);
    };
  }, [isRequested, isManual, videoId, attempt, title]);

  const setSound = (on: boolean) => {
    setMuted(!on);
    mutePreference.set(!on);
    if (on) {
      playerRef.current?.unMute();
      playerRef.current?.playVideo();
    } else {
      playerRef.current?.mute();
    }
  };

  const toggleHalfSpeed = () => {
    const next = !isHalfSpeed;
    setIsHalfSpeed(next);
    halfSpeedPreference.set(next);
    // 덮개 동안이면 걷힐 때 건다. 걷힌 뒤·멈춘 뒤면 바로
    if (isRevealed || isUserPaused) playerRef.current?.setPlaybackRate(next ? HALF_SPEED_RATE : 1);
  };

  /**
   * 그 자리에 멈춘다. 멈춘 시각으로 한 번 더 seekTo하면 YouTube 일시정지 표시(제목 바·큰 재생 단추)가 프레임 위에 남지 않는다
   * (‹ ›로 옮긴 프레임이 깨끗하게 보이던 것과 같은 길, 헤드리스 확인). 프레임이 보이게 덮개는 걷은 채로 둔다.
   */
  const holdFrame = (player: YT.Player, at: number) => {
    userPausedRef.current = true;
    setIsUserPaused(true);
    stepCursor.current = at;
    setPos(at);
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    const wait = chromeUntil.current - Date.now();
    if (wait > 0 && player.getPlayerState() === YT_PLAYING) {
      // YouTube 표시가 떠 있다. 지금 멈추면 표시가 프레임에 남으니, 덮개를 덮은 채 표시가 사라지면 누른 자리로 가서 멈춘다
      setIsHolding(true);
      setIsStepping(false);
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null;
        player.pauseVideo();
        player.seekTo(stepCursor.current ?? at, true);
        setIsHolding(false);
        setIsStepping(true);
      }, wait + HOLD_MARGIN_MS);
      return;
    }
    setIsHolding(false);
    player.pauseVideo();
    player.seekTo(at, true);
    setIsStepping(true);
  };

  const pause = () => {
    const player = playerRef.current;
    if (player === null) return;
    holdFrame(player, player.getCurrentTime());
  };

  const resume = () => {
    pendingMark.current = null;
    const wasHolding = holdTimer.current !== null;
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    userPausedRef.current = false;
    setIsUserPaused(false);
    setIsStepping(false);
    setIsHolding(false);
    stepCursor.current = null;
    // 아직 멈추기 전(표시를 기다리던 중)이면 그대로 돌고 있다
    if (wasHolding) return;
    // 이어서 틀면 YouTube 표시가 또 뜬다. 처음 재생처럼 표시가 사라질 때까지 덮는다
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    revealTimer.current = null;
    setIsRevealed(false);
    playerRef.current?.playVideo();
  };

  /** 한 칸(0.2초). 재생 중이면 멈춘 뒤 그만큼 옮긴다 */
  const step = (delta: number) => {
    const player = playerRef.current;
    if (player === null) return;
    const from = stepCursor.current ?? player.getCurrentTime();
    setActiveMark(null);
    holdFrame(player, stepFrom(from, delta));
  };

  /**
   * 바로 가기: 단계·장면 모두 그 자리로 가서 멈춘다(2026-12-16 PO 결정. 전에는 장면은 이어서 틀어서, 누른 직후 YouTube 제목 바·
   * 가운데 단추와 「눌러서 소리 켜기」가 장면을 덮었다). 멈춘 뒤에 옮긴다(‹ ›와 같은 순서). 재생 중에 옮기고 멈추면 YouTube 일시정지
   * 화면이 프레임을 덮은 채 남는다(헤드리스 확인).
   * 영상이 아직 준비 전(재생이 한 번도 시작되지 않음)이면 기억해 뒀다가 재생이 시작되자마자 간다(`pendingMark`). 재생 요청 전이면
   * (자동 재생을 껐거나 막혔다) 재생을 시작한다.
   */
  const jumpTo = (mark: VideoMark) => {
    setActiveMark(mark);
    const player = playerRef.current;
    if (player === null || !isPlaying) {
      pendingMark.current = mark;
      if (!isRequested) play();
      return;
    }
    pendingMark.current = null;
    holdFrame(player, mark.at);
  };
  /**
   * 막대를 끄는 동안(스펙 9-2-1). 처음 움직일 때 그 자리에 멈추고(`holdFrame`, YouTube 표시가 떠 있으면 덮개를 덮은 채 기다린다),
   * 그다음은 손잡이만 따라가며 `SCRUB_SEEK_MS`에 한 번 그 자리 프레임으로 옮긴다. 키보드 화살표도 같은 길(한 번 = 0.2초).
   */
  const scrub = (v: number) => {
    const player = playerRef.current;
    if (player === null) return;
    setActiveMark(null);
    if (!scrubbingRef.current) {
      scrubbingRef.current = true;
      setIsScrubbing(true);
      lastScrubSeek.current = Date.now();
      holdFrame(player, v);
      return;
    }
    stepCursor.current = v;
    setPos(v);
    // 표시를 기다리는 중(아직 재생 중)에는 옮기지 않는다. 기다림이 끝나면 마지막 자리(stepCursor)로 간다
    if (holdTimer.current !== null) return;
    const now = Date.now();
    if (now - lastScrubSeek.current >= SCRUB_SEEK_MS) {
      lastScrubSeek.current = now;
      player.seekTo(v, true);
    }
  };
  /** 놓으면 그 자리에 멈춘 프레임. 이어서 ±0.2초는 이 자리부터(`stepCursor`) */
  const scrubEnd = (v: number) => {
    scrubbingRef.current = false;
    setIsScrubbing(false);
    const player = playerRef.current;
    if (player === null) return;
    holdFrame(player, v);
  };

  // 개발 서버에서만: 화면 확인 스크립트가 넣은 시험 자리(`shoot-browse.mjs scenes`). 배포 빌드에서는 이 줄이 빠진다
  const testMarks = import.meta.env.DEV ? window.__JUDO_TEST_SCENES__?.[videoId] : undefined;
  const given = marks ?? testMarks;
  const { steps, scenes } = given === undefined ? marksFor(videoId) : marksFor(videoId, { [videoId]: given });

  const play = () => {
    if (isUserPaused && playerRef.current !== null) {
      resume();
      return;
    }
    setIsUserPaused(false);
    setHasError(false);
    setIsManual(true);
    setIsRequested(true);
    setAttempt((n) => n + 1);
  };

  const showPoster = (!isRevealed || isHolding) && !isStepping;
  const canPlay = online || isRequested;
  // 표시가 사라지길 기다리는 동안은 큰 「재생」을 띄우지 않는다(곧 멈춘 프레임이 나온다)
  const showPlayButton = (!isRequested && canPlay) || (isUserPaused && !isHolding);
  // 재생이 시작되면(PLAYING) 「영상 준비 중」은 내린다. 덮개는 YouTube 시작 표시가 사라질 때까지 조금 더 덮는다
  // 준비 중에 누른 바로 가기로 덮개를 둔 채 기다리는 동안(처음 걷히기 전)도 준비 중이다
  const isLoading =
    isRequested && online && !posterFailed && ((!isPlaying && !isRevealed && !isUserPaused) || (isHolding && !hasRevealed));
  /** ‹ ›는 덮개가 한 번 걷힌 뒤에 누를 수 있다(그 전에 멈추면 YouTube 시작 표시가 프레임 위에 남는다) */
  const canStep = hasRevealed;
  /** 길이를 모를 때(메타데이터 전)는 1초짜리로 둔다. 그때는 막대가 흐리다 */
  const sliderMax = duration > 0 ? duration : 1;
  /** 막대 눈금: 확인된 장면·단계 자리(라벨 없이). 자료 없는 영상은 눈금도 없다 */
  const shortcuts = shortcutsFor({ steps, scenes });
  /** 멈춘 프레임이거나 막대를 끄는 중이면 지금 자리의 장면 이름. 재생 중에는 없다. ±0.2초·막대로 경계를 넘으면 바뀐다(따로 알리지 않는다) */
  const sceneName = isStepping || isScrubbing ? (activeMark?.label ?? sceneAt(scenes, pos)?.label) : undefined;
  /**
   * 막대가 흐린 까닭 말풍선. 영상이 나오기 시작하면(재생 중이거나 한 번 걷혔으면) 내린다(S씨 써 보기 5). 비교 시트에서 영상이
   * 이미 돌고 있는데 덮개 시간 동안 말풍선이 떠 있었다. 그 사이 막대는 흐린 채 말없이 기다린다
   */
  const sliderDisabledMessage = isPlaying || hasRevealed ? undefined : '영상이 나오면 옮길 수 있어요';
  /**
   * 바로 가기 줄 머리말 자리에 보이는 「준비 중…」(2026-12-16 PO 결정. 「영상 준비 중…」은 320폭 한 줄에 안 들어가고, 영상 위에는 이미 「영상 준비 중」이 있다). 덮개가 처음 걷힐 때까지(±0.2초·막대가 흐린 동안).
   * 줄 옆에 따로 두면 320폭에서 둘째 줄로 내려가 도구 줄이 밀려서, 「바로 가기」 머리말과 같은 칸에서 바꿔 보인다.
   */
  const isPreparing = isRequested && !hasRevealed && online && !hasError;
  const sliderMarks = [...steps, ...scenes].sort((a, b) => a.at - b.at).map((m) => ({ value: m.at }));

  return (
    <VStack gap={2}>
      <div style={maxHeight === undefined ? undefined : { width: '100%', maxWidth: `calc(${maxHeight} * 16 / 9)`, marginInline: 'auto' }}>
        <AspectRatio ratio={16 / 9}>
          <div style={STAGE} data-video-stage="">
            {/* 플레이어 자리. iframe이 여기 들어온다. */}
            <div ref={containerRef} style={LAYER} />

            {hasError ? (
              <Card padding={0} height="100%" style={LAYER}>
                <Center height="100%">
                  <EmptyState
                    isCompact
                    title="영상을 불러오지 못했어요"
                    description="연결되면 다시 눌러 주세요"
                    actions={<Button label="다시 시도" size="lg" onClick={play} />}
                  />
                </Center>
              </Card>
            ) : (
              <>
                {isRevealed && !isUserPaused ? (
                  <button
                    type="button"
                    style={COVER}
                    aria-label={muted ? `소리 켜기 · ${title}` : `소리 끄기 · ${title}`}
                    onClick={() => setSound(muted)}
                  >
                    {muted ? <Token label="눌러서 소리 켜기" icon={<Icon icon={SpeakerOffIcon} />} /> : null}
                  </button>
                ) : null}
                {sceneName !== undefined ? (
                  <div style={SCENE_SLOT} data-scene-name="">
                    <Token label={sceneName} />
                  </div>
                ) : null}
                <div style={posterLayer(showPoster)} aria-hidden={!showPoster}>
                  {posterFailed || !online ? (
                    <Card padding={0} height="100%" style={LAYER}>
                      <Center height="100%">
                        <VStack gap={1} hAlign="center">
                          <Text color="secondary">{title}</Text>
                          <Text type="supporting">연결되면 영상이 나와요</Text>
                        </VStack>
                      </Center>
                    </Card>
                  ) : (
                    <img
                      src={youtubeThumbnailUrl(videoId)}
                      alt=""
                      style={POSTER_IMAGE}
                      onError={() => setPosterFailed(true)}
                    />
                  )}
                  {/*
                    재생을 요청했고 덮개가 아직 덮여 있는 동안(불러오기 + YouTube 표시 가리기 4.5초). 이 표시가 없으면 멈춘 그림으로
                    보였다(그 사이 「멈춤」 단추까지 생겨 「얼었다」로 읽혔다). 덮개 시간은 그대로다.
                  */}
                  {isLoading ? (
                    <div style={STATUS_SLOT} role="status">
                      <Token label="영상 준비 중" icon={<Spinner size="sm" shade="inherit" aria-label="영상 준비 중" />} />
                    </div>
                  ) : null}
                  {showPlayButton ? (
                    <Center height="100%" style={LAYER}>
                      <Button
                        label={`재생 · ${title}`}
                        variant="primary"
                        size="lg"
                        icon={<Icon icon={PlayIcon} />}
                        onClick={play}
                      >
                        재생
                      </Button>
                    </Center>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </AspectRatio>
      </div>
      {/*
        영상 막대(스펙 9-2-1). 영상 안에 겹치지 않는다(발이 영상 아래쪽에 있다). 처음부터 자리를 두고, 덮개가 한 번 걷히기 전에는 흐리다
        (그 전에 멈추면 YouTube 시작 표시가 프레임 위에 남는다). 누르는 높이는 Astryx Slider 그대로 20px(Z씨 결정: 막대만 예외, 실기기 확인 뒤 다시 본다).
      */}
      <Slider
        label="영상 위치"
        isLabelHidden
        width="100%"
        min={0}
        max={sliderMax}
        step={FRAME_STEP_SECONDS}
        value={Math.min(pos, sliderMax)}
        isDisabled={!canStep || hasError}
        disabledMessage={sliderDisabledMessage}
        marks={sliderMarks}
        valueDisplay="tooltip"
        formatValue={formatVideoTime}
        onChange={scrub}
        onChangeEnd={scrubEnd}
      />
      {/*
        「바로 가기」 한 줄(스펙 9-2-2, 「단계로」「장면」 두 줄을 합쳤다). 자료가 있는 영상만, 처음부터 자리를 둔다(나중에 생기면 도구 줄이 밀린다).
        준비 중에도 누를 수 있다: 누른 자리를 기억했다가 준비되면 간다(`jumpTo`). 그동안 머리말 자리에 「준비 중…」.
      */}
      {shortcuts.length > 0 ? (
        <MarkRow
          label="바로 가기"
          status="준비 중…"
          isStatusShown={isPreparing}
          marks={shortcuts}
          active={activeMark}
          isDisabled={!canPlay || hasError}
          onJump={jumpTo}
        />
      ) : null}
      {/*
        한 줄로 고정한다(2차 써 보기): 0.5배 · −0.2초 · 멈춤/재생 · +0.2초 · 소리. 멈춰도 단추가 바뀌거나 두 줄로 밀리지 않는다.
        켜고 끄는 것은 accent 채움(칩 선택 규칙) 대신 secondary + 체크로 가볍게 둔다(6라운드). 상태는 aria-pressed로 읽힌다.
        폭 360 미만은 NARROW_QUERY 규칙. 어느 폭에서도 글자가 말줄임되지 않는다(scripts/check-video-pause.mjs가 잰다).
        「인트로 건너뛰기」는 톱니 시트로 옮겼다(스펙 7-3).
      */}
      <HStack gap={1} hAlign="between" vAlign="center" role="group" aria-label="영상 도구">
        <Button
          label="0.5배"
          variant={isNarrow && isHalfSpeed ? 'primary' : 'secondary'}
          size="lg"
          style={TOOL}
          aria-pressed={isHalfSpeed}
          icon={isHalfSpeed && !isNarrow ? <Icon icon="check" /> : undefined}
          onClick={toggleHalfSpeed}
        />
        <Button
          label="0.2초 뒤로"
          variant="secondary"
          size="lg"
          style={TOOL}
          isDisabled={!canStep}
          onClick={() => step(-FRAME_STEP_SECONDS)}
        >
          −0.2초
        </Button>
        {isUserPaused || !isPlaying ? (
          <Button
            label="재생"
            variant="secondary"
            size="lg"
            style={TOOL}
            isIconOnly={isNarrow}
            icon={<Icon icon={PlayIcon} />}
            isDisabled={!isUserPaused && isRequested}
            onClick={isUserPaused ? resume : play}
          />
        ) : (
          <Button
            label="멈춤"
            variant="secondary"
            size="lg"
            style={TOOL}
            isIconOnly={isNarrow}
            icon={<Icon icon={PauseIcon} />}
            onClick={pause}
          />
        )}
        <Button
          label="0.2초 앞으로"
          variant="secondary"
          size="lg"
          style={TOOL}
          isDisabled={!canStep}
          onClick={() => step(FRAME_STEP_SECONDS)}
        >
          +0.2초
        </Button>
        <Button
          label="소리"
          variant="secondary"
          size="lg"
          style={TOOL}
          isIconOnly={isNarrow}
          aria-pressed={!muted}
          icon={<Icon icon={muted ? SpeakerOffIcon : SpeakerOnIcon} />}
          onClick={() => setSound(muted)}
        />
      </HStack>
    </VStack>
  );
}

/**
 * 바로 가기 칩: 글자만 있으면 누를 수 있는지 몰라 테두리 있는 둥근 칩으로(2차 손질 4). 높이 lg(44), 글자 남색 600.
 * 영상이 나오기 전에는 Astryx 비활성 흐림 그대로.
 */
const MARK_CHIP: CSSProperties = {
  borderRadius: 'var(--radius-full)',
  borderWidth: 'var(--border-width)',
  borderStyle: 'solid',
  borderColor: 'var(--color-border)',
  color: 'var(--color-text-accent)',
  fontWeight: 'var(--font-weight-semibold)',
};
/** 방금 누른 바로 가기: 칩 선택 규칙과 같은 남색 채움(테마 toggle-button 눌림과 같은 값, S씨 써 보기 6) */
const MARK_CHIP_ACTIVE: CSSProperties = {
  ...MARK_CHIP,
  backgroundColor: 'var(--color-accent)',
  borderColor: 'var(--color-accent)',
  color: 'var(--color-on-accent)',
};
const isSameMark = (a: VideoMark | null, b: VideoMark) => a !== null && a.kind === b.kind && a.at === b.at;

/**
 * 머리말 칸. 「바로 가기」와 준비 중 상태 글을 같은 칸에 겹쳐 두고 하나만 보인다. 칸 폭은 둘 중 넓은 쪽이라 글이 바뀌어도 칩이 옆으로 밀리지 않는다.
 */
const MARK_HEAD: CSSProperties = { display: 'inline-grid', alignItems: 'center' };
const MARK_HEAD_CELL: CSSProperties = { gridArea: '1 / 1', whiteSpace: 'nowrap' };

/** 「바로 가기: 짓기 · 걸기 · 느린 화면」. 누르면 그 자리로 가서 멈춘다(단계·장면 모두) */
function MarkRow({
  label,
  status,
  isStatusShown,
  marks,
  active,
  isDisabled,
  onJump,
}: {
  label: string;
  /** 머리말 자리의 상태 글. 보이지 않을 때도 칸 폭을 잡아 둔다 */
  status: string;
  isStatusShown: boolean;
  marks: VideoMark[];
  /** 방금 누른 바로 가기. 그 칩만 눌린 표시 */
  active: VideoMark | null;
  isDisabled: boolean;
  onJump: (mark: VideoMark) => void;
}) {
  return (
    <HStack gap={2} vAlign="center" wrap="wrap" role="group" aria-label={label}>
      <span style={MARK_HEAD}>
        <span style={{ ...MARK_HEAD_CELL, visibility: isStatusShown ? 'hidden' : 'visible' }} aria-hidden={isStatusShown}>
          <Text type="supporting">{label}</Text>
        </span>
        <span style={{ ...MARK_HEAD_CELL, visibility: isStatusShown ? 'visible' : 'hidden' }} data-mark-status="" aria-hidden={!isStatusShown}>
          <Text type="supporting">{status}</Text>
        </span>
      </span>
      {marks.map((m) => (
        <Button
          key={`${m.kind}-${m.at}`}
          label={m.label}
          variant="secondary"
          size="lg"
          style={isSameMark(active, m) ? MARK_CHIP_ACTIVE : MARK_CHIP}
          aria-pressed={isSameMark(active, m)}
          isDisabled={isDisabled}
          onClick={() => onJump(m)}
        />
      ))}
    </HStack>
  );
}
