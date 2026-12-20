/**
 * YouTube IFrame Player API 로더와 영상 설정. judo 사전 앱(packages/judo)의
 * `lib/youtube.ts`·`lib/youtube-player.ts`·`lib/preferences.ts`를 합쳐 옮겼다.
 *
 * postMessage를 직접 다루는 대신 공식 JS API(YT.Player)를 써야 준비 상태(onReady)를
 * 확실히 알 수 있어 음소거·탐색(seekTo)·반복재생 같은 제어가 안정적으로 먹힌다.
 */

import type { TechniqueCategory } from '../types';

/**
 * 제목 화면을 건너뛰는 공통 시작 지점(초). 앱의 영상 55개를 실제로 재생해 쟀다: 모두 4.25초까지는 제목 화면이거나 밝아지는 중이라
 * 4.5초로 시작해도 시연이 잘리지 않는다. 측정 방법과 영상별 근거는 `docs/content/video-intro-check.md`.
 */
export const INTRO_SKIP_SECONDS = 4.5;

/**
 * 공통값보다 늦게 시연이 시작되는 영상의 시작 지점(초). **재생해서 본 값만** 넣는다. 짐작해 채우지 않는다.
 * 값을 바꾸면 측정 문서의 표도 함께 바꾼다(테스트가 둘을 맞춰 본다).
 */
export const INTRO_END_BY_VIDEO: Readonly<Record<string, number>> = {
  '4BUUvqxi_Kk': 5.5, // de-ashi-harai
  'JPJx9-oAVns': 4.75, // hiza-guruma
  '699i--pvYmE': 5.5, // sasae-tsurikomi-ashi
  'c-A_nP7mKAc': 5.5, // o-soto-gari
  '0itJFhV9pDQ': 5.5, // o-uchi-gari
  jeQ541ScLB4: 5.5, // ko-soto-gari
  '3Jb3tZvr9Ng': 5.5, // ko-uchi-gari
  nw1ZdRjrdRI: 5.5, // okuri-ashi-harai
  '880WbHvHv6A': 5.5, // tomoe-nage
  Fgi9b8DJ5sQ: 5, // ura-nage
  '5VhduA5xkbA': 5.5, // sumi-gaeshi
  MnNG67pF_a0: 5.5, // yoko-otoshi
  '3b9Me3Fohpk': 5.5, // tani-otoshi
  NDaQuJOFBYk: 5.5, // kesa-gatame
  '5_TS0YHdxcQ': 5.5, // kesa-gatame 탈출
  Q2fb9jaoUFQ: 5.5, // kuzure-kesa-gatame
  '-zFQ6h4yKT4': 5.5, // kuzure-kesa-gatame 탈출
  zQR3IOXxO_Q: 5.5, // kata-gatame
  '7hP1-W2yovk': 5.5, // kata-gatame 탈출
  HFuMjOv0WN8: 5.5, // kami-shiho-gatame
  seGsXy9I4G8: 5.5, // kami-shiho-gatame 탈출
  TT7XJVSEQxA: 5.5, // yoko-shiho-gatame
  yK_GSamSPko: 5.5, // yoko-shiho-gatame 탈출
  '55-rFmBx53g': 5.5, // tate-shiho-gatame
  JMJBjnst_DA: 5.5, // tate-shiho-gatame 탈출
  k2cHry9HByQ: 5.5, // nami-juji-jime
  '9f0n8jez7iA': 5.5, // hadaka-jime
  EiqyoVcIAi8: 5.5, // okuri-eri-jime
  AIlTvZb4RlE: 5.5, // ude-garami
  OWgSOlCuMXw: 5.5, // ude-hishigi-juji-gatame
  SBf0aTma1VI: 5.5, // ude-hishigi-ude-gatame
  H2HtAJdiJcE: 5.5, // ude-hishigi-hiza-gatame
  '8F5p1zuJRG0': 5.5, // ude-hishigi-waki-gatame
  ZzEycg8R_9M: 5.5, // ude-hishigi-hara-gatame
  'ClY7g_pX-4s': 5.5, // ude-hishigi-ashi-gatame
  '6DnvhY0tQVM': 5.5, // ude-hishigi-te-gatame
  WefAmW4azhk: 5.5, // ude-hishigi-sankaku-gatame
  BWWb0GoAtZw: 5.5, // ashi-garami
  VoktcQAxEPg: 21.5, // 낙법
  BBZG9N4cW0U: 21.5, // 인사·자세
  zbBtzBd9Eg4: 21.5, // 걷기·이동
};

/** 인트로 건너뛰기를 켰을 때 시연이 시작되는 지점. 반복할 때 여기로 돌아간다(첫 재생은 `firstPlayStart`) */
export function introSkipFor(videoId: string): number {
  return INTRO_END_BY_VIDEO[videoId] ?? INTRO_SKIP_SECONDS;
}

/**
 * 재생이 시작된(PLAYING) 뒤 정지 화면 덮개를 걷어 내기까지(ms). controls=0이어도 YouTube는 시작 직후 제목·채널 바와
 * 가운데 일시정지 표시, 공유·채널 단추를 띄운다. 헤드리스 Chrome 실측(7라운드, 밭다리후리기·업어치기)에서 3.75초에도
 * 남아 있고 4.0초에는 사라졌다. 여유를 둬 4.5초.
 */
export const REVEAL_AFTER_PLAYING_MS = 4500;

/**
 * 첫 재생을 트는 지점(초). 덮개가 덮여 있는 동안 제목 화면이 지나가고, 걷히는 순간 첫 시연이 시작하도록 덮개 시간만큼 앞당긴다.
 * `skipTo`는 `introSkipFor`의 값이다. 반복할 때는 덮개가 없으니 이 값이 아니라 `skipTo`로 돌아간다. 건너뛰기를 껐으면 처음부터 튼다.
 */
export function firstPlayStart(skipTo: number, isSkipOn: boolean): number {
  return isSkipOn ? Math.max(0, skipTo - REVEAL_AFTER_PLAYING_MS / 1000) : 0;
}

export const YOUTUBE_NOCOOKIE_HOST = 'https://www.youtube-nocookie.com';

/**
 * 재생 전 자리에 까는 정지 화면. `mqdefault`는 320×180(정확히 16:9)이라 영상 상자에 잘림 없이 맞고,
 * 한 장 6KB 안팎이다. 오프라인이면 못 불러오므로 화면은 실패 시 차분한 자리 표시로 바꾼다.
 */
export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

/**
 * IFrame API에 넘길 playerVars. iOS Safari에서 소리 없는 자동 재생이 되려면 `mute=1`과 `playsinline=1`이
 * 둘 다 있어야 한다(없으면 전체 화면으로 튀거나 재생이 막힌다). 사용자가 직접 누른 재생은 소리 설정을 따른다.
 *
 * 영상 위 YouTube 표시를 줄이는 값(2026-12-16 PO 결정 「바로 가기로 멈춘 장면에 YouTube 덮개가 안 보이게」):
 * - `controls=0`: 아래 조작 막대·진행 막대를 감춘다. `disablekb=1`·`fs=0`: 키보드·전체 화면 단추 없음.
 * - `rel=0`: 멈추거나 끝났을 때 추천 영상을 같은 채널 것으로만(완전히 끌 수는 없다. 그래서 끝나면 직접 되감는다).
 * - `iv_load_policy=3`: 특수효과(카드·주석)를 끈다.
 * - `modestbranding=1`: 2023-08부터 YouTube가 무시한다(로고는 늘 보인다). 무해해서 남겨 둔다.
 * - **끌 수 없는 것**: 재생이 시작되거나 이어질 때 위에 뜨는 제목·채널 바(`showinfo`는 2018년에 없어졌다)와 가운데 큰 단추,
 *   YouTube 로고. 앱은 이것을 지우지 못한다. 떠 있는 동안(`REVEAL_AFTER_PLAYING_MS`)은 정지 화면 덮개를 둔 채 기다렸다가 멈춘다(`holdFrame`).
 *   멈춘 뒤 그 시각으로 한 번 더 seekTo하면 YouTube가 일시정지 표시를 스스로 지운다.
 */
export function playerVarsFor(options: { auto: boolean; muted: boolean; start: number; origin: string }) {
  return {
    autoplay: 1,
    mute: options.auto || options.muted ? 1 : 0,
    playsinline: 1,
    controls: 0,
    disablekb: 1,
    fs: 0,
    rel: 0,
    iv_load_policy: 3,
    modestbranding: 1,
    // `start`는 정수만 받는다. 정확한 지점은 준비된 뒤 seekTo로 맞춘다(`VideoPlayer.tsx`).
    start: Math.floor(options.start),
    origin: options.origin,
  };
}

let apiPromise: Promise<typeof YT> | null = null;

export function loadYouTubeIframeApi(): Promise<typeof YT> {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }

    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      // 오프라인(지하철)에서는 스크립트가 안 온다. 그때 다시 누르면 새로 시도하도록 약속을 비운다.
      script.onerror = () => {
        apiPromise = null;
        script.remove();
        reject(new Error('YouTube API를 불러오지 못했어요'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/**
 * localStorage에 저장하는 불리언 설정. judo 사전 앱과 **같은 키**를 쓴다.
 * 두 앱이 같은 출처(GitHub Pages)에 있어서, 사전 앱에서 켜 둔 설정이 그대로 이어진다.
 */
function createBooleanPreference(key: string, defaultValue: boolean) {
  return {
    get(): boolean {
      try {
        const stored = localStorage.getItem(key);
        return stored === null ? defaultValue : stored === 'true';
      } catch {
        return defaultValue;
      }
    },
    set(value: boolean) {
      try {
        localStorage.setItem(key, String(value));
      } catch {
        // no-op
      }
    },
  };
}

// 기본값은 무음. 지하철에서 쓰는 앱이다. 자동 재생은 이 값과 상관없이 늘 무음으로 시작하고(브라우저 정책),
// 이 값은 「눌러서 재생」할 때만 쓴다.
export const mutePreference = createBooleanPreference('judo:video-muted', true);

// 준비 동작 구간을 건너뛸지. 기본값은 켜짐.
export const introSkipPreference = createBooleanPreference('judo:intro-skip-enabled', true);

/**
 * 「0.5배」(스펙 7-3). 기술을 옮겨 가도 유지되는 기기 설정이라 소리처럼 localStorage에 둔다(앱 상태·백업 아님).
 * judo 사전 앱에는 없는 설정이라 이 앱 키를 쓴다.
 */
export const halfSpeedPreference = createBooleanPreference('judo-log:video-half-speed', false);

/** 0.5배일 때 재생 속도. 0.25배는 넣지 않는다(멈춘 뒤 0.2초씩이 그 역할) */
export const HALF_SPEED_RATE = 0.5;

/** 멈춘 뒤 ‹ ›가 한 번에 움직이는 초(스펙 7-3). iOS Safari에서 이 간격의 프레임을 안 그리면 0.5로(실기기 확인 전) */
export const FRAME_STEP_SECONDS = 0.2;

/** 멈춘 채 한 칸 옮긴 위치. 0 밑으로는 가지 않는다 */
export function stepFrom(current: number, delta: number): number {
  return Math.max(0, Math.round((current + delta) * 1000) / 1000);
}

/**
 * 영상 막대(스펙 9-2-1). 재생 중 손잡이를 옮기는 간격과, 끄는 동안 프레임을 옮기는(seekTo) 간격(ms).
 * 끄는 동안은 `seekTo(v, true)`를 이 간격에 한 번만 부른다: 헤드리스에서 `seekTo(v, false)`는 멈춘 프레임을 바꾸지 않았고,
 * `true` + 250ms는 손가락을 따라 프레임이 바뀌었다.
 */
export const POSITION_POLL_MS = 250;
export const SCRUB_SEEK_MS = 250;

/** 막대 말풍선·읽기 값. 「0:22.0」(분:초.1자리) */
export function formatVideoTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return `${minutes}:${rest}`;
}

/**
 * 영상 안 장면·단계 자리(스펙 7-3, 스펙 9-3-1).
 * - `scene`: 카메라 방향이나 속도(느린 화면)가 바뀌는 첫 프레임. 누르면 이어서 튼다. 멈췄을 때 영상 왼쪽 위에 이름이 보인다.
 * - `step`: 느린 화면 구간에서 그 기술 가이드 단계 문장이 처음 보이는 프레임. 라벨은 단계 머리말(무너뜨리기·짓기·걸기)만.
 *   누르면 그 자리로 가서 멈춘다(뜯어보는 자리). 가이드 단계가 없는 기술은 `stepMarkProblems`의 규칙(스펙 9-3-3).
 */
export interface VideoMark {
  /** 초. 0.25초 단위로 잰 값 */
  at: number;
  /** 바로 가기 단추(단계·`isShortcut` 장면)는 5글자 이하, 나머지 장면은 6글자 이하. 바로 가기 단추와 장면 이름 둘 다에 쓴다. 장면 표의 긴 이름(「느린 화면(뒤에서 가까이)」)이 아니라 짧은 이름 */
  label: string;
  kind: 'scene' | 'step';
  /** 장면 중 「바로 가기」 줄에 올릴 것. 오너가 고른다. 영상당 1~2개 */
  isShortcut?: boolean;
}

/** 「바로 가기」 줄에 올리는 최대 개수(스펙 9-2-2). 320폭 한 줄: 「바로 가기」 + 5글자 이하 단추 3개 */
export const MAX_SHORTCUTS = 3;

/** 단계 칩 순서(가이드 단계 머리말 순서). 이 밖의 단계 이름(「닿는 순간」·「거는 순간」)은 그 뒤 */
const STEP_ORDER = ['무너뜨리기', '짓기', '걸기'];
const stepRank = (m: VideoMark) => {
  const i = STEP_ORDER.indexOf(m.label);
  return i < 0 ? STEP_ORDER.length : i;
};

/**
 * 「바로 가기」 한 줄(스펙 9-2-2). 단계 자리 전부 + 오너가 고른 장면(`isShortcut`). 최대 3개이고 넘치면 단계를 먼저 넣는다.
 * 보여 주는 순서는 기술마다 같게(10차 써 보기 8, PO 결정): 단계(무너뜨리기 · 짓기 · 걸기) 먼저, 그다음 장면(시간 순).
 * 전에는 시간 순이라 안뒤축후리기는 「발 가까이 · 짓기 · 걸기」, 안다리후리기는 「짓기 · 걸기 · 발 가까이」였다.
 * 나머지 장면은 막대 눈금으로만 남는다(Z씨 결정 6: 「단계로」「장면」 두 줄을 이 한 줄로 합친다).
 */
export function shortcutsFor(marks: { steps: readonly VideoMark[]; scenes: readonly VideoMark[] }): VideoMark[] {
  const steps = [...marks.steps].sort((a, b) => stepRank(a) - stepRank(b) || a.at - b.at);
  const scenes = marks.scenes.filter((m) => m.isShortcut === true).sort((a, b) => a.at - b.at);
  return [...steps, ...scenes].slice(0, MAX_SHORTCUTS);
}

/**
 * 장면 이름의 화면 말(10차 써 보기 7, PO 결정). 「발 가까이」는 눌러 보기 전엔 뭔지 몰랐다(발을 크게 보여 주는 장면).
 * 저장된 이름(`VIDEO_SCENES`·장면 표)은 그대로 두고 칩과 멈춘 장면 이름에서만 바꿔 보인다. 바로 가기 이름 규칙(`MARK_LABEL_MAX`, 띄어쓰기 포함 5자) 안.
 * 「옆에서 크게」(6자)는 320폭에서 칩이 둘째 줄로 밀려(shoot-browse 스펙 13 한 줄 규칙) 「옆 크게」로 줄였다.
 */
export const SCENE_DISPLAY_LABEL: Readonly<Record<string, string>> = {
  '발 가까이': '발 크게',
  '옆 가까이': '옆 크게',
  '뒤 가까이': '뒤 크게',
  '앞 가까이': '앞 크게',
  '다리 가까이': '다리 크게',
};
/** 화면 이름 글자 수 상한(바로 가기 이름 `MARK_LABEL_MAX`와 같은 5, 띄어쓰기 포함) */
export const DISPLAY_LABEL_MAX = 5;

export function markDisplayLabel(label: string): string {
  return SCENE_DISPLAY_LABEL[label] ?? label;
}

/** 「짓기→걸기 반복」 끝: 걸기 자리 뒤 이만큼(영상 초)까지 보고 짓기로 돌아간다(0.5배라 실제로는 두 배) */
export const REPEAT_TAIL_S = 1.5;
/** 반복 중 재생 빠르기 */
export const REPEAT_RATE = 0.5;

/**
 * 「짓기→걸기 반복」 구간(10차 써 보기 6, PO 결정). 짓기·걸기 단계 자리가 둘 다 있는 영상만. 없으면 undefined(토글 없음)
 */
export function repeatRangeFor(steps: readonly VideoMark[]): { start: number; end: number } | undefined {
  const tsukuri = steps.find((m) => m.kind === 'step' && m.label === '짓기');
  const kake = steps.find((m) => m.kind === 'step' && m.label === '걸기');
  if (tsukuri === undefined || kake === undefined || kake.at < tsukuri.at) return undefined;
  return { start: tsukuri.at, end: kake.at + REPEAT_TAIL_S };
}

/** 가이드 단계가 없는 기술이 둘 수 있는 단계 자리 이름(스펙 9-3-3). 발기술은 발이 상대 발에 닿는 첫 프레임 */
export const TOUCH_MOMENT_LABEL = '닿는 순간';
/** 손·허리기술은 상대가 발에서 뜨기 시작하는 프레임 */
export const LIFT_MOMENT_LABEL = '거는 순간';
/** 바로 가기 단추에 오르는 이름(단계·`isShortcut` 장면) 글자 수 상한(바로 가기 단추 3개가 320폭 한 줄에 들어가게) */
export const MARK_LABEL_MAX = 5;
/** 바로 가기에 오르지 않는 장면 이름(멈췄을 때 왼쪽 위·막대 눈금) 글자 수 상한(2026-12-15 Z씨 결정, 「다리 가까이」) */
export const SCENE_LABEL_MAX = 6;
/**
 * 장면 이름으로 쓸 수 있는 말(장면 이름 기준, 2026-12-15 Z씨 결정. `docs/content/video-scene-check.md` 「장면 이름 기준」).
 * 「뒤…」= 거는 쪽(홍백 띠) 등 쪽, 「앞…」= 받는 쪽(검은 띠) 등 쪽. 영상마다 뜻이 달라지지 않게 이 목록 밖 이름은 쓰지 않는다.
 */
export const SCENE_LABELS: readonly string[] = [
  '처음',
  '느린 화면',
  '옆에서',
  '옆 가까이',
  '비스듬히',
  '뒤에서',
  '뒤 가까이',
  '뒤 멀리',
  '앞에서',
  '앞 가까이',
  '발 가까이',
  '다리 가까이',
  '반대쪽에서',
];
/** 영상 하나에 오너가 바로 가기로 고르는 장면 수 상한 */
export const SHORTCUT_SCENES_MAX = 2;

/**
 * 한 영상 자리 목록의 규칙 위반(데이터 검사, 테스트가 `VIDEO_SCENES` 전체에 돌린다). 비어 있으면 통과.
 * - 시각은 0.25초 단위, 바로 가기 단추 이름(단계·`isShortcut` 장면)은 5글자 이하, 나머지 장면 이름은 6글자 이하, 장면 이름은 `SCENE_LABELS` 안, `isShortcut`은 장면에만, 영상당 2개 이하.
 * - 가이드 단계가 있는 기술: 단계 이름은 그 가이드 단계 머리말(무너뜨리기·짓기·걸기). 글과 영상의 말을 같게 둔다.
 * - 가이드 단계가 없는 기술(스펙 9-3-3, Z씨 결정 (나)): 단계 자리는 하나만, 이름은 발기술 「닿는 순간」, 손·허리기술 「거는 순간」.
 *   누워메치기·굳히기는 단계 자리를 두지 않는다(장면만).
 */
export function stepMarkProblems(
  marks: readonly VideoMark[],
  technique: { category: TechniqueCategory; guideSteps: readonly string[] },
): string[] {
  const problems: string[] = [];
  marks.forEach((m) => {
    if (Math.round(m.at * 4) !== m.at * 4) problems.push(`${m.label} ${m.at}: 0.25초 단위가 아니에요`);
    const max = m.kind === 'step' || m.isShortcut === true ? MARK_LABEL_MAX : SCENE_LABEL_MAX;
    if ([...m.label].length > max) problems.push(`${m.label}: ${max}글자를 넘어요`);
    if (m.kind === 'scene' && !SCENE_LABELS.includes(m.label)) problems.push(`${m.label}: 장면 이름 목록(SCENE_LABELS)에 없어요`);
    if (m.isShortcut === true && m.kind !== 'scene') problems.push(`${m.label}: 바로 가기 표시는 장면에만 달아요`);
  });
  if (marks.filter((m) => m.isShortcut === true).length > SHORTCUT_SCENES_MAX) {
    problems.push(`바로 가기 장면은 ${SHORTCUT_SCENES_MAX}개까지예요`);
  }
  const steps = marks.filter((m) => m.kind === 'step');
  if (technique.guideSteps.length > 0) {
    steps
      .filter((m) => !technique.guideSteps.some((s) => s.startsWith(m.label)))
      .forEach((m) => problems.push(`${m.label}: 가이드 단계 머리말이 아니에요`));
    return problems;
  }
  const allowed =
    technique.category === 'ashi-waza'
      ? TOUCH_MOMENT_LABEL
      : technique.category === 'te-waza' || technique.category === 'koshi-waza'
        ? LIFT_MOMENT_LABEL
        : undefined;
  if (allowed === undefined) {
    if (steps.length > 0) problems.push(`가이드 단계가 없는 ${technique.category}에는 단계 자리를 두지 않아요`);
    return problems;
  }
  if (steps.length > 1) problems.push(`가이드 단계가 없는 기술은 단계 자리가 하나만이에요(${steps.length}개)`);
  steps.filter((m) => m.label !== allowed).forEach((m) => problems.push(`${m.label}: 이 기술의 단계 자리는 「${allowed}」만이에요`));
  return problems;
}

/**
 * 영상별 자리. 원본 표는 `docs/content/video-scene-check.md`(헤드리스 캡처 + 사람 판단). **표의 「확인」 칸이 「S씨 확인」인 줄만** 여기 싣는다
 * (스펙 9-3-2: 확인 전 줄을 「대략」으로 보이지 않는다. 2026-12-15 S씨 확인과 재확인으로 43줄 모두, 2026-12-16 입문 기술 6개 단계 10줄, 남은 입문 기술 5개 9줄 S씨 확인). 표에서 `scripts/scene-data-from-table.mjs`로 다시 쓴다. `isShortcut`은 표 「바로 가기」 칸이 「바로 가기」인 장면만.
 * 표와 어긋나면 `video-scene-table.test.ts`가 잡는다. 영상이 없으면 화면에는 막대만 있다(바로 가기 줄·막대 눈금·장면 이름 없음).
 * 「사람 확인 전」 줄(새로 잰 단계)은 개발 서버 시험 자리(`window.__JUDO_TEST_SCENES__`)로만 띄운다.
 */
export const VIDEO_SCENES: Readonly<Record<string, readonly VideoMark[]>> = {
  // 안뒤축후리기
  '3Jb3tZvr9Ng': [
    { at: 5.5, label: '처음', kind: 'scene' },
    { at: 11.5, label: '다리 가까이', kind: 'scene' },
    { at: 19.5, label: '반대쪽에서', kind: 'scene' },
    { at: 24.5, label: '발 가까이', kind: 'scene', isShortcut: true },
    { at: 27.5, label: '짓기', kind: 'step' },
    { at: 28, label: '걸기', kind: 'step' },
    { at: 32, label: '뒤에서', kind: 'scene' },
    { at: 37.5, label: '뒤 가까이', kind: 'scene' },
    { at: 47.5, label: '앞에서', kind: 'scene' },
    { at: 52, label: '앞 가까이', kind: 'scene' },
  ],
  // 업어치기
  'zIq0xI0ogxk': [
    { at: 4.5, label: '처음', kind: 'scene' },
    { at: 9, label: '비스듬히', kind: 'scene' },
    { at: 14, label: '앞에서', kind: 'scene' },
    { at: 18, label: '느린 화면', kind: 'scene' },
    { at: 27, label: '옆에서', kind: 'scene' },
    { at: 31, label: '옆 가까이', kind: 'scene', isShortcut: true },
    { at: 34, label: '짓기', kind: 'step' },
    { at: 35.5, label: '걸기', kind: 'step' },
    { at: 42.5, label: '뒤 멀리', kind: 'scene' },
    { at: 46, label: '비스듬히', kind: 'scene' },
    { at: 51.5, label: '뒤에서', kind: 'scene' },
    { at: 56.5, label: '뒤 가까이', kind: 'scene' },
  ],
  // 밭다리후리기
  'c-A_nP7mKAc': [
    { at: 5.5, label: '처음', kind: 'scene' },
    { at: 11, label: '발 가까이', kind: 'scene' },
    { at: 12.5, label: '짓기', kind: 'step' },
    { at: 13, label: '걸기', kind: 'step' },
    { at: 18.5, label: '옆에서', kind: 'scene' },
    { at: 24, label: '느린 화면', kind: 'scene' },
    { at: 37, label: '뒤에서', kind: 'scene' },
    { at: 42, label: '발 가까이', kind: 'scene' },
    { at: 49.5, label: '앞에서', kind: 'scene' },
    { at: 55, label: '앞 가까이', kind: 'scene' },
  ],
  // 안다리후리기
  '0itJFhV9pDQ': [
    { at: 5.5, label: '처음', kind: 'scene' },
    { at: 10.5, label: '느린 화면', kind: 'scene' },
    { at: 15, label: '짓기', kind: 'step' },
    { at: 15.75, label: '걸기', kind: 'step' },
    { at: 21, label: '옆에서', kind: 'scene' },
    { at: 26, label: '비스듬히', kind: 'scene' },
    { at: 31.5, label: '앞에서', kind: 'scene' },
    { at: 36.5, label: '발 가까이', kind: 'scene', isShortcut: true },
    { at: 43.5, label: '뒤에서', kind: 'scene' },
    { at: 48, label: '뒤 가까이', kind: 'scene' },
    { at: 57.5, label: '옆에서', kind: 'scene' },
  ],
  // 빗당겨치기
  '4x6S3Q-Ktv8': [
    { at: 20.75, label: '걸기', kind: 'step' },
  ],
  // 허리띄기
  'bPKwtB4lyOQ': [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 13, label: '걸기', kind: 'step' },
  ],
  // 허리껴치기
  'yhu1mfy2vJ4': [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 12.75, label: '걸기', kind: 'step' },
  ],
  // 허리후리기
  'qTo8HlAAkOo': [
    { at: 11.75, label: '짓기', kind: 'step' },
    { at: 12.25, label: '걸기', kind: 'step' },
  ],
  // 발목받치기
  '699i--pvYmE': [
    { at: 47, label: '짓기', kind: 'step' },
    { at: 47.25, label: '걸기', kind: 'step' },
  ],
  // 허벅다리걸기
  'iUpSu5J-bgw': [
    { at: 13, label: '걸기', kind: 'step' },
  ],
  // 배대뒤치기
  '880WbHvHv6A': [
    { at: 24.5, label: '짓기', kind: 'step' },
    { at: 25, label: '걸기', kind: 'step' },
  ],
  // 곁누르기
  'NDaQuJOFBYk': [
    { at: 19, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 44.5, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 십자조르기
  'k2cHry9HByQ': [
    { at: 19.5, label: '뒤에서', kind: 'scene', isShortcut: true },
    { at: 40, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 맨손조르기
  '9f0n8jez7iA': [
    { at: 41, label: '옆에서', kind: 'scene', isShortcut: true },
  ],
  // 팔가로누워꺾기
  'OWgSOlCuMXw': [
    { at: 26, label: '비스듬히', kind: 'scene', isShortcut: true },
    { at: 34, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 한팔업어치기
  'FQnOlCxo4oI': [
    { at: 32.25, label: '짓기', kind: 'step' },
    { at: 33, label: '걸기', kind: 'step' },
  ],
  // 업어떨어뜨리기
  'vu1TMVNnq34': [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 12.5, label: '걸기', kind: 'step' },
  ],
  // 허리채기
  'McfzA0yRVt4': [
    { at: 11, label: '짓기', kind: 'step' },
    { at: 13.5, label: '걸기', kind: 'step' },
  ],
  // 나오는발차기
  '4BUUvqxi_Kk': [
    { at: 45.75, label: '걸기', kind: 'step' },
  ],
  // 무릎대돌리기
  'JPJx9-oAVns': [
    { at: 31, label: '짓기', kind: 'step' },
    { at: 31.5, label: '걸기', kind: 'step' },
  ],
  // 모두걸기
  'nw1ZdRjrdRI': [
    { at: 17.25, label: '걸기', kind: 'step' },
  ],
  // 발뒤축후리기
  'jeQ541ScLB4': [
    { at: 12.75, label: '걸기', kind: 'step' },
  ],
  // 허리튀기
  'M9_7De6A1kk': [
    { at: 36, label: '짓기', kind: 'step' },
    { at: 37.5, label: '걸기', kind: 'step' },
  ],
  // 허리돌리기
  'SU7Id6uVJ44': [
    { at: 32.75, label: '짓기', kind: 'step' },
    { at: 33.25, label: '걸기', kind: 'step' },
  ],
  // 어깨누르기
  'zQR3IOXxO_Q': [
    { at: 16.25, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 38.25, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 세로누르기
  '55-rFmBx53g': [
    { at: 15.75, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 35.75, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 죽지걸어조르기
  'EiqyoVcIAi8': [
    { at: 31.5, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 40.75, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 팔얽어비틀기
  'AIlTvZb4RlE': [
    { at: 12.75, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 옆으로떨어뜨리기
  'MnNG67pF_a0': [
    { at: 14.25, label: '짓기', kind: 'step' },
    { at: 14.75, label: '걸기', kind: 'step' },
  ],
  // 어깨로메치기
  'cnHRhSy8yi4': [
    { at: 14, label: '짓기', kind: 'step' },
    { at: 15.75, label: '걸기', kind: 'step' },
  ],
  // 안오금띄기
  '5VhduA5xkbA': [
    { at: 17, label: '짓기', kind: 'step' },
    { at: 17.5, label: '걸기', kind: 'step' },
  ],
  // 오금대떨어뜨리기
  '3b9Me3Fohpk': [
    { at: 26.25, label: '짓기', kind: 'step' },
    { at: 27.25, label: '걸기', kind: 'step' },
  ],
};

/** 한 영상의 단계·장면 자리. 시간 순. 없으면 둘 다 빈 배열(화면은 바로 가기 줄·눈금·장면 이름을 숨긴다) */
export function marksFor(
  videoId: string,
  scenes: Readonly<Record<string, readonly VideoMark[]>> = VIDEO_SCENES,
): { steps: VideoMark[]; scenes: VideoMark[] } {
  const list = [...(scenes[videoId] ?? [])].sort((a, b) => a.at - b.at);
  return { steps: list.filter((m) => m.kind === 'step'), scenes: list.filter((m) => m.kind === 'scene') };
}

/**
 * 멈췄을 때 영상 왼쪽 위에 보이는 장면 이름(스펙 9-2-3). 지금 자리 이전(같은 자리 포함)의 마지막 장면.
 * 0.25초 단위로 잰 자리와 0.2초 칸이 어긋나 보이지 않게 0.05초 여유를 둔다. 첫 장면보다 앞이면 없다.
 */
export function sceneAt(scenes: readonly VideoMark[], at: number): VideoMark | undefined {
  let found: VideoMark | undefined;
  for (const m of scenes) if (m.kind === 'scene' && m.at <= at + 0.05 && (found === undefined || m.at >= found.at)) found = m;
  return found;
}
