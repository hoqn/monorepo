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
  markDisplayLabel,
  REPEAT_RATE,
  repeatRangeFor,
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
  /**
   * 바깥에서 「이 단계 자리로」(10차 써 보기 5, 단계 옆 「영상에서 보기」). `seq`가 바뀔 때마다 그 이름의 단계 칩을 누른 것과 같다.
   */
  jumpRequest?: { label: string; seq: number };
  /**
   * 화면 위에 붙어 따라오기(10차 써 보기 5, PO 결정). 주면 영상·막대·바로 가기 줄을 한 덩어리로 부모(상세 VStack)의 자식으로 내놓아
   * `position: sticky`가 화면 전체 높이를 따라갈 수 있게 한다(도구 줄은 따라오지 않는다). `isActive`일 때만 붙는다.
   * `parentGap`은 부모 VStack 간격(도구 줄을 영상 덩어리에 8px로 붙이려고 그만큼 당긴다).
   */
  sticky?: { isActive: boolean; parentGap: string; scrollPadding: string };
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
/** 옮긴 뒤 제자리인지 다시 보는 간격·횟수·허용 오차(초) */
const HOLD_CONFIRM_MS = 800;
const HOLD_CONFIRM_TRIES = 6;
const HOLD_TOLERANCE_S = 0.6;

const LAYER: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const STAGE: CSSProperties = { ...LAYER, overflow: 'hidden', borderRadius: APP_TOKENS.videoRadius };
const POSTER_IMAGE: CSSProperties = { ...LAYER, objectFit: 'cover', display: 'block' };
/**
 * 영상 상자 최소 크기(YouTube RMF 「200px by 200px」). 16:9 비율은 그대로 두고 세로가 모자라면 늘린다(YouTube가 위아래 검은 띠).
 * aspect-ratio는 폭이 정해진 상자에서 min-height를 따른다.
 */
const STAGE_BOX: CSSProperties = { minWidth: APP_TOKENS.videoMinSize, minHeight: APP_TOKENS.videoMinSize };

/**
 * 정지 화면(YouTube 썸네일). **플레이어 뒤**(아래 층)에 깐다. YouTube API 정책(RMF 「Overlays and frames」)상 플레이어 앞에는
 * 아무것도 겹치지 않는다(docs/content/youtube-policy-check.md). 플레이어를 만들기 전(재생 요청 전)에는 이것과 「재생」만 보이고,
 * 플레이어가 생기면 그 뒤에서 불러오는 동안 비치다가 재생이 시작되면 페이드로 내린다. 5라운드 모션 토큰(225ms, --ease-standard),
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
  // iframe은 누를 수 있게 둔다(YouTube 로고·제목 링크·눌러서 멈춤). 전에는 pointer-events: none으로 막고 투명 덮개를 씌웠는데
  // YouTube API 정책(「block any portion or functionality of a YouTube player」, RMF 「Overlays and frames」)에 어긋났다.
};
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
 * 「✓ 0.5배」. 체크와 글자 사이(8 → 4px)와 안쪽 여백(4 → 2px)을 줄여 320에서도 한 줄·넘침 없이 든다
 * (전에는 그 폭이 모자라 320에서만 체크 없이 남색 채움이었다). 폭과 상관없이 같은 꼴이다.
 */
const HALF_TOOL: CSSProperties = { ...TOOL, gap: 'var(--spacing-1)', paddingInline: 'var(--spacing-0-5)' };
/** 막대 줄에 반복 단추를 함께 둘 때 막대 칸(남는 폭을 다 쓴다) */
const SLIDER_CELL: CSSProperties = { flex: '1 1 0%', minWidth: 0 };
/** 막대 줄 끝의 「↻ 반복」(360 미만): 제 폭만 */
const REPEAT_BESIDE_SLIDER: CSSProperties = { ...HALF_TOOL, flex: 'none' };
/**
 * 이보다 좁으면(Z씨 결정): 재생/멈춤과 소리는 아이콘만(이름은 aria-label).
 * 0.5배 켜짐은 폭과 상관없이 「✓ 0.5배」(secondary + 체크) 한 꼴이다(6차 써 보기: 320에서만 남색 채움이라 다른 단추처럼 보였다).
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

/** 재생 요청 전 「재생」·준비 중 표시 자리(정지 화면 위, 플레이어가 아직 없을 때만) */
const STATUS_SLOT: CSSProperties = {
  ...LAYER,
  padding: 'var(--spacing-3)',
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'flex-end',
  pointerEvents: 'none',
};

/** 자동 재생은 플레이어가 절반 넘게 보일 때만 시작·재개한다(RMF 「more than half of the player is visible」) */
const AUTOPLAY_VISIBLE_RATIO = 0.5;
/** 이보다 덜 보이면 멈춘다(전부터 쓰던 값) */
const PAUSE_HIDDEN_RATIO = 0.25;
const OBSERVER_THRESHOLDS = [0, PAUSE_HIDDEN_RATIO, AUTOPLAY_VISIBLE_RATIO, 0.51, 0.75, 1];

/**
 * 한 화면에 저절로 도는 영상은 하나(RMF 「must not have more than one YouTube player that automatically plays content simultaneously」).
 * 영상이 재생을 시작하면 다른 플레이어는 쉬게 한다. 쉬게 된 쪽은 화면 밖에 나갔다 들어오면 다시 돈다.
 */
const players = new Set<{ restFor: () => void }>();

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * YouTube 영상. judo 사전 앱의 `VideoEmbed`를 옮겼다(설계 9-7 커스텀 목록).
 *
 * - **YouTube API 정책(docs/content/youtube-policy-check.md)**: 플레이어 앞에는 아무것도 겹치지 않고, iframe을 누를 수 있게 두며,
 *   상자는 200×200px 이상이다. 장면 이름은 영상 아래 줄, 「영상 준비 중」·큰 「재생」·정지 화면은 플레이어 뒤(또는 플레이어가 없을 때)만.
 * - 자동 재생(기본): 플레이어가 **절반 넘게 보이면** 소리 없이 재생한다. YouTube 시작 표시(제목 바)가 사라질 즈음 첫 시연이 나오도록
 *   인트로 건너뛰기 지점보다 표시 시간만큼 앞에서 틀고(`firstPlayStart`), 끝나면 건너뛰기 지점으로 돌아가 핵심 구간을 반복한다.
 *   4분의 1 밑으로 보이면 멈추고 절반 넘게 다시 보이면 이어 간다. 한 화면에 도는 영상은 하나다(다른 영상이 돌면 쉰다).
 * - 재생 전과 불러오는 동안에는 YouTube 정지 화면(`mqdefault`)을 깐다. 오프라인이면 깨진 그림 대신 차분한 자리 표시.
 * - iOS 저전력 모드처럼 무음 자동 재생까지 막히면 정지 화면 위 「재생」 버튼으로 돌아간다.
 * - 영상 도구(스펙 7-3, 2차 써 보기): 한 줄 고정 「0.5배」(기기 설정, 기술을 옮겨도 유지) · 「−0.2초」 · 「멈춤」↔「재생」 · 「+0.2초」 · 「소리」.
 *   ±0.2초는 늘 보이고(덮개가 한 번 걷힌 뒤 누를 수 있다), 재생 중에 누르면 멈춘 뒤 그만큼 옮긴다. 폭이 360 미만이면 「소리」는 아이콘만.
 *   「인트로 건너뛰기」는 톱니 시트 「영상」 묶음으로 옮겼다(늘 켜 두는 설정).
 *   0.5배는 덮개가 걷힌 뒤에 건다. 덮개 동안은 1배라야 걷히는 순간 첫 시연이 나온다(`firstPlayStart`).
 *   멈추면 그 프레임에 선다: 멈춘 시각으로 다시 seekTo해 YouTube 일시정지 표시를 지우고, 정지 화면 덮개는 다시 덮지 않는다
 *   (덮으면 썸네일, 곧 던지기 전 첫 장면이 멈춘 프레임을 가렸다. 2차 써 보기 1번 버그, scripts/check-video-pause.mjs).
 * - 「영상 준비 중」은 재생이 시작되면(PLAYING) 내린다. 「덮개가 걷혔다」(isRevealed·hasRevealed)는 이제 그림을 덮는다는 뜻이 아니라
 *   YouTube 시작 표시가 사라질 시간이 지났다는 뜻이다. ±0.2초·막대·바로 가기는 그 뒤에 멈춰야 표시가 프레임에 남지 않는다.
 *
 * YT.Player가 DOM 노드를 iframe으로 바꿔 끼우므로 div가 필요하다. 그래서 화면 파일(`screens/`)이
 * 아니라 `components/`에 격리했다(설계 가정 A3).
 */
export default function VideoPlayer({
  videoId,
  title,
  autoplay = true,
  isSuspended = false,
  marks,
  maxHeight,
  jumpRequest,
  sticky,
}: VideoPlayerProps) {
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
  /** `hasRevealed`를 플레이어 콜백에서 읽는 사본 */
  const hasRevealedRef = useRef(false);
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
  /** 우리 「재생」으로 이어 트는 중. 그 PLAYING을 「YouTube를 직접 눌러 이어 틀었다」로 읽지 않는다 */
  const resumingRef = useRef(false);
  /** 자동 재생이 화면에 절반 넘게 보이길 기다리는 중이면 false. 그때 누른 바로 가기는 직접 재생으로 시작한다 */
  const autoplayGatePassed = useRef(false);
  /**
   * YouTube 표시(제목 바·가운데 단추·아래 영상 띠)가 떠 있을 수 있는 때까지(ms). 재생이 시작되거나 이어질 때마다 그 뒤
   * `REVEAL_AFTER_PLAYING_MS` 동안 뜬다. 이 사이에 멈추면 표시가 멈춘 프레임 위에 그대로 남고, 옮겨도(seek) 지워지지 않는다(헤드리스 확인).
   */
  const chromeUntil = useRef(0);
  /** 표시가 사라지길 기다렸다 멈추는 타이머(`holdFrame`) */
  const holdTimer = useRef<number | null>(null);
  /** 옮긴 자리에 실제로 섰는지 다시 보는 타이머(`confirmHold`) */
  const confirmTimer = useRef<number | null>(null);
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
  /**
   * 「짓기→걸기 반복」(10차 써 보기 6, PO 결정). 켜면 짓기 자리부터 걸기 뒤 `REPEAT_TAIL_S`까지 0.5배로 되풀이한다.
   * 구간은 재생 위치를 읽는 주기(`POSITION_POLL_MS`)에 본다. 칩·±0.2초·막대·멈춤을 누르면 꺼진다. 끄면 그 자리에서 그대로 이어 돈다
   * (빠르기는 0.5배 설정대로 돌린다). 준비 중에 켜면 시작 표시가 걷히는 대로 짓기 자리로 간다.
   */
  const [isRepeating, setIsRepeating] = useState(false);
  const repeatRef = useRef<{ start: number; end: number } | null>(null);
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
        // 「짓기→걸기 반복」: 시작 표시가 걷힌 뒤 도는 중에 구간 밖이면 짓기 자리로
        const range = repeatRef.current;
        if (range !== null && hasRevealedRef.current && player.getPlayerState() === YT_PLAYING) {
          if (player.getPlaybackRate() !== REPEAT_RATE) player.setPlaybackRate(REPEAT_RATE);
          if (t > range.end || t < range.start - 0.5) player.seekTo(range.start, true);
        }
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
    setActiveMark(null);
    pendingMark.current = null;
    repeatRef.current = null;
    setIsRepeating(false);
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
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
    /** 다른 영상이 재생을 시작해 우리가 쉬게 했다(한 화면에 하나). 화면 밖에 나갔다 들어오면 다시 돈다 */
    const self = {
      restFor: () => {
        if (player !== null && player.getPlayerState() === YT_PLAYING) {
          pausedByScroll = true;
          player.pauseVideo();
        }
      },
    };
    players.add(self);
    /** 자동 재생이면 플레이어가 절반 넘게 보일 때까지 만들지 않는다(RMF). 직접 누른 재생은 바로 */
    let gate: IntersectionObserver | null = null;
    autoplayGatePassed.current = isManual;
    const whenVisible = (start: () => void) => {
      if (isManual || container === null || typeof IntersectionObserver === 'undefined') {
        autoplayGatePassed.current = true;
        start();
        return;
      }
      gate = new IntersectionObserver(
        ([entry]) => {
          if (entry === undefined || entry.intersectionRatio <= AUTOPLAY_VISIBLE_RATIO || cancelled) return;
          gate?.disconnect();
          gate = null;
          autoplayGatePassed.current = true;
          start();
        },
        { threshold: OBSERVER_THRESHOLDS },
      );
      gate.observe(container);
    };

    whenVisible(() => loadYouTubeIframeApi()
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
              // 4분의 1 밑으로 보이면 멈추고, 절반 넘게 보이면 이어 간다(저절로 다시 트는 것도 자동 재생이라 RMF 조건을 따른다)
              observer = new IntersectionObserver(
                ([entry]) => {
                  if (entry === undefined) return;
                  if (entry.intersectionRatio < PAUSE_HIDDEN_RATIO && event.target.getPlayerState() === YT_PLAYING) {
                    pausedByScroll = true;
                    event.target.pauseVideo();
                  } else if (entry.intersectionRatio > AUTOPLAY_VISIBLE_RATIO && pausedByScroll && !suspendedRef.current) {
                    pausedByScroll = false;
                    event.target.playVideo();
                  }
                },
                { threshold: OBSERVER_THRESHOLDS },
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
                // 한 화면에 도는 영상은 하나: 다른 플레이어는 쉬게 한다
                players.forEach((other) => {
                  if (other !== self) other.restFor();
                });
                // YouTube 플레이어를 직접 눌러 이어 틀었다(우리 「재생」이 아니다). 멈춘 상태를 푼다
                if (userPausedRef.current && holdTimer.current === null && confirmTimer.current === null && !resumingRef.current) {
                  userPausedRef.current = false;
                  setIsUserPaused(false);
                  setIsStepping(false);
                  stepCursor.current = null;
                }
                resumingRef.current = false;
                setIsPlaying(true);
                chromeUntil.current = Date.now() + REVEAL_AFTER_PLAYING_MS;
                if (revealTimer.current === null) {
                  revealTimer.current = window.setTimeout(() => {
                    setIsRevealed(true);
                    setHasRevealed(true);
                    hasRevealedRef.current = true;
                    // 0.5배는 덮개가 걷힌 뒤에(덮개 동안 1배라야 걷히는 순간 첫 시연)
                    if (halfSpeedPreference.get()) event.target.setPlaybackRate(HALF_SPEED_RATE);
                    // 준비 중에 누른 바로 가기: YouTube 시작 표시가 사라졌으니 이제 그 자리로 가서 멈춘다(9차 써 보기 1)
                    const pending = pendingMark.current;
                    if (pending !== null) {
                      pendingMark.current = null;
                      holdFrame(event.target, pending.at);
                    }
                    // 준비 중에 켠 「짓기→걸기 반복」
                    const range = repeatRef.current;
                    if (range !== null) {
                      event.target.setPlaybackRate(REPEAT_RATE);
                      event.target.seekTo(range.start, true);
                    }
                  }, REVEAL_AFTER_PLAYING_MS);
                } else if (hasRevealedRef.current && pendingMark.current !== null) {
                  // 한 번 걷힌 뒤 멈췄다 다시 도는 중에 기다리던 바로 가기
                  const pending = pendingMark.current;
                  pendingMark.current = null;
                  holdFrame(event.target, pending.at);
                }
              }
              if (event.data === YT_PAUSED && !userPausedRef.current) {
                // 다시 틀면 YouTube 표시가 또 뜨므로 같은 시간을 기다린다(그동안 ±0.2초·막대로 멈추면 표시가 프레임에 남는다)
                clearReveal();
                setIsRevealed(false);
                if (!pausedByScroll && !pausedBySuspend.current) {
                  // 우리가 멈춘 것이 아니다: YouTube 플레이어를 직접 눌러 멈췄다. 우리 「멈춤」과 같은 상태로 둔다
                  userPausedRef.current = true;
                  setIsUserPaused(true);
                  setIsStepping(true);
                  setActiveMark(null);
                }
              }
              // 반복재생: `loop` 파라미터는 다시 돌 때 `start`를 무시하고 0초부터 튼다. 그래서 끝나면 직접 인트로
              // 건너뛰기 지점으로 돌아간다(덮개는 그대로 걷힌 채).
              if (event.data === YT_ENDED) {
                const range = repeatRef.current;
                event.target.seekTo(range !== null ? range.start : introSkipPreference.get() ? skipTo : 0, true);
                event.target.playVideo();
              }
            },
            // 플레이어 위에 오류 카드를 겹치지 않게 플레이어를 걷는다(정지 화면 자리에 카드)
            onError: () => {
              setHasError(true);
              setIsRequested(false);
            },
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
        if (!cancelled) {
          setHasError(true);
          setIsRequested(false);
        }
      }));

    return () => {
      cancelled = true;
      players.delete(self);
      gate?.disconnect();
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
      if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
      confirmTimer.current = null;
      observer?.disconnect();
      try {
        player?.destroy();
      } catch {
        // 이미 DOM에서 사라진 뒤라면 destroy가 실패할 수 있다. 정리 중이라 무시한다.
      }
      if (container !== null) container.replaceChildren();
      playerRef.current = null;
      setHasRevealed(false);
      hasRevealedRef.current = false;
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
      // YouTube 표시가 떠 있다. 지금 멈추면 표시가 프레임에 남으니, 표시가 사라지면 누른 자리로 가서 멈춘다(그동안은 그대로 돈다)
      setIsStepping(false);
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null;
        player.pauseVideo();
        player.seekTo(stepCursor.current ?? at, true);
        setIsStepping(true);
        confirmHold(player, 0);
      }, wait + HOLD_MARGIN_MS);
      return;
    }
    player.pauseVideo();
    player.seekTo(at, true);
    setIsStepping(true);
    confirmHold(player, 0);
  };

  /**
   * 옮긴 자리에 실제로 섰는지 잠깐 뒤에 다시 본다(9차 써 보기 1). 불러오는 중(버퍼링)에 멈추고 옮기면 YouTube가 그 요청을
   * 흘려 처음 화면 그대로 남은 적이 있다. 자리가 다르거나 다시 돌고 있으면 한 번 더 멈추고 옮긴다(`HOLD_CONFIRM_TRIES`번까지).
   * 그사이 사용자가 다른 곳으로 옮기거나 「재생」을 누르면(`stepCursor`가 바뀌거나 비면) 그만둔다.
   */
  const confirmHold = (player: YT.Player, tries: number) => {
    if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    const target = stepCursor.current;
    confirmTimer.current = window.setTimeout(() => {
      confirmTimer.current = null;
      if (stepCursor.current === null || stepCursor.current !== target || scrubbingRef.current) return;
      let off = false;
      try {
        off = Math.abs(player.getCurrentTime() - target) > HOLD_TOLERANCE_S || player.getPlayerState() === YT_PLAYING;
      } catch {
        return;
      }
      if (!off) return;
      player.pauseVideo();
      player.seekTo(target, true);
      if (tries + 1 < HOLD_CONFIRM_TRIES) confirmHold(player, tries + 1);
    }, HOLD_CONFIRM_MS);
  };

  /** 반복을 끈다. 빠르기는 0.5배 설정대로 돌린다(끄면 그 자리에서 그대로 돈다) */
  const stopRepeat = () => {
    if (repeatRef.current === null) return;
    repeatRef.current = null;
    setIsRepeating(false);
    try {
      playerRef.current?.setPlaybackRate(halfSpeedPreference.get() ? HALF_SPEED_RATE : 1);
    } catch {
      // 아직 준비 전
    }
  };

  const pause = () => {
    const player = playerRef.current;
    if (player === null) return;
    stopRepeat();
    holdFrame(player, player.getCurrentTime());
  };

  const resume = () => {
    pendingMark.current = null;
    if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
    const wasHolding = holdTimer.current !== null;
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    userPausedRef.current = false;
    setIsUserPaused(false);
    setIsStepping(false);
    stepCursor.current = null;
    // 아직 멈추기 전(표시를 기다리던 중)이면 그대로 돌고 있다
    if (wasHolding) return;
    // 이어서 틀면 YouTube 표시가 또 뜬다. 처음 재생처럼 표시가 사라질 때까지 기다린다(그동안 ±0.2초·막대는 표시가 사라진 뒤 멈춘다)
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    revealTimer.current = null;
    setIsRevealed(false);
    resumingRef.current = true;
    playerRef.current?.playVideo();
  };

  /** 한 칸(0.2초). 재생 중이면 멈춘 뒤 그만큼 옮긴다 */
  const step = (delta: number) => {
    const player = playerRef.current;
    if (player === null) return;
    const from = stepCursor.current ?? player.getCurrentTime();
    setActiveMark(null);
    stopRepeat();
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
    stopRepeat();
    setActiveMark(mark);
    const player = playerRef.current;
    if (player === null || !isPlaying || !hasRevealedRef.current) {
      // 아직 「준비 중…」: 누른 칩을 기억해 두었다가 시작 표시가 걷히는 대로 그 자리로 간다(다시 누르지 않아도, 9차 써 보기 1)
      pendingMark.current = mark;
      // 재생 요청 전이거나, 자동 재생이 화면에 보이길 기다리는 중이면 직접 누른 것으로 시작한다
      if (!isRequested || !autoplayGatePassed.current) {
        play();
        return;
      }
      // 플레이어는 있는데 서 있다(불러오다 멈춤 등): 돌아야 시작 표시가 걷히고 기다린 자리로 간다
      try {
        if (player !== null && player.getPlayerState() === YT_PAUSED && !suspendedRef.current) player.playVideo();
      } catch {
        // 아직 준비 전이다. 시작되면 간다
      }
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
    stopRepeat();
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

  const repeatRange = repeatRangeFor(steps);
  /** 「짓기→걸기 반복」 켜기·끄기 */
  const toggleRepeat = (on: boolean) => {
    if (!on || repeatRange === undefined) {
      stopRepeat();
      return;
    }
    // 멈춘 자리·기다리던 바로 가기를 풀고 짓기 자리부터 돈다
    pendingMark.current = null;
    setActiveMark(null);
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    if (confirmTimer.current !== null) window.clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
    stepCursor.current = null;
    userPausedRef.current = false;
    setIsUserPaused(false);
    setIsStepping(false);
    repeatRef.current = repeatRange;
    setIsRepeating(true);
    const player = playerRef.current;
    if (player === null || !hasRevealedRef.current) {
      // 아직 준비 중: 시작 표시가 걷히면 짓기 자리로(onStateChange의 reveal). 재생 요청 전이면 직접 누른 것으로 시작
      if (!isRequested || !autoplayGatePassed.current) play();
      return;
    }
    player.setPlaybackRate(REPEAT_RATE);
    player.seekTo(repeatRange.start, true);
    resumingRef.current = true;
    player.playVideo();
  };

  // 바깥(단계 옆 「영상에서 보기」)에서 누른 단계 자리로. seq가 바뀔 때만
  const lastJumpSeq = useRef(jumpRequest?.seq);
  useEffect(() => {
    if (jumpRequest === undefined || jumpRequest.seq === lastJumpSeq.current) return;
    lastJumpSeq.current = jumpRequest.seq;
    const mark = steps.find((m) => m.label === jumpRequest.label);
    if (mark !== undefined) jumpTo(mark);
    // jumpTo·steps는 렌더마다 새로 만든다. 요청이 바뀔 때만 부른다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpRequest?.seq]);

  // 정지 화면은 플레이어 뒤에 깔려 있다. 재생 요청 전에는 그것만 보이고, 재생이 시작되면 내린다(플레이어 앞에는 아무것도 없다)
  const showPoster = !isRequested || hasError || !isPlaying;
  const canPlay = online || isRequested;
  // 큰 「재생」은 플레이어가 없을 때만(플레이어 위에 겹치지 않는다). 멈춘 뒤 이어 틀기는 아래 도구 줄 「재생」
  const showPlayButton = !isRequested && canPlay;
  // 플레이어 뒤(정지 화면 위)라 iframe이 그려지기 전까지만 비친다. 바로 가기가 있는 영상은 줄 머리말 「준비 중…」도 함께
  const isLoading = isRequested && online && !posterFailed && !isPlaying;
  /** ‹ ›는 덮개가 한 번 걷힌 뒤에 누를 수 있다(그 전에 멈추면 YouTube 시작 표시가 프레임 위에 남는다) */
  const canStep = hasRevealed;
  /** 길이를 모를 때(메타데이터 전)는 1초짜리로 둔다. 그때는 막대가 흐리다 */
  const sliderMax = duration > 0 ? duration : 1;
  /** 막대 눈금: 확인된 장면·단계 자리(라벨 없이). 자료 없는 영상은 눈금도 없다 */
  const shortcuts = shortcutsFor({ steps, scenes });
  /**
   * 멈춘 프레임이거나 막대를 끄는 중이면 지금 자리의 장면 이름. 재생 중에는 없다. ±0.2초·막대로 경계를 넘으면 바뀐다(따로 알리지 않는다).
   * 영상 위가 아니라 **바로 가기 줄 맨 앞**(「바로 가기」 머리말 자리)에 보인다(YouTube RMF 「Overlays and frames」, 스펙 13 1-2).
   * 머리말 칸은 고정 폭이라 멈춰도 칩·도구 줄이 밀리지 않는다
   */
  const rawSceneName = isStepping || isScrubbing ? (activeMark?.label ?? sceneAt(scenes, pos)?.label) : undefined;
  // 화면 말로(「발 가까이」 → 「발 크게」, 10차 써 보기 7)
  const sceneName = rawSceneName === undefined ? undefined : markDisplayLabel(rawSceneName);
  /** 머리말 칸 폭을 잡을 글들: 이 영상에서 나올 수 있는 장면 이름 전부(멈출 때 칩이 옆으로 밀리지 않게) */
  const sceneLabels = [...new Set([...shortcuts, ...scenes].map((m) => markDisplayLabel(m.label)))];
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

  /*
    「짓기→걸기 반복」 토글(10차 써 보기 6). 짓기·걸기 자리가 둘 다 있는 영상만. 보이는 이름은 「↻ 반복」, 화면 낭독기는 「짓기에서 걸기까지 반복」.
    칩 줄 끝에 두면 320·375에서 칩이 두 줄이 되어 한눈에 카드가 첫 화면 밖으로 밀렸다(PO 결정: 도구 줄 오른쪽 끝).
    폭 360 이상은 도구 줄 끝(재생·소리는 아이콘만, 이름은 aria-label). 360 미만은 도구 줄에 44px 단추 여섯이 안 들어가
    (최소 약 310px > 288px) 막대 줄 오른쪽 끝에 둔다.
  */
  const repeatButton = (
    <Button
      label="짓기에서 걸기까지 반복"
      variant="secondary"
      size="lg"
      // 도구 줄에서는 다른 단추처럼 남는 폭을 나눠 갖고, 막대 줄에서는 제 폭만(막대가 남는 폭을 쓴다)
      style={isNarrow ? REPEAT_BESIDE_SLIDER : HALF_TOOL}
      aria-pressed={isRepeating}
      icon={isRepeating ? <Icon icon="check" /> : undefined}
      isDisabled={!canPlay || hasError}
      onClick={() => toggleRepeat(!isRepeating)}
    >
      <span aria-hidden="true">↻ 반복</span>
    </Button>
  );
  const isToolsCompact = isNarrow || repeatRange !== undefined;
  const head = (
    <>
      {/* 높이 상한으로 폭을 줄여도 플레이어 세로가 최소 크기(200px) 밑으로 가지 않게 폭 하한을 둔다 */}
      <div
        style={
          maxHeight === undefined
            ? undefined
            : { width: '100%', maxWidth: `max(calc(${maxHeight} * 16 / 9), calc(${APP_TOKENS.videoMinSize} * 16 / 9))`, marginInline: 'auto' }
        }
      >
        <AspectRatio ratio={16 / 9} style={STAGE_BOX}>
          <div style={STAGE} data-video-stage="">
            {/*
              층 순서: 정지 화면(아래) → 플레이어(위). 플레이어 앞에는 아무것도 겹치지 않는다(YouTube RMF 「Overlays and frames」,
              docs/content/youtube-policy-check.md). 정지 화면·「재생」·오류 카드는 플레이어가 없을 때만 보인다.
            */}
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
              // 재생 요청 전에는 정지 화면 어디를 눌러도 튼다(6차 써 보기: 「재생」 단추 밖 썸네일을 누르면 아무 반응이 없었다).
              // 플레이어가 아직 없을 때라 플레이어 앞을 가리는 층이 아니다. 단추는 제 onClick으로 트니 여기서는 건너뛴다
              <div
                style={showPlayButton ? { ...posterLayer(showPoster), cursor: 'pointer' } : posterLayer(showPoster)}
                aria-hidden={!showPoster}
                onClick={
                  showPlayButton
                    ? (e) => {
                        if (e.target instanceof Element && e.target.closest('button') !== null) return;
                        play();
                      }
                    : undefined
                }
              >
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
                {/* 재생을 요청하고 iframe이 그려지기 전까지(플레이어 뒤라 그 뒤로는 가려진다) */}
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
            )}
            {/* 플레이어 자리. iframe이 여기 들어온다. 플레이어가 없을 때는 아래 「재생」을 가리지 않게 포인터를 넘긴다 */}
            <div ref={containerRef} style={isRequested ? LAYER : { ...LAYER, pointerEvents: 'none' }} />
          </div>
        </AspectRatio>
      </div>
      {/*
        영상 막대(스펙 9-2-1). 영상 안에 겹치지 않는다(발이 영상 아래쪽에 있다). 처음부터 자리를 두고, 덮개가 한 번 걷히기 전에는 흐리다
        (그 전에 멈추면 YouTube 시작 표시가 프레임 위에 남는다). 누르는 높이는 Astryx Slider 그대로 20px(Z씨 결정: 막대만 예외, 실기기 확인 뒤 다시 본다).
      */}
      {repeatRange !== undefined && isNarrow ? (
        <HStack gap={2} vAlign="center">
          <VStack style={SLIDER_CELL}>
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
          </VStack>
          {repeatButton}
        </HStack>
      ) : (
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
      )}
      {/*
        「바로 가기」 한 줄(스펙 9-2-2, 「단계로」「장면」 두 줄을 합쳤다). 자료가 있는 영상만, 처음부터 자리를 둔다(나중에 생기면 도구 줄이 밀린다).
        준비 중에도 누를 수 있다: 누른 자리를 기억했다가 준비되면 간다(`jumpTo`). 그동안 머리말 자리에 「준비 중…」.
        멈춘 프레임의 장면 이름도 이 머리말 자리에 「바로 가기」 대신 보인다(스펙 13 1-2). 영상 아래 따로 두던 빈 줄을 걷었다.
        플레이어 밖이다(YouTube RMF 「Overlays and frames」).
      */}
      {shortcuts.length > 0 ? (
        <MarkRow
          label="바로 가기"
          status="준비 중…"
          isStatusShown={isPreparing}
          sceneName={sceneName}
          sceneLabels={sceneLabels}
          isNarrow={isNarrow}
          marks={shortcuts}
          active={activeMark}
          isDisabled={!canPlay || hasError}
          onJump={jumpTo}
        />
      ) : null}
    </>
  );
  const tools = (
    <>
      {/*
        한 줄로 고정한다(2차 써 보기): 0.5배 · −0.2초 · 멈춤/재생 · +0.2초 · 소리. 멈춰도 단추가 바뀌거나 두 줄로 밀리지 않는다.
        켜고 끄는 것은 accent 채움(칩 선택 규칙) 대신 secondary + 체크로 가볍게 둔다(6라운드). 상태는 aria-pressed로 읽힌다.
        폭 360 미만은 NARROW_QUERY 규칙. 어느 폭에서도 글자가 말줄임되지 않는다(scripts/check-video-pause.mjs가 잰다).
        「인트로 건너뛰기」는 톱니 시트로 옮겼다(스펙 7-3).
      */}
      <HStack
        gap={1}
        hAlign="between"
        vAlign="center"
        role="group"
        aria-label="영상 도구"
        style={sticky === undefined ? undefined : { marginBlockStart: `calc(-1 * ${sticky.parentGap})` }}
      >
        <Button
          label="0.5배"
          variant="secondary"
          size="lg"
          style={HALF_TOOL}
          aria-pressed={isHalfSpeed}
          icon={isHalfSpeed ? <Icon icon="check" /> : undefined}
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
            isIconOnly={isToolsCompact}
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
            isIconOnly={isToolsCompact}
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
          isIconOnly={isToolsCompact}
          aria-pressed={!muted}
          icon={<Icon icon={muted ? SpeakerOffIcon : SpeakerOnIcon} />}
          onClick={() => setSound(muted)}
        />
        {repeatRange !== undefined && !isNarrow ? repeatButton : null}
      </HStack>
    </>
  );

  if (sticky === undefined) {
    return (
      <VStack gap={2}>
        {head}
        {tools}
      </VStack>
    );
  }
  /*
    화면 위에 붙는 영상(10차 써 보기 5). 영상 덩어리는 부모의 자식이라 상세 끝까지 따라올 수 있다. 붙어 있을 때 그 아래로 글이 지나가므로
    화면 바탕색을 깔고, 붙었을 때만 그림자. YouTube 정책: 플레이어 위에는 아무것도 덮지 않는다(덩어리 자체가 맨 위 층, 200×200 이상 그대로)
  */
  return (
    <>
      <VStack gap={2} style={stickyHead(sticky.isActive, sticky.scrollPadding)} data-video-sticky={sticky.isActive ? 'on' : 'off'}>
        {head}
      </VStack>
      {tools}
    </>
  );
}

/**
 * 붙는 영상 덩어리. 늘 아래 여백 8px(붙고 떨어질 때 높이가 바뀌어 글이 튀지 않게), 붙을 때만 sticky·그림자.
 * 스크롤 칸 안쪽 여백(`scrollPadding`)만큼 위로 당겨 붙인다: top 0이면 그 여백 줄 사이로 아래 글이 비쳤다.
 * 그 자리는 같은 만큼의 위 여백(바탕색)으로 덮고, 흐름 자리는 음수 위 마진으로 그대로 둔다.
 */
function stickyHead(isActive: boolean, scrollPadding: string): CSSProperties {
  return {
    position: isActive ? 'sticky' : 'relative',
    top: `calc(-1 * ${scrollPadding})`,
    marginBlockStart: `calc(-1 * ${scrollPadding})`,
    paddingBlockStart: scrollPadding,
    zIndex: 1,
    backgroundColor: 'var(--color-background-body)',
    paddingBlockEnd: 'var(--spacing-2)',
    boxShadow: isActive ? 'var(--shadow-low)' : 'none',
  };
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
  /**
   * 색은 바로 바뀐다(8차 써 보기 10). Astryx 단추는 바탕·글자색을 125ms에 걸쳐 바꾸는데, 다른 칩을 누르면 남색 → 흰색과 흰색 → 남색이
   * 엇갈리며 두 칩이 한순간 같은 회색(바탕·글자 모두)이 됐다. 누르는 순간 줄어드는 움직임(transform)만 남긴다
   */
  transitionProperty: 'transform',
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
 * 머리말 칸. 「바로 가기」·준비 중 상태 글·멈춘 장면 이름을 같은 칸에 겹쳐 두고 하나만 보인다. 칸 폭은 넓은 쪽(최소 4.5rem, 스펙 13 1-2)이라
 * 글이 바뀌어도 칩이 옆으로 밀리지 않는다. 장면 이름은 이 영상에서 나올 수 있는 이름을 모두 보이지 않게 깔아 폭을 잡는다.
 */
const MARK_HEAD: CSSProperties = { display: 'inline-grid', alignItems: 'center', justifyItems: 'start', minWidth: '4.5rem' };
const MARK_HEAD_CELL: CSSProperties = { gridArea: '1 / 1', whiteSpace: 'nowrap' };
const MARK_HEAD_SIZER: CSSProperties = { ...MARK_HEAD_CELL, visibility: 'hidden' };

/** 「바로 가기: 짓기 · 걸기 · 느린 화면」. 누르면 그 자리로 가서 멈춘다(단계·장면 모두) */
function MarkRow({
  label,
  status,
  isStatusShown,
  sceneName,
  sceneLabels,
  isNarrow,
  marks,
  active,
  isDisabled,
  onJump,
}: {
  label: string;
  /** 머리말 자리의 상태 글. 보이지 않을 때도 칸 폭을 잡아 둔다 */
  status: string;
  isStatusShown: boolean;
  /** 멈춘 프레임의 장면 이름. 있으면 「바로 가기」 대신 보인다(상태 글이 먼저) */
  sceneName: string | undefined;
  /** 칸 폭을 잡을 장면 이름들 */
  sceneLabels: readonly string[];
  /**
   * 폭 360 미만. 머리말 칸이 장면 이름 폭(「다리 가까이」 약 80px)을 잡아 320에서 칩 셋이 둘째 줄로 밀렸다.
   * 좁을 때만 칸 사이를 4px로 줄여 한 줄에 둔다(스펙 13 확인 2: 320 바로 가기 줄 아래 끝 ≤ 488)
   */
  isNarrow: boolean;
  marks: VideoMark[];
  /** 방금 누른 바로 가기. 그 칩만 눌린 표시 */
  active: VideoMark | null;
  isDisabled: boolean;
  onJump: (mark: VideoMark) => void;
}) {
  const isSceneShown = !isStatusShown && sceneName !== undefined;
  const isLabelShown = !isStatusShown && !isSceneShown;
  return (
    <HStack gap={isNarrow ? 1 : 2} vAlign="center" wrap="wrap" role="group" aria-label={label}>
      <span style={MARK_HEAD}>
        {sceneLabels.map((s) => (
          <span key={s} style={MARK_HEAD_SIZER} aria-hidden>
            <Token label={s} />
          </span>
        ))}
        <span style={{ ...MARK_HEAD_CELL, visibility: isLabelShown ? 'visible' : 'hidden' }} aria-hidden={!isLabelShown}>
          <Text type="supporting">{label}</Text>
        </span>
        <span style={{ ...MARK_HEAD_CELL, visibility: isStatusShown ? 'visible' : 'hidden' }} data-mark-status="" aria-hidden={!isStatusShown}>
          <Text type="supporting">{status}</Text>
        </span>
        {/* 장면 이름은 바뀔 때 스크린리더가 읽는다. 알림 칸은 늘 두고, 이름이 있을 때만 안에 그린다 */}
        <span style={MARK_HEAD_CELL} aria-live="polite">
          {isSceneShown ? (
            <span data-scene-name="">
              <Token label={sceneName} />
            </span>
          ) : null}
        </span>
      </span>
      {marks.map((m) => (
        <Button
          key={`${m.kind}-${m.at}`}
          label={markDisplayLabel(m.label)}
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
