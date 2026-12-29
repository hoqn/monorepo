import { useColorScheme } from 'react-native';

/**
 * JudoKit quiet language (v7) colour roles.
 *
 * 청색은 내가 수련한 것에만 (다녀온 날, 배운 횟수, 한 뒤의 오늘 배움 · 오늘 기록).
 * 빨강은 안전 안내에만. 나머지는 먹 · 회색 · 시연 사진. 분류(메치기 · 굳히기)는 색 없이 글자로 쓴다.
 *
 * 아래쪽 `text` · `surface` · `accent` 같은 이름은 아직 옮기지 않은 화면을 위한 별칭이다.
 * 새 코드는 위쪽 역할 이름(ink · t2 · line · fill · blue · blueText · blueMark · red · dot)을 쓴다.
 * t3는 없앴다(t2와 1.2:1 차이라 구분되지 않았다). 꺼진 상태는 DISABLED_OPACITY로 흐린다.
 */
export interface ThemeColors {
  isDark: boolean;
  /** 화면 바탕 */
  bg: string;
  /** 제목 · 본문 · 켜진 조작 */
  ink: string;
  /** 보조 글자, 꺼진 탭 */
  t2: string;
  /** 여백으로 부족할 때만 쓰는 가는 선 */
  line: string;
  /** 누르는 것의 면 (회색 버튼, 검색창). 내용 카드에는 쓰지 않는다 */
  fill: string;
  /** 수련 면: 다녀온 날 · 잔디 칸 · 한 뒤의 버튼 */
  blue: string;
  /** blue 위 글자 */
  onBlue: string;
  /** 수련 글자: 「2번 배움」. 내 기록으로 가는 곳에만 쓴다 */
  blueText: string;
  /** 잔디 칸 전용 청색 (바탕과 빈 칸 둘 다에 3:1 이상) */
  blueMark: string;
  /** 안전 안내에만 */
  red: string;
  /** 빈 잔디 칸 (장식, 뜻은 청색 칸이 맡는다) */
  dot: string;
  /** 영상 프레임 뒤 */
  mediaBg: string;
  /** 오류 대체 카드의 어두운 막 (활성 플레이어 위에는 쓰지 않는다) */
  scrim: string;
  // 옮기기 전 화면용 별칭
  surface: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
}

export const LIGHT_COLORS: ThemeColors = {
  isDark: false,
  bg: '#FFFFFF',
  ink: '#16181D',
  t2: '#5F6570',
  line: '#E8E9EC',
  fill: '#F2F3F5',
  blue: '#1F3F9E',
  onBlue: '#FFFFFF',
  blueText: '#1F3F9E',
  blueMark: '#1F3F9E',
  red: '#B3261E',
  dot: '#E3E5E9',
  mediaBg: '#0F172A',
  scrim: 'rgba(0, 0, 0, 0.56)',
  surface: '#FFFFFF',
  surfaceSecondary: '#F2F3F5',
  text: '#16181D',
  textSecondary: '#5F6570',
  textTertiary: '#5F6570',
  border: '#E8E9EC',
  accent: '#16181D',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(22, 24, 29, 0.08)',
  danger: '#B3261E',
  dangerSoft: 'rgba(179, 38, 30, 0.08)',
};

export const DARK_COLORS: ThemeColors = {
  isDark: true,
  bg: '#0B0C0F',
  ink: '#F3F4F6',
  t2: '#A2A8B4',
  line: '#24272D',
  fill: '#1C1E23',
  blue: '#3D62CF',
  onBlue: '#FFFFFF',
  blueText: '#93ACF6',
  blueMark: '#7C9AF4',
  red: '#FF8A80',
  dot: '#24272D',
  mediaBg: '#09090B',
  scrim: 'rgba(0, 0, 0, 0.68)',
  surface: '#0B0C0F',
  surfaceSecondary: '#1C1E23',
  text: '#F3F4F6',
  textSecondary: '#A2A8B4',
  textTertiary: '#A2A8B4',
  border: '#24272D',
  accent: '#F3F4F6',
  onAccent: '#0B0C0F',
  accentSoft: 'rgba(243, 244, 246, 0.14)',
  danger: '#FF8A80',
  dangerSoft: 'rgba(255, 138, 128, 0.12)',
};

/**
 * 정적 썸네일 이미지 위 명도 보장용 고정 다크 오버레이 상수.
 * YouTube RMF 준수: YoutubeVideoPlayer 영상 프레임 위에는 절대 사용하지 않는다.
 */
export const OVERLAY_PILL = {
  badgeBg: 'rgba(15, 23, 42, 0.72)',
  playBg: 'rgba(15, 23, 42, 0.62)',
  fg: '#FFFFFF',
} as const;

export function useThemeColors(): ThemeColors {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}

/** 4의 배수 간격. 화면 좌우 여백은 xl(20), 구역 사이 24~32. */
export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  section: 28,
} as const;

/** 꺼진 조작 */
export const DISABLED_OPACITY = 0.38;

/** 화면 좌우 여백 */
export const PAGE_MARGIN = 20;

/** 누르는 영역 최소 크기 */
export const TAP_MIN = 44;

/**
 * 모양. 완전히 둥근 모양(pill)은 누르는 것에만 쓴다. 지나가는 표시(잔디 칸 등)는 둥글리지 않는다.
 */
export const RADIUS = {
  /** 잔디 칸 같은 지나가는 표시 */
  mark: 3,
  /** 사진 (큰 사진 · 목록 사진 · 작은 사진 모두) */
  photo: 10,
  /** 시트 위쪽 */
  sheet: 22,
  /** 누르는 것 */
  pill: 999,
  // 옮기기 전 화면용 (새 코드에서는 쓰지 않는다)
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;
