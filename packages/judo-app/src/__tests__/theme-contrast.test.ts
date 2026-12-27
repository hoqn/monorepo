import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: {
    select: <T,>(spec: { ios?: T; default?: T }) => spec.ios ?? spec.default,
  },
  useColorScheme: () => 'light',
}));

import {
  CARD_ELEVATION,
  DARK_COLORS,
  LIGHT_COLORS,
  OVERLAY_PILL,
  SERIF_FONT,
  cardElevation,
  categoryTint,
  groupTint,
  type ThemeColors,
} from '@/theme/colors';
import type { TechniqueCategory, TechniqueGroup } from '@/types';

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(color: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    const raw = hex[1] as string;
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgba =
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d*(?:\.\d+)?))?\s*\)$/i.exec(
      color.trim(),
    );
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] !== undefined ? Number(rgba[4]) : 1,
    };
  }
  throw new Error(`Unsupported color literal: ${color}`);
}

function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function linearChannel(c255: number): number {
  const s = c255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb: Rgba): number {
  return (
    0.2126 * linearChannel(rgb.r) +
    0.7152 * linearChannel(rgb.g) +
    0.0722 * linearChannel(rgb.b)
  );
}

function contrastRatio(fgColor: string, bgColor: string, backdrop?: string): number {
  const bgBase = parseColor(bgColor);
  const opaqueBg =
    bgBase.a < 1
      ? compositeOver(bgBase, parseColor(backdrop ?? '#FFFFFF'))
      : bgBase;
  const fgParsed = parseColor(fgColor);
  const opaqueFg = fgParsed.a < 1 ? compositeOver(fgParsed, opaqueBg) : fgParsed;
  const l1 = relativeLuminance(opaqueFg);
  const l2 = relativeLuminance(opaqueBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const WCAG_AA = 4.5;

const THEMES: ReadonlyArray<{ name: string; colors: ThemeColors }> = [
  { name: 'LIGHT_COLORS', colors: LIGHT_COLORS },
  { name: 'DARK_COLORS', colors: DARK_COLORS },
];

describe('WCAG 2.1 AA theme color contrast', () => {
  for (const { name, colors } of THEMES) {
    describe(name, () => {
      it('ensures primary, secondary, and tertiary text meet AA on surface, bg, and surfaceSecondary', () => {
        const textTokens: ReadonlyArray<keyof ThemeColors> = [
          'text',
          'textSecondary',
          'textTertiary',
        ];
        const bgTokens: ReadonlyArray<keyof ThemeColors> = ['surface', 'bg', 'surfaceSecondary'];

        for (const fgKey of textTokens) {
          for (const bgKey of bgTokens) {
            const ratio = contrastRatio(colors[fgKey] as string, colors[bgKey] as string);
            expect(
              ratio,
              `${name}.${fgKey} on ${bgKey} should be >= ${WCAG_AA}:1 (got ${ratio.toFixed(2)}:1)`,
            ).toBeGreaterThanOrEqual(WCAG_AA);
          }
        }
      });

      it('ensures accent and onAccent meet AA on all solid and soft surfaces', () => {
        const onAccentRatio = contrastRatio(colors.onAccent, colors.accent);
        expect(
          onAccentRatio,
          `${name}.onAccent on accent should be >= ${WCAG_AA}:1 (got ${onAccentRatio.toFixed(2)}:1)`,
        ).toBeGreaterThanOrEqual(WCAG_AA);

        for (const base of [colors.surface, colors.bg, colors.surfaceSecondary]) {
          expect(contrastRatio(colors.accent, base)).toBeGreaterThanOrEqual(WCAG_AA);
        }
        for (const backdrop of [colors.surface, colors.bg]) {
          const ratio = contrastRatio(colors.accent, colors.accentSoft, backdrop);
          expect(
            ratio,
            `${name}.accent on accentSoft over ${backdrop} (got ${ratio.toFixed(2)}:1)`,
          ).toBeGreaterThanOrEqual(WCAG_AA);
        }
      });

      it('ensures semantic foregrounds (amber, danger, green) meet AA on solid and composited *Soft surfaces', () => {
        const semanticPairs: ReadonlyArray<{
          label: string;
          fg: string;
          soft: string;
        }> = [
          { label: 'amber', fg: colors.amber, soft: colors.amberSoft },
          { label: 'danger', fg: colors.danger, soft: colors.dangerSoft },
          { label: 'green', fg: colors.green, soft: colors.greenSoft },
        ];

        for (const { label, fg, soft } of semanticPairs) {
          for (const base of [colors.surface, colors.bg, colors.surfaceSecondary]) {
            const ratio = contrastRatio(fg, base);
            expect(
              ratio,
              `${name}.${label} on ${base} (got ${ratio.toFixed(2)}:1)`,
            ).toBeGreaterThanOrEqual(WCAG_AA);
          }
          for (const backdrop of [colors.surface, colors.bg]) {
            const ratio = contrastRatio(fg, soft, backdrop);
            expect(
              ratio,
              `${name}.${label} on ${label}Soft over ${backdrop} (got ${ratio.toFixed(2)}:1)`,
            ).toBeGreaterThanOrEqual(WCAG_AA);
          }
        }
      });

      it('ensures throwTint and grappleTint meet AA via groupTint and categoryTint helpers', () => {
        const groups: TechniqueGroup[] = ['메치기', '굳히기'];
        for (const group of groups) {
          const { fg, bg } = groupTint(colors, group);
          for (const backdrop of [colors.surface, colors.bg]) {
            const ratio = contrastRatio(fg, bg, backdrop);
            expect(
              ratio,
              `${name} groupTint(${group}) over ${backdrop} (got ${ratio.toFixed(2)}:1)`,
            ).toBeGreaterThanOrEqual(WCAG_AA);
          }
          expect(contrastRatio(fg, colors.surface)).toBeGreaterThanOrEqual(WCAG_AA);
          expect(contrastRatio(fg, colors.bg)).toBeGreaterThanOrEqual(WCAG_AA);
        }

        const categories: TechniqueCategory[] = [
          'te-waza',
          'koshi-waza',
          'ashi-waza',
          'ma-sutemi-waza',
          'yoko-sutemi-waza',
          'osaekomi-waza',
          'shime-waza',
          'kansetsu-waza',
        ];
        for (const category of categories) {
          const { fg, bg } = categoryTint(colors, category);
          expect(contrastRatio(fg, bg, colors.surface)).toBeGreaterThanOrEqual(WCAG_AA);
        }
      });
    });
  }

  it('ensures OVERLAY_PILL foreground meets AA on badgeBg and playBg even over light backgrounds', () => {
    expect(
      contrastRatio(OVERLAY_PILL.fg, OVERLAY_PILL.badgeBg, LIGHT_COLORS.surface),
    ).toBeGreaterThanOrEqual(WCAG_AA);
    expect(
      contrastRatio(OVERLAY_PILL.fg, OVERLAY_PILL.playBg, LIGHT_COLORS.surface),
    ).toBeGreaterThanOrEqual(WCAG_AA);
    expect(
      contrastRatio(OVERLAY_PILL.fg, OVERLAY_PILL.badgeBg, DARK_COLORS.mediaBg),
    ).toBeGreaterThanOrEqual(WCAG_AA);
  });

  it('exports SERIF_FONT and cross-platform paired CARD_ELEVATION tokens', () => {
    expect(SERIF_FONT).toBe('Hiragino Mincho ProN');
    expect(CARD_ELEVATION.light.shadowColor).toBe('#000');
    expect(CARD_ELEVATION.light.elevation).toBeGreaterThan(0);
    expect(CARD_ELEVATION.dark.shadowOpacity).toBe(0);
    expect(CARD_ELEVATION.dark.elevation).toBe(0);
    expect(cardElevation(false)).toBe(CARD_ELEVATION.light);
    expect(cardElevation(true)).toBe(CARD_ELEVATION.dark);
  });
});
