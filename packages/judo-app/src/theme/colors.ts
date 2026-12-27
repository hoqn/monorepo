import { Platform, useColorScheme, type ViewStyle } from 'react-native';
import type { TechniqueCategory, TechniqueGroup } from '@/types';

export interface ThemeColors {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  amber: string;
  amberSoft: string;
  danger: string;
  dangerSoft: string;
  green: string;
  greenSoft: string;
  throwTint: string;
  throwSoft: string;
  grappleTint: string;
  grappleSoft: string;
  mediaBg: string;
  scrim: string;
}

export const LIGHT_COLORS: ThemeColors = {
  isDark: false,
  bg: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceSecondary: '#E9E9EF',
  text: '#111827',
  textSecondary: '#525866',
  textTertiary: '#606774',
  border: 'rgba(17, 24, 39, 0.09)',
  accent: '#18181B',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(24, 24, 27, 0.08)',
  amber: '#92400E',
  amberSoft: 'rgba(146, 64, 14, 0.11)',
  danger: '#B91C1C',
  dangerSoft: 'rgba(185, 28, 28, 0.10)',
  green: '#046C4E',
  greenSoft: 'rgba(4, 108, 78, 0.10)',
  throwTint: '#1D4ED8',
  throwSoft: 'rgba(29, 78, 216, 0.09)',
  grappleTint: '#9A3412',
  grappleSoft: 'rgba(154, 52, 18, 0.09)',
  mediaBg: '#0F172A',
  scrim: 'rgba(0, 0, 0, 0.56)',
};

export const DARK_COLORS: ThemeColors = {
  isDark: true,
  bg: '#000000',
  surface: '#1C1C1E',
  surfaceSecondary: '#2C2C2E',
  text: '#F9FAFB',
  textSecondary: '#9CA3AF',
  textTertiary: '#8D95A3',
  border: 'rgba(255, 255, 255, 0.12)',
  accent: '#F4F4F5',
  onAccent: '#09090B',
  accentSoft: 'rgba(244, 244, 245, 0.14)',
  amber: '#FBBF24',
  amberSoft: 'rgba(251, 191, 36, 0.16)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.18)',
  green: '#34D399',
  greenSoft: 'rgba(52, 211, 153, 0.16)',
  throwTint: '#60A5FA',
  throwSoft: 'rgba(96, 165, 250, 0.16)',
  grappleTint: '#FB923C',
  grappleSoft: 'rgba(251, 146, 60, 0.16)',
  mediaBg: '#09090B',
  scrim: 'rgba(0, 0, 0, 0.68)',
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

export function groupTint(colors: ThemeColors, group: TechniqueGroup): { fg: string; bg: string } {
  return group === '메치기'
    ? { fg: colors.throwTint, bg: colors.throwSoft }
    : { fg: colors.grappleTint, bg: colors.grappleSoft };
}

export function categoryTint(colors: ThemeColors, category: TechniqueCategory): { fg: string; bg: string } {
  const isGrapple =
    category === 'osaekomi-waza' || category === 'shime-waza' || category === 'kansetsu-waza';
  return isGrapple
    ? { fg: colors.grappleTint, bg: colors.grappleSoft }
    : { fg: colors.throwTint, bg: colors.throwSoft };
}

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

/**
 * 한자 디스플레이 마크용 세리프 폰트 축 (iOS 기본 내장 히라기노 명조, 번들 용량 0KB).
 * UI 크롬(SF Pro)과 의도적 타이포그래피 대비를 만든다.
 */
export const SERIF_FONT =
  Platform?.select?.({ ios: 'Hiragino Mincho ProN', default: 'serif' }) ?? 'serif';

/**
 * 크로스플랫폼 카드 엘리베이션 토큰 (iOS shadow* + Android elevation 페어링).
 * 라이트 모드에서는 #F2F2F7 캔버스 위 미세 부양감을 주고, 다크 모드에서는 헤어라인 보더로 분리한다.
 */
export const CARD_ELEVATION: { light: ViewStyle; dark: ViewStyle } = {
  light: {
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  dark: {
    shadowColor: '#000',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
};

export function cardElevation(isDark: boolean): ViewStyle {
  return isDark ? CARD_ELEVATION.dark : CARD_ELEVATION.light;
}
