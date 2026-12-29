import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  useColorScheme: () => 'light',
}));

import { DARK_COLORS, LIGHT_COLORS, OVERLAY_PILL, type ThemeColors } from '@/theme/colors';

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
/** 글자가 아닌 뜻 있는 표시 (WCAG 1.4.11) */
const NON_TEXT = 3;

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

      it('quiet v7 roles: ink and t2 meet AA on bg and on the fill ground of controls', () => {
        for (const fg of [colors.ink, colors.t2]) {
          for (const bg of [colors.bg, colors.fill]) {
            const ratio = contrastRatio(fg, bg);
            expect(ratio, `${name} ${fg} on ${bg} (got ${ratio.toFixed(2)}:1)`).toBeGreaterThanOrEqual(WCAG_AA);
          }
        }
        // 먹색 버튼(순서대로 보기, 재생) 위 바탕색 글자 · 아이콘
        expect(contrastRatio(colors.bg, colors.ink)).toBeGreaterThanOrEqual(WCAG_AA);
      });

      it('quiet v7 practice blue: done buttons, calendar days and learned counts meet AA, marks meet 3:1', () => {
        // 한 뒤의 오늘 배움 · 오늘 기록, 다녀온 날 원: 청색 위 흰 글자
        expect(contrastRatio(colors.onBlue, colors.blue)).toBeGreaterThanOrEqual(WCAG_AA);
        // 「2번 배움」 · 「N번」 글자
        expect(contrastRatio(colors.blueText, colors.bg)).toBeGreaterThanOrEqual(WCAG_AA);
        // 다녀온 날 원은 바탕 위 뜻 있는 표시 (글자 아님): 3:1
        expect(contrastRatio(colors.blue, colors.bg)).toBeGreaterThanOrEqual(NON_TEXT);
        // 잔디 칸: 바탕과 빈 칸 둘 다에 3:1 (예전 다크 청색은 빈 칸 대비 2.74:1이었다)
        expect(contrastRatio(colors.blueMark, colors.bg)).toBeGreaterThanOrEqual(NON_TEXT);
        expect(contrastRatio(colors.blueMark, colors.dot)).toBeGreaterThanOrEqual(NON_TEXT);
      });

      it('quiet v7 safety red meets AA on bg; the legacy danger pair stays readable', () => {
        expect(contrastRatio(colors.red, colors.bg)).toBeGreaterThanOrEqual(WCAG_AA);
        for (const backdrop of [colors.surface, colors.bg]) {
          expect(contrastRatio(colors.danger, colors.dangerSoft, backdrop)).toBeGreaterThanOrEqual(WCAG_AA);
        }
      });

      it('has no category colours or extra accent hues left in the palette', () => {
        const keys = Object.keys(colors);
        for (const removed of ['throwTint', 'grappleTint', 'throwSoft', 'grappleSoft', 'amber', 'green', 't3']) {
          expect(keys, removed).not.toContain(removed);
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
});
