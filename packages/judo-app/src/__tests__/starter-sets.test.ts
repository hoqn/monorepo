import { describe, expect, it } from 'vitest';
import { STARTER_COMBO_SETS } from '@/data/starter-sets';
import { byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';

/** a → b 연결이 가이드 combinations에 (어느 쪽 가이드에서든) 실려 있는가 */
function hasVerifiedEdge(from: string, to: string): boolean {
  const fromGuide = guideFor(from);
  const toGuide = guideFor(to);
  return (
    (fromGuide?.combinations.some((c) => c.direction === 'to' && c.toTechniqueId === to) ?? false) ||
    (toGuide?.combinations.some((c) => c.direction === 'from' && c.toTechniqueId === from) ?? false)
  );
}

describe('STARTER_COMBO_SETS (지어내지 않는다)', () => {
  it('has 4 sets with unique ids and names', () => {
    expect(STARTER_COMBO_SETS).toHaveLength(4);
    expect(new Set(STARTER_COMBO_SETS.map((s) => s.id)).size).toBe(4);
    expect(new Set(STARTER_COMBO_SETS.map((s) => s.name)).size).toBe(4);
  });

  it.each(STARTER_COMBO_SETS.map((s) => [s.name, s] as const))(
    '%s: non-empty copy, 3+ unique real technique ids, no em-dashes',
    (_name, set) => {
      expect(set.name.trim().length).toBeGreaterThan(0);
      expect(set.subtitle.trim().length).toBeGreaterThan(0);
      expect(set.name.length).toBeLessThanOrEqual(24);
      expect(`${set.name}${set.subtitle}`).not.toMatch(/[—–]/);
      expect(set.techniqueIds.length).toBeGreaterThanOrEqual(3);
      expect(new Set(set.techniqueIds).size).toBe(set.techniqueIds.length);
      for (const id of set.techniqueIds) {
        expect(byId(id), `${id} must exist in techniques.ts`).toBeDefined();
        expect(byId(id)?.isForbidden).not.toBe(true);
      }
    },
  );

  it('backs every set with its declared basis from verified data', () => {
    for (const set of STARTER_COMBO_SETS) {
      const ids = set.techniqueIds;
      if (set.basis === 'core') {
        for (const id of ids) expect(byId(id)?.isCore, `${set.name}: ${id} isCore`).toBe(true);
      } else if (set.basis === 'hub') {
        const [hub, ...rest] = ids;
        for (const id of rest) {
          expect(hasVerifiedEdge(hub as string, id), `${set.name}: ${hub} → ${id}`).toBe(true);
        }
      } else {
        for (let i = 0; i < ids.length - 1; i += 1) {
          const a = ids[i] as string;
          const b = ids[i + 1] as string;
          expect(hasVerifiedEdge(a, b), `${set.name}: ${a} → ${b}`).toBe(true);
        }
      }
    }
  });

  it('keeps subtitles consistent with the data they describe', () => {
    const koshiAshi = STARTER_COMBO_SETS.find((s) => s.id === 'starter-koshi-ashi');
    const cats = koshiAshi?.techniqueIds.map((id) => byId(id)?.category) ?? [];
    expect(cats.filter((c) => c === 'koshi-waza')).toHaveLength(2);
    expect(cats.filter((c) => c === 'ashi-waza')).toHaveLength(2);

    const osae = STARTER_COMBO_SETS.find((s) => s.id === 'starter-osaekomi-chain');
    expect(osae?.techniqueIds.every((id) => byId(id)?.category === 'osaekomi-waza')).toBe(true);
  });
});
