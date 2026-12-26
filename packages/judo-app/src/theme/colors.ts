import { useColorScheme } from 'react-native';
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
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  border: 'rgba(17, 24, 39, 0.08)',
  accent: '#1D4ED8',
  accentSoft: 'rgba(29, 78, 216, 0.10)',
  amber: '#B45309',
  amberSoft: 'rgba(180, 83, 9, 0.11)',
  danger: '#DC2626',
  dangerSoft: 'rgba(220, 38, 38, 0.10)',
  green: '#047857',
  greenSoft: 'rgba(4, 120, 87, 0.10)',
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
  textTertiary: '#6B7280',
  border: 'rgba(255, 255, 255, 0.11)',
  accent: '#60A5FA',
  accentSoft: 'rgba(96, 165, 250, 0.18)',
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
