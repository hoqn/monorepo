/**
 * 영상 인트로 스킵 시각, 장면·단계 타임스탬프, 썸네일 URL 등 순수 YouTube 메타데이터.
 * 브라우저 DOM/localStorage 의존성을 완전히 제거하고 packages/judo-log 검증 데이터를 그대로 이식했다.
 */
import type { TechniqueCategory } from '@/types';

export const INTRO_SKIP_SECONDS = 4.5;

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

export function introSkipFor(videoId: string): number {
  return INTRO_END_BY_VIDEO[videoId] ?? INTRO_SKIP_SECONDS;
}

/**
 * YouTube IFrame 재생 시작 후 상단 제목 바·가운데 단추·추천 띠가 스스로 사라지기까지 걸리는 시간(ms).
 * 인트로(정적 타이틀 카드) 동안 이 시간을 지나가게 하면 실제 시연 시작 시점에는 깨끗한 화면이 나온다.
 */
export const REVEAL_AFTER_PLAYING_MS = 4500;

/** 첫 재생을 시작할 시각(초). 시연 시작 지점(`skipTo`)보다 초기 UI 소멸 시간만큼 앞당긴다. */
export function firstPlayStart(skipTo: number, isSkipOn: boolean): number {
  return isSkipOn ? Math.max(0, skipTo - REVEAL_AFTER_PLAYING_MS / 1000) : 0;
}

export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function youtubeHqThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
}

export function youtubeWatchUrl(videoId: string, startSeconds = 0): string {
  const s = Math.floor(Math.max(0, startSeconds));
  return s > 0 ? `https://www.youtube.com/watch?v=${videoId}&t=${s}s` : `https://www.youtube.com/watch?v=${videoId}`;
}

export const HALF_SPEED_RATE = 0.5;
export const REPEAT_RATE = 0.5;
export const REPEAT_TAIL_S = 1.5;
export const FRAME_STEP_SECONDS = 0.2;
export const POSITION_POLL_MS = 250;

export function stepFrom(current: number, delta: number): number {
  return Math.max(0, Math.round((current + delta) * 1000) / 1000);
}

export function formatVideoTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return `${minutes}:${rest}`;
}

export interface VideoMark {
  at: number;
  label: string;
  kind: 'scene' | 'step';
  isShortcut?: boolean;
}

export const MAX_SHORTCUTS = 3;

const STEP_ORDER = ['무너뜨리기', '짓기', '걸기'];
const stepRank = (m: VideoMark) => {
  const i = STEP_ORDER.indexOf(m.label);
  return i < 0 ? STEP_ORDER.length : i;
};

export function shortcutsFor(marks: { steps: readonly VideoMark[]; scenes: readonly VideoMark[] }): VideoMark[] {
  const steps = [...marks.steps].sort((a, b) => stepRank(a) - stepRank(b) || a.at - b.at);
  const scenes = marks.scenes.filter((m) => m.isShortcut === true).sort((a, b) => a.at - b.at);
  return [...steps, ...scenes].slice(0, MAX_SHORTCUTS);
}

export const SCENE_DISPLAY_LABEL: Readonly<Record<string, string>> = {
  '발 가까이': '발 크게',
  '옆 가까이': '옆 크게',
  '뒤 가까이': '뒤 크게',
  '앞 가까이': '앞 크게',
  '다리 가까이': '다리 크게',
};

export const DISPLAY_LABEL_MAX = 5;

export function markDisplayLabel(label: string): string {
  return SCENE_DISPLAY_LABEL[label] ?? label;
}

export function repeatRangeFor(steps: readonly VideoMark[]): { start: number; end: number } | undefined {
  const tsukuri = steps.find((m) => m.kind === 'step' && m.label === '짓기');
  const kake = steps.find((m) => m.kind === 'step' && m.label === '걸기');
  if (tsukuri === undefined || kake === undefined || kake.at < tsukuri.at) return undefined;
  return { start: tsukuri.at, end: kake.at + REPEAT_TAIL_S };
}

export const TOUCH_MOMENT_LABEL = '닿는 순간';
export const LIFT_MOMENT_LABEL = '거는 순간';
export const MARK_LABEL_MAX = 5;
export const SCENE_LABEL_MAX = 6;
export const SHORTCUT_SCENES_MAX = 2;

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

export function stepMarkProblems(
  marks: readonly VideoMark[],
  technique: { category: TechniqueCategory; guideSteps: readonly string[] },
): string[] {
  const problems: string[] = [];
  marks.forEach((m) => {
    if (Math.round(m.at * 4) !== m.at * 4) problems.push(`${m.label} ${m.at}: 0.25초 단위가 아니에요`);
    const max = m.kind === 'step' || m.isShortcut === true ? MARK_LABEL_MAX : SCENE_LABEL_MAX;
    if ([...m.label].length > max) problems.push(`${m.label}: ${max}글자를 넘어요`);
    if (m.kind === 'scene' && !SCENE_LABELS.includes(m.label)) problems.push(`${m.label}: 장면 이름 목록에 없어요`);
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
  zIq0xI0ogxk: [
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
  '4x6S3Q-Ktv8': [{ at: 20.75, label: '걸기', kind: 'step' }],
  // 허리띄기
  bPKwtB4lyOQ: [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 13, label: '걸기', kind: 'step' },
  ],
  // 허리껴치기
  yhu1mfy2vJ4: [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 12.75, label: '걸기', kind: 'step' },
  ],
  // 허리후리기
  qTo8HlAAkOo: [
    { at: 11.75, label: '짓기', kind: 'step' },
    { at: 12.25, label: '걸기', kind: 'step' },
  ],
  // 발목받치기
  '699i--pvYmE': [
    { at: 47, label: '짓기', kind: 'step' },
    { at: 47.25, label: '걸기', kind: 'step' },
  ],
  // 허벅다리걸기
  'iUpSu5J-bgw': [{ at: 13, label: '걸기', kind: 'step' }],
  // 배대뒤치기
  '880WbHvHv6A': [
    { at: 24.5, label: '짓기', kind: 'step' },
    { at: 25, label: '걸기', kind: 'step' },
  ],
  // 곁누르기
  NDaQuJOFBYk: [
    { at: 19, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 44.5, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 십자조르기
  k2cHry9HByQ: [
    { at: 19.5, label: '뒤에서', kind: 'scene', isShortcut: true },
    { at: 40, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 맨손조르기
  '9f0n8jez7iA': [{ at: 41, label: '옆에서', kind: 'scene', isShortcut: true }],
  // 팔가로누워꺾기
  OWgSOlCuMXw: [
    { at: 26, label: '비스듬히', kind: 'scene', isShortcut: true },
    { at: 34, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 한팔업어치기
  FQnOlCxo4oI: [
    { at: 32.25, label: '짓기', kind: 'step' },
    { at: 33, label: '걸기', kind: 'step' },
  ],
  // 업어떨어뜨리기
  vu1TMVNnq34: [
    { at: 12, label: '짓기', kind: 'step' },
    { at: 12.5, label: '걸기', kind: 'step' },
  ],
  // 허리채기
  McfzA0yRVt4: [
    { at: 11, label: '짓기', kind: 'step' },
    { at: 13.5, label: '걸기', kind: 'step' },
  ],
  // 나오는발차기
  '4BUUvqxi_Kk': [{ at: 45.75, label: '걸기', kind: 'step' }],
  // 무릎대돌리기
  'JPJx9-oAVns': [
    { at: 31, label: '짓기', kind: 'step' },
    { at: 31.5, label: '걸기', kind: 'step' },
  ],
  // 모두걸기
  nw1ZdRjrdRI: [{ at: 17.25, label: '걸기', kind: 'step' }],
  // 발뒤축후리기
  jeQ541ScLB4: [{ at: 12.75, label: '걸기', kind: 'step' }],
  // 허리튀기
  M9_7De6A1kk: [
    { at: 36, label: '짓기', kind: 'step' },
    { at: 37.5, label: '걸기', kind: 'step' },
  ],
  // 허리돌리기
  SU7Id6uVJ44: [
    { at: 32.75, label: '짓기', kind: 'step' },
    { at: 33.25, label: '걸기', kind: 'step' },
  ],
  // 어깨누르기
  zQR3IOXxO_Q: [
    { at: 16.25, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 38.25, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 세로누르기
  '55-rFmBx53g': [
    { at: 15.75, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 35.75, label: '뒤 가까이', kind: 'scene', isShortcut: true },
  ],
  // 죽지걸어조르기
  EiqyoVcIAi8: [
    { at: 31.5, label: '옆에서', kind: 'scene', isShortcut: true },
    { at: 40.75, label: '옆 가까이', kind: 'scene', isShortcut: true },
  ],
  // 팔얽어비틀기
  AIlTvZb4RlE: [{ at: 12.75, label: '옆 가까이', kind: 'scene', isShortcut: true }],
  // 옆으로떨어뜨리기
  MnNG67pF_a0: [
    { at: 14.25, label: '짓기', kind: 'step' },
    { at: 14.75, label: '걸기', kind: 'step' },
  ],
  // 어깨로메치기
  cnHRhSy8yi4: [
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

export function marksFor(
  videoId: string,
  scenes: Readonly<Record<string, readonly VideoMark[]>> = VIDEO_SCENES,
): { steps: VideoMark[]; scenes: VideoMark[] } {
  const list = [...(scenes[videoId] ?? [])].sort((a, b) => a.at - b.at);
  return { steps: list.filter((m) => m.kind === 'step'), scenes: list.filter((m) => m.kind === 'scene') };
}

export function sceneAt(scenes: readonly VideoMark[], at: number): VideoMark | undefined {
  let found: VideoMark | undefined;
  for (const m of scenes) {
    if (m.kind === 'scene' && m.at <= at + 0.05 && (found === undefined || m.at >= found.at)) found = m;
  }
  return found;
}

/** 단계 문장("짓기: …")의 앞머리말과 일치하는 영상 단계 시각을 찾는다. */
export function stepMarkForText(steps: readonly VideoMark[], stepText: string): VideoMark | undefined {
  return steps.find((m) => stepText.startsWith(m.label));
}
