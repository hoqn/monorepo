import { describe, expect, it } from 'vitest';
import { CONFUSABLES, confusableOf, orderedFor } from '../confusables';
import { guideFor, sourceById } from '../technique-guides';
import { byId } from '../techniques';
import type { TechniqueGuide } from '../guide-types';

/** 가이드 JSON 어디에든 인용된 출처 ID */
function citedIds(guide: TechniqueGuide): Set<string> {
  const ids = new Set<string>();
  const walk = (v: unknown, key?: string): void => {
    if (Array.isArray(v)) {
      v.forEach((x) => (key === 'sourceIds' && typeof x === 'string' ? ids.add(x) : walk(x)));
    } else if (v !== null && typeof v === 'object') {
      Object.entries(v).forEach(([k, x]) => walk(x, k));
    }
  };
  walk(guide);
  return ids;
}

function fieldText(guide: TechniqueGuide, field: string): string[] {
  switch (field) {
    case 'summary':
      return [guide.summary];
    case 'entry.keyPoints':
      return guide.entry.keyPoints;
    case 'entry.steps':
      return guide.entry.steps;
    case 'entry.kuzushi':
      return guide.entry.kuzushi === null ? [] : [guide.entry.kuzushi];
    default:
      return [];
  }
}

describe('헷갈리는 기술 묶음(스펙 7-4)', () => {
  it('묶음의 기술은 모두 통합 DB에 있고, 한 기술은 한 묶음에만 든다', () => {
    const seen = new Set<string>();
    CONFUSABLES.forEach((g) => {
      expect(g.ids.length).toBeGreaterThanOrEqual(2);
      g.ids.forEach((id) => {
        expect(byId(id), id).toBeDefined();
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
      });
    });
  });

  it('차이 문장은 그 가이드 그 칸의 원문에 그대로 있다(지어내지 않는다)', () => {
    CONFUSABLES.flatMap((g) => g.differences.map((d) => ({ g, d }))).forEach(({ g, d }) => {
      expect(g.ids).toContain(d.techniqueId);
      const guide = guideFor(d.techniqueId);
      expect(guide, d.techniqueId).toBeDefined();
      if (guide === undefined) return;
      expect(fieldText(guide, d.field).some((t) => t.includes(d.text)), d.text).toBe(true);
    });
  });

  it('첫 줄은 두 기술의 핵심 차이다: 묶음의 두 기술 이름이 모두 나온다(S씨 10차 써 보기 3)', () => {
    CONFUSABLES.forEach((g) => {
      const first = g.differences[0];
      if (first === undefined) return;
      const named = g.ids.filter((id) => first.text.includes(byId(id)?.ko ?? id));
      expect(named.length, first.text).toBeGreaterThanOrEqual(2);
    });
  });

  it('차이 문장의 출처는 있고, 그 가이드가 인용한 출처다', () => {
    CONFUSABLES.flatMap((g) => g.differences).forEach((d) => {
      expect(d.sourceIds.length).toBeGreaterThan(0);
      const guide = guideFor(d.techniqueId);
      if (guide === undefined) return;
      const cited = citedIds(guide);
      d.sourceIds.forEach((id) => {
        expect(sourceById(id), id).toBeDefined();
        expect(cited.has(id), id).toBe(true);
      });
    });
  });

  it('물어볼 질문은 해요체 물음표로 끝나고 기술 ID가 없다', () => {
    CONFUSABLES.forEach((g) => {
      expect(g.ask).toMatch(/요\?$/);
      expect(g.ask).not.toMatch(/[a-z]+-[a-z]+/);
    });
  });

  it('연 기술이 먼저, 묶음 밖 기술은 묶음이 없다', () => {
    const g = confusableOf('ko-uchi-gari');
    expect(g).toBeDefined();
    if (g !== undefined) expect(orderedFor(g, 'ko-uchi-gari')).toEqual(['ko-uchi-gari', 'o-uchi-gari']);
    expect(confusableOf('uchi-mata')).toBeUndefined();
  });
});
