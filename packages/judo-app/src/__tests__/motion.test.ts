import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Easing: { bezier: () => (t: number) => t },
}));

import {
  EXIT_MS,
  FADE_MS,
  FILL_MS,
  MAX_RELEASE_VELOCITY,
  PRESS,
  SETTLE,
  dampingRatio,
  fillCoverScale,
  releaseVelocity,
} from '@/lib/motion';

describe('motion.ts (one place for every motion value)', () => {
  it('settle is the single canonical spring and is critically damped (ζ ≥ 0.98)', () => {
    expect(SETTLE).toEqual({ stiffness: 420, damping: 41, mass: 1 });
    expect(dampingRatio(SETTLE)).toBeGreaterThanOrEqual(0.98);
    expect(dampingRatio(SETTLE)).toBeLessThanOrEqual(1.02);
  });

  it('keeps press, fade, exit and fill timings from the design system', () => {
    expect(PRESS).toEqual({ scale: 0.97, durationMs: 90 });
    expect(FADE_MS).toBe(140);
    expect(EXIT_MS).toBe(160);
    expect(FILL_MS).toBe(280);
  });

  it('converts PanResponder velocity (pt/ms) to Animated.spring velocity (pt/s) and clamps it', () => {
    expect(releaseVelocity(0.5)).toBe(500);
    expect(releaseVelocity(-0.25)).toBe(-250);
    expect(releaseVelocity(4)).toBe(MAX_RELEASE_VELOCITY);
    expect(releaseVelocity(-4)).toBe(-MAX_RELEASE_VELOCITY);
    expect(releaseVelocity(Number.NaN)).toBe(0);
  });

  it('grows the fill disc from the ring size until it covers the farthest pill corner', () => {
    // 132×44 알약, 고리 중심이 왼쪽에서 24pt, 고리 20pt
    const scale = fillCoverScale(132, 44, 24, 20);
    const radius = (scale * 20) / 2;
    expect(radius).toBeGreaterThanOrEqual(Math.hypot(132 - 24, 22) - 0.001);
    expect(fillCoverScale(10, 10, 5, 40)).toBe(1);
  });
});

describe('motion source hygiene', () => {
  it('MiniPlayerBar converts release velocity before handing it to a spring', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const src = fs.readFileSync(path.resolve(__dirname, '../components/MiniPlayerBar.tsx'), 'utf8');
    expect(src).not.toMatch(/velocity:\s*g\.vy\b/);
    expect(src).toContain('releaseVelocity(g.vy)');
  });
});
