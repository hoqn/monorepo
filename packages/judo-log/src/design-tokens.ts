import type { TokenName, TokenValue } from '@astryxdesign/core/theme';

/**
 * 매트밖 디자인 토큰 — 색·글자 크기·간격·모서리·그림자 값은 **이 파일 한 곳**에서만 정한다.
 *
 * 스펙 10 「들고 다니고 싶은 기술 수첩」(2026-12-15 Z씨 결정): 다다미 미색 바탕, 남색 주 색, 홍백의 붉은색은 작은 표시 세 군데만,
 * 시스템 글꼴 본문 16px·행간 1.65, 한 화면 위계 31 / 20 / 16·14, 카드는 테두리 없이 그림자 하나.
 * 바꾸기 전 화면은 `docs/redesign/before-*.png`(같은 구조, neutral 값).
 *
 * - `THEME_TOKENS`: Astryx 테마 변수(`--color-*`, `--font-size-*`, `--text-*`, `--spacing-*`, `--radius-*`, `--shadow-*` …).
 *   `src/theme.ts`가 `defineTheme({ tokens })`로 넣는다. 화면 코드는 `var(--…)`로만 읽는다.
 *   색은 `[밝을 때, 어두울 때]`(시스템 설정을 따른다).
 * - `APP_TOKENS`: 앱에만 있는 크기·글자 다듬기. 값은 위 테마 변수로만 적는다.
 *
 * 화면 코드(.tsx)에 #hex·px·rem 같은 맨 값을 새로 쓰지 않는다(AGENTS.md 「Tokens for every value」).
 */

// ── 색 ────────────────────────────────────────────────────────────────
// 바탕·글자·아이콘·테두리·남색 accent·붉은 포인트는 스펙 10 1-1. 밝음 카드·바는 2차 손질에서 #FFFFFF(바탕과 구분). 오류·성공·경고와 다른 분류 색은 neutral 그대로.
// 붉은색(--color-*-red)은 「시합 금지」 토큰과 상세 안전 줄 아이콘 두 군데에만 쓴다(「처음이에요」 띠는 S씨 써 보기 3에서 뺐다).
const COLOR = {
  '--color-accent': ['#1F3A5F', '#A9C1E3'],
  '--color-accent-muted': ['#E2E8F0', '#26344A'],
  '--color-background-blue': ['#c4ddfb', '#9eb7ff3D'],
  '--color-background-body': ['#F6F1E7', '#14181F'],
  '--color-background-card': ['#FFFFFF', '#1C222B'],
  '--color-background-cyan': ['#a3e0ef', '#83c2d43D'],
  '--color-background-gray': ['#e5e5e5', 'var(--color-neutral)'],
  '--color-background-green': ['#c5e5c0', '#84c9803D'],
  '--color-background-muted': ['#EDE6D8', '#232A35'],
  '--color-background-orange': ['#fad0b5', '#ffa2583D'],
  '--color-background-pink': ['#fccadc', '#ff99c33D'],
  '--color-background-popover': ['#FFFDF8', '#232A35'],
  '--color-background-purple': ['#eccef3', '#f297ff3D'],
  '--color-background-red': ['#B3261E', '#F0857A'],
  '--color-background-surface': ['#FFFFFF', '#1C222B'],
  '--color-background-teal': ['#a5e3d6', '#7ec6b83D'],
  '--color-background-yellow': ['#f8da9d', '#deb4333D'],
  '--color-border': ['#E4DCCB', '#FFFFFF1A'],
  '--color-border-blue': ['#b1c9e7', '#6d9cfe'],
  '--color-border-cyan': ['#91d3e3', '#67a7b8'],
  '--color-border-emphasized': ['#8F8571', '#5B6576'],
  '--color-border-gray': ['#d4d4d4', '#262626'],
  '--color-border-green': ['#b2d1ac', '#69ad67'],
  '--color-border-orange': ['#e6bda2', '#e2883e'],
  '--color-border-pink': ['#e7b7c8', '#f273aa'],
  '--color-border-purple': ['#d8bbdf', '#dd74f0'],
  '--color-border-red': ['#B3261E', '#F0857A'],
  '--color-border-teal': ['#94d6c8', '#63ab9d'],
  '--color-border-yellow': ['#e4c279', '#c0990e'],
  '--color-error': ['#a50c25', '#ffc6c1'],
  '--color-error-muted': ['#facecb', '#ff9e973D'],
  '--color-icon-accent': ['#1F3A5F', '#A9C1E3'],
  '--color-icon-blue': ['#00458c', '#9eb7ff'],
  '--color-icon-cyan': ['#00505f', '#83c2d4'],
  '--color-icon-disabled': ['#a3a3a3', '#525252'],
  '--color-icon-gray': ['#525252', '#a3a3a3'],
  '--color-icon-green': ['#0c5700', '#84c980'],
  '--color-icon-orange': ['#6e3500', '#ffa258'],
  '--color-icon-pink': ['#83004b', '#ff99c3'],
  '--color-icon-primary': ['#1B2A41', '#F3EEE3'],
  '--color-icon-purple': ['#700084', '#f297ff'],
  '--color-icon-red': ['#B3261E', '#F0857A'],
  '--color-icon-secondary': ['#5A6270', '#B5AFA3'],
  '--color-icon-teal': ['#005348', '#7ec6b8'],
  '--color-icon-yellow': ['#584400', '#deb433'],
  '--color-neutral': ['#0000000F', '#FFFFFF1A'],
  '--color-on-accent': ['#FFFDF8', '#14181F'],
  '--color-on-dark': '#ffffff',
  '--color-on-error': ['#ffffff', '#171717'],
  '--color-on-light': '#171717',
  '--color-on-success': ['#ffffff', '#171717'],
  '--color-on-warning': '#171717',
  '--color-overlay': ['#00000080', '#000000CC'],
  '--color-overlay-hover': ['#1B2A410A', '#FFFFFF0A'],
  '--color-overlay-pressed': ['#1B2A4114', '#FFFFFF14'],
  '--color-shadow': ['#0000001A', '#0000004D'],
  '--color-skeleton': ['#ebebeb', '#525252'],
  '--color-success': ['#007004', '#9fe59b'],
  '--color-success-muted': ['#c5e5c0', '#84c9803D'],
  '--color-text-accent': ['#1F3A5F', '#A9C1E3'],
  '--color-text-blue': ['#00458c', '#c7d3ff'],
  '--color-text-cyan': ['#00505f', '#9edef0'],
  '--color-text-disabled': ['#9A9384', '#6B7280'],
  '--color-text-gray': ['#262626', '#e5e5e5'],
  '--color-text-green': ['#0c5700', '#9fe59b'],
  '--color-text-orange': ['#6e3500', '#ffc9a2'],
  '--color-text-pink': ['#83004b', '#ffc3da'],
  '--color-text-primary': ['#1B2A41', '#F3EEE3'],
  '--color-text-purple': ['#700084', '#fac1ff'],
  '--color-text-red': ['#B3261E', '#F0857A'],
  '--color-text-secondary': ['#5A6270', '#B5AFA3'],
  '--color-text-teal': ['#005348', '#99e2d3'],
  '--color-text-yellow': ['#584400', '#fdcf4f'],
  '--color-tint-hover': ['black', 'white'],
  '--color-warning': ['#745b00', '#fdcf4f'],
  '--color-warning-muted': ['#f8da9d', '#deb4333D'],
} satisfies Partial<Record<TokenName, TokenValue>>;

// ── 글자 크기 ─────────────────────────────────────────────────────────
// 본문 16px(스펙 10 1-2). 한 화면 위계 3단계: 31(3xl, 주인공) / 20(lg, 묶음 제목) / 16(base, 본문)·14(sm, 보조).
// 화면은 `type="body"` 같은 이름으로 쓰고, 이름별 크기·굵기·행간은 아래 `--text-*`.
const FONT_SIZE = {
  '--font-size-4xs': '0.375rem',
  '--font-size-3xs': '0.4375rem',
  '--font-size-2xs': '0.625rem',
  '--font-size-xs': '0.8125rem',
  '--font-size-sm': '0.875rem',
  '--font-size-base': '1rem',
  '--font-size-lg': '1.25rem',
  '--font-size-xl': '1.5625rem',
  '--font-size-2xl': '1.9375rem',
  '--font-size-3xl': '1.9375rem',
  '--font-size-4xl': '2.4375rem',
  '--font-size-5xl': '3.0625rem',
} satisfies Partial<Record<TokenName, TokenValue>>;

const FONT_WEIGHT = {
  '--font-weight-normal': '400',
  '--font-weight-medium': '500',
  '--font-weight-semibold': '600',
  '--font-weight-bold': '700',
} satisfies Partial<Record<TokenName, TokenValue>>;

/**
 * 글자 이름(type)별 크기·굵기·행간. Text/Heading의 `type`·`level`이 이 값을 쓴다.
 * heading 1·display-3 = 위계 1(31px 800), heading 2·3 = 위계 2(20px 700), heading 4 = 본문 굵게, large = 설명 문장(18px 600).
 */
const TYPE_SCALE = {
  '--text-display-1-size': 'var(--font-size-5xl)',
  '--text-display-1-weight': '400',
  '--text-display-1-leading': '1.2444',
  '--text-display-2-size': 'var(--font-size-4xl)',
  '--text-display-2-weight': '400',
  '--text-display-2-leading': '1.2973',
  '--text-display-3-size': 'var(--font-size-3xl)',
  '--text-display-3-weight': '800',
  '--text-display-3-leading': '1.2',
  '--text-heading-1-size': 'var(--font-size-3xl)',
  '--text-heading-1-weight': '800',
  '--text-heading-1-leading': '1.2',
  '--text-heading-2-size': 'var(--font-size-lg)',
  '--text-heading-2-weight': 'var(--font-weight-bold)',
  '--text-heading-2-leading': '1.4',
  '--text-heading-3-size': 'var(--font-size-lg)',
  '--text-heading-3-weight': 'var(--font-weight-bold)',
  '--text-heading-3-leading': '1.4',
  '--text-heading-4-size': 'var(--font-size-base)',
  '--text-heading-4-weight': 'var(--font-weight-bold)',
  '--text-heading-4-leading': '1.5',
  '--text-heading-5-size': 'var(--font-size-sm)',
  '--text-heading-5-weight': 'var(--font-weight-semibold)',
  '--text-heading-5-leading': '1.5',
  '--text-heading-6-size': 'var(--font-size-xs)',
  '--text-heading-6-weight': 'var(--font-weight-semibold)',
  '--text-heading-6-leading': '1.5',
  '--text-large-size': '1.125rem',
  '--text-large-weight': 'var(--font-weight-semibold)',
  '--text-large-leading': '1.5',
  '--text-body-size': 'var(--font-size-base)',
  '--text-body-weight': 'var(--font-weight-normal)',
  '--text-body-leading': '1.65',
  '--text-label-size': 'var(--font-size-base)',
  '--text-label-weight': 'var(--font-weight-medium)',
  '--text-label-leading': '1.5',
  '--text-supporting-size': 'var(--font-size-sm)',
  '--text-supporting-weight': 'var(--font-weight-normal)',
  '--text-supporting-leading': '1.5',
  '--text-code-size': 'var(--font-size-base)',
  '--text-code-weight': 'var(--font-weight-normal)',
  '--text-code-leading': '1.5',
} satisfies Partial<Record<TokenName, TokenValue>>;

// ── 간격 ──────────────────────────────────────────────────────────────
// Stack·Card의 `gap={3}`·`padding={4}` 같은 숫자가 이 칸을 쓴다(3 → --spacing-3).
const SPACING = {
  '--spacing-0': '0px',
  '--spacing-0-5': '2px',
  '--spacing-1': '4px',
  '--spacing-1-5': '6px',
  '--spacing-2': '8px',
  '--spacing-3': '12px',
  '--spacing-4': '16px',
  '--spacing-5': '20px',
  '--spacing-6': '24px',
  '--spacing-7': '28px',
  '--spacing-8': '32px',
  '--spacing-9': '36px',
  '--spacing-10': '40px',
  '--spacing-11': '44px',
  '--spacing-12': '48px',
} satisfies Partial<Record<TokenName, TokenValue>>;

/** 누르는 것의 높이와 테두리 두께. lg 44px은 theme.ts 9번 결정(한 손 엄지, HIG 44pt). */
const SIZE = {
  '--size-element-sm': '28px',
  '--size-element-md': '32px',
  '--size-element-lg': '2.75rem',
  '--border-width': '1px',
} satisfies Partial<Record<TokenName, TokenValue>>;

// ── 모서리 ────────────────────────────────────────────────────────────
// inner = 칩·작은 것 안쪽, element = 버튼·입력창, container = 카드·목록, page = 시트.
const RADIUS = {
  '--radius-none': '0px',
  '--radius-inner': '0.5rem',
  '--radius-element': '0.75rem',
  '--radius-container': '1.125rem',
  '--radius-page': '1.75rem',
  '--radius-full': '9999px',
} satisfies Partial<Record<TokenName, TokenValue>>;

// ── 그림자 ────────────────────────────────────────────────────────────
// low = 떠 있는 카드, med = 팝오버·토스트, high = 시트·대화상자. inset-* = 선택·상태 테두리.
const SHADOW = {
  // 밝음은 남색 그림자 두 겹, 어두움은 그림자가 안 보여 1px 줄 하나(light-dark는 색에만 걸려 겹마다 나눠 적는다)
  '--shadow-low':
    '0 1px 2px light-dark(#1B2A410F, transparent), 0 4px 12px light-dark(#1B2A410D, transparent), 0 0 0 1px light-dark(transparent, #FFFFFF14)',
  '--shadow-med':
    '0 2px 4px light-dark(#1B2A4114, transparent), 0 8px 24px light-dark(#1B2A4114, transparent), 0 0 0 1px light-dark(transparent, #FFFFFF1F)',
  '--shadow-high':
    '0 4px 6px light-dark(oklch(0 0 0 / 10%), oklch(0 0 0 / 50%)), 0 12px 24px light-dark(oklch(0 0 0 / 15%), oklch(0 0 0 / 70%)), inset 0 0 0 1px light-dark(transparent, oklch(1 0 0 / 15%))',
  '--shadow-inset-hover': 'inset 0px 0px 0px 2px #0074e24D',
  '--shadow-inset-selected': 'inset 0px 0px 0px 2px #0074e280',
  '--shadow-inset-success': 'inset 0px 0px 0px 2px #1981004D',
  '--shadow-inset-warning': 'inset 0px 0px 0px 2px #ffce2f4D',
  '--shadow-inset-error': 'inset 0px 0px 0px 2px #e33f4a4D',
} satisfies Partial<Record<TokenName, TokenValue>>;

/** Astryx 테마 변수 전체. `src/theme.ts`의 `defineTheme({ tokens })`로 들어간다. */
export const THEME_TOKENS: Partial<Record<TokenName, TokenValue>> = {
  ...COLOR,
  ...FONT_SIZE,
  ...FONT_WEIGHT,
  ...TYPE_SCALE,
  ...SPACING,
  ...SIZE,
  ...RADIUS,
  ...SHADOW,
};

/** 글꼴. 한글은 시스템 글꼴(Apple SD Gothic Neo 등)로 떨어진다. */
export const FONT_FAMILY = {
  // 'Figtree'는 글꼴 파일이 없어 어차피 대체 글꼴이 나왔다. 이름만 정직하게(스펙 10 1-2)
  sans: 'system-ui',
  sansFallbacks:
    '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  code: 'ui-monospace',
  codeFallbacks: '"SF Mono", Monaco, Consolas, monospace',
} as const;

/**
 * 앱에만 있는 값. 테마 변수를 조합해 적는다(맨 px 없음).
 */
export const APP_TOKENS = {
  /** 큰 글자(heading 1·display-3) 행간·자간. 스펙 10 1-2 */
  displayLeading: '1.2',
  displayTracking: '-0.02em',
  /** 묶음 제목(heading 2·3) 자간 */
  headingTracking: '-0.01em',
  /** 누르는 동안: ToggleButton 줄어듦, Collapsible 머리 흐려짐 */
  pressScale: 'scale(0.98)',
  pressOpacity: '0.6',
  /** 기술 표식(분류 픽토그램) 한 변. 목록 약 48px, 상세 88px */
  techniqueMark: 'calc(var(--size-element-lg) + var(--spacing-3))',
  techniqueMarkLarge: 'calc(var(--size-element-lg) * 2)',
  /** 홈 할 일 줄 머리 점 한 변(10px)과 「다음 할 일」 테두리 굵기(1.5px). 스펙 13 3 */
  todoDot: 'calc(var(--spacing-2) + var(--spacing-0-5))',
  todoDotRing: 'calc(var(--border-width) * 1.5)',
  /**
   * 영상 상자 모서리 18px(스펙 10 2-4). 개편 전 코드는 `var(--radius-md)`였는데 Astryx에 없는 변수라 0(각진 모서리)으로 그려졌다.
   */
  videoRadius: 'var(--radius-container)',
  /** 영상 도구 줄 단추: 최소 폭(누르는 폭 44px)과 좌우 안쪽 여백 */
  videoToolMinWidth: 'var(--spacing-11)',
  videoToolPaddingInline: 'var(--spacing-1)',
  /**
   * YouTube 플레이어가 차지할 최소 크기(가로·세로 모두). YouTube API 「Required Minimum Functionality」의
   * 「Embedded players must have a viewport that is at least 200px by 200px」(docs/content/youtube-policy-check.md).
   * 정책 값이라 토큰 대신 px로 둔다. 320 폭 16:9(180px)는 세로가 모자라 위아래를 YouTube가 검은 띠로 채운다.
   */
  videoMinSize: '200px',
  /** 본문 속 용어 단추: 누르는 높이(줄 높이는 그대로)와 밑줄 간격 */
  termHitHeight: 'var(--spacing-11)',
  termUnderlineOffset: 'var(--spacing-1)',
  /** 붉은 포인트 위 글자(「시합 금지」 토큰). 밝음 6.4, 어두움 7.1 대비 */
  onPoint: 'light-dark(#FFFDF8, #14181F)',
  /** 홈 첫 카드 큰 제목: 26px, 320 폭에서 24px(7.5vw). 단추처럼 보이지 않게 display-3(31px)보다 작게(S씨 반응, 2차 손질) */
  homeTitleSize: 'min(1.625rem, 7.5vw)',
  /** 옅은 남색 채운 단추(「대련 목표 정하기」): 주 단추(진한 남색)보다 약하고 테두리 단추보다 강하게 */
  tonalButtonBg: 'var(--color-accent-muted)',
  tonalButtonText: 'var(--color-text-accent)',
  /** 굳히기 분류 표식: 따뜻한 황토. 메치기는 남색 옅은 바탕 그대로 */
  groundMarkBg: 'light-dark(#F3E6CC, #3A2F1C)',
  groundMarkIcon: 'light-dark(#7A5418, #E6C58A)',
  /** 목록 기술 카드 최소 높이 72px, 이름 18px 700 */
  techCardMinHeight: 'calc(var(--spacing-12) + var(--spacing-6))',
  techNameSize: '1.125rem',
  /** 기술 상세 단계 번호 원 24px */
  stepNumberSize: 'var(--spacing-6)',
  /** 정리 끝 남색 체크 원 40px(스펙 11 2-1) */
  doneMarkSize: 'var(--spacing-10)',
  /** 빠른 기록 날짜 입력 폭 */
  quickLogDateWidth: '11rem',
  /** 상세 화면 섹션을 불러오는 동안 자리(Skeleton) 높이 */
  skeletonShort: 'calc(var(--size-element-lg) * 2.5)',
  skeletonMedium: 'calc(var(--size-element-lg) * 4)',
  skeletonTall: 'calc(var(--size-element-lg) * 6)',
} as const;

/** 이보다 좁은 화면(320 등)에서 영상 도구를 아이콘만으로 줄인다. 미디어 쿼리라 var()를 못 쓴다 */
export const NARROW_SCREEN_QUERY = '(max-width: 359px)';
