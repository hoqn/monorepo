import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
  },
}));

import { TECHNIQUES, byId } from '@/data/techniques';
import { CATEGORIES, CATEGORY_ORDER } from '@/data/categories';
import { TERMS } from '@/data/terms';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { GUIDE_FILE, guideFor, guideSourceIds, sourceById } from '@/data/technique-guides';
import { DEFENSE_FILE, defenseSources } from '@/data/defense-guides';
import { CONFUSABLES } from '@/data/confusables';
import { INTRO_END_BY_VIDEO, VIDEO_SCENES, stepMarkProblems } from '@/data/video-scenes';
import { STORAGE_KEY } from '@/lib/storage';

function assertUnique(ids: readonly string[], label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    expect(seen.has(id), `duplicate ${label} id: ${id}`).toBe(false);
    seen.add(id);
  }
}

describe('full domain dataset cross-reference integrity', () => {
  it('maintains expected asset counts and unique IDs across all datasets', () => {
    expect(TECHNIQUES.length).toBe(49);
    expect(TERMS.length).toBe(47);
    expect(GUIDE_FILE.guides.length).toBe(49);
    expect(DEFENSE_FILE.guides.length).toBe(4);
    expect(CONFUSABLES.length).toBe(4);
    expect(FUNDAMENTALS.length).toBe(3);

    assertUnique(TECHNIQUES.map((t) => t.id), 'technique');
    assertUnique(TERMS.map((t) => t.id), 'term');
    assertUnique(GUIDE_FILE.guides.map((g) => g.techniqueId), 'guide');
    assertUnique(GUIDE_FILE.sources.map((s) => s.id), 'guide source');
    assertUnique(DEFENSE_FILE.guides.map((g) => g.techniqueId), 'defense guide');
    assertUnique(DEFENSE_FILE.sources.map((s) => s.id), 'defense source');
    assertUnique(FUNDAMENTALS.map((f) => f.id), 'fundamental');

    const categorySlugs = new Set(CATEGORY_ORDER);
    for (const tech of TECHNIQUES) {
      expect(categorySlugs.has(tech.category), `${tech.id} invalid category ${tech.category}`).toBe(
        true,
      );
    }
    expect(CATEGORIES.reduce((sum, c) => sum + c.count, 0)).toBe(TECHNIQUES.length);
  });

  it('validates all technique guide references, sourceIds, https URLs, combinations, and counters', () => {
    for (const source of GUIDE_FILE.sources) {
      if (source.kind !== 'instructor') {
        expect(source.url, `guide source ${source.id} URL`).toMatch(/^https:\/\//);
      }
    }

    for (const guide of GUIDE_FILE.guides) {
      expect(byId(guide.techniqueId), `guide ${guide.techniqueId} missing in TECHNIQUES`).toBeDefined();

      const srcIds = guideSourceIds(guide);
      for (const sid of srcIds) {
        expect(sourceById(sid), `guide ${guide.techniqueId} missing source ${sid}`).toBeDefined();
      }

      for (const combo of guide.combinations) {
        expect(
          byId(combo.toTechniqueId),
          `guide ${guide.techniqueId} combination target ${combo.toTechniqueId} missing`,
        ).toBeDefined();
      }

      for (const counter of guide.counters) {
        if (counter.byTechniqueId !== null) {
          expect(
            byId(counter.byTechniqueId),
            `guide ${guide.techniqueId} counter target ${counter.byTechniqueId} missing`,
          ).toBeDefined();
        }
      }
    }
  });

  it('gives every technique a guide, and every guide text item at least one source', () => {
    for (const tech of TECHNIQUES) {
      expect(guideFor(tech.id), `technique ${tech.id} has no guide`).toBeDefined();
    }
    for (const guide of GUIDE_FILE.guides) {
      const items = [
        guide.safety,
        guide.entry,
        ...(guide.cue ? [guide.cue] : []),
        ...guide.triggers,
        ...guide.situations,
        ...guide.combinations,
        ...guide.counters,
        ...guide.mistakes,
        ...guide.soloDrills,
      ];
      for (const item of items) {
        expect(item.sourceIds.length, `guide ${guide.techniqueId} has an unsourced item`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps glance a word-subsequence of the summary first sentence', () => {
    for (const guide of GUIDE_FILE.guides) {
      const first = guide.summary.split('. ')[0].replace(/\.$/, '').split(/\s+/);
      const words = guide.glance.split(/\s+/);
      let i = 0;
      words.forEach((word, j) => {
        const isLast = j === words.length - 1;
        // 끝 어절만 어미를 바꿀 수 있다(.md 0장). 그 밖의 어절은 원문 그대로여야 한다.
        while (i < first.length && !(first[i] === word || (isLast && first[i][0] === word[0]))) i++;
        expect(i < first.length, `guide ${guide.techniqueId} glance word 「${word}」`).toBe(true);
        i++;
      });
    }
  });

  it('keeps strangles, joint locks and forbidden techniques safe', () => {
    for (const guide of GUIDE_FILE.guides) {
      const tech = byId(guide.techniqueId)!;
      if (tech.category === 'shime-waza' || tech.category === 'kansetsu-waza') {
        expect(guide.safety.level, `${guide.techniqueId} safety level`).toBe('high');
        expect(guide.safety.forUke.length, `${guide.techniqueId} forUke`).toBeGreaterThan(0);
        expect(guide.safety.forTori.length, `${guide.techniqueId} forTori`).toBeGreaterThan(0);
        for (const drill of guide.soloDrills) {
          expect(drill.where, `${guide.techniqueId} home drill`).not.toBe('집');
        }
      }
      if (tech.isForbidden) {
        // 금지 기술은 따라 할 단계를 싣지 않고, 화면 맨 위 안전 카드(받는 쪽 줄)에 금지를 먼저 보인다.
        expect(guide.entry.steps, `${guide.techniqueId} steps`).toEqual([]);
        expect(guide.soloDrills, `${guide.techniqueId} drills`).toEqual([]);
        expect(guide.combinations, `${guide.techniqueId} combinations`).toEqual([]);
        expect(guide.safety.forUke[0], `${guide.techniqueId} first safety line`).toContain('금지');
        expect(guide.glance, `${guide.techniqueId} glance`).toContain('금지');
      }
    }
    for (const guide of GUIDE_FILE.guides) {
      for (const combo of guide.combinations) {
        expect(byId(combo.toTechniqueId)?.isForbidden, `edge to forbidden ${combo.toTechniqueId}`).not.toBe(true);
      }
    }
  });

  it('keeps combination edges paired and visible text free of dashes', () => {
    const edges = new Set<string>();
    for (const guide of GUIDE_FILE.guides) {
      for (const c of guide.combinations) {
        edges.add(c.direction === 'to' ? `${guide.techniqueId}>${c.toTechniqueId}` : `${c.toTechniqueId}>${guide.techniqueId}`);
      }
    }
    for (const edge of edges) {
      const [from, to] = edge.split('>');
      const fromGuide = guideFor(from)!;
      const toGuide = guideFor(to)!;
      expect(
        fromGuide.combinations.some((c) => c.toTechniqueId === to && c.direction === 'to'),
        `${edge} missing on ${from}`,
      ).toBe(true);
      expect(
        toGuide.combinations.some((c) => c.toTechniqueId === from && c.direction === 'from'),
        `${edge} missing on ${to}`,
      ).toBe(true);
    }

    for (const guide of GUIDE_FILE.guides) {
      const visible = [
        guide.summary,
        guide.glance,
        ...guide.safety.forUke,
        ...guide.safety.forTori,
        guide.entry.kuzushi ?? '',
        ...guide.entry.steps,
        ...guide.entry.keyPoints,
        guide.cue?.phrase ?? '',
        guide.cue?.detail ?? '',
        ...guide.triggers.flatMap((x) => [x.phrase, x.detail]),
        ...guide.situations.flatMap((x) => [x.when, x.why]),
        ...guide.combinations.flatMap((x) => [x.name, x.how]),
        ...guide.counters.flatMap((x) => [x.name, x.howToAvoid]),
        ...guide.mistakes.flatMap((x) => [x.mistake, x.fix]),
        ...guide.soloDrills.flatMap((x) => [x.name, x.how, x.safety]),
        ...guide.askInstructor,
      ];
      for (const text of visible) {
        expect(text, `${guide.techniqueId} dash`).not.toMatch(/[–—]/);
      }
    }
  });

  it('validates all defense guide references, sourceIds, and https URLs', () => {
    for (const source of DEFENSE_FILE.sources) {
      expect(source.url, `defense source ${source.id} URL`).toMatch(/^https:\/\//);
    }
    for (const reusedId of DEFENSE_FILE.reusedSourceIds) {
      expect(sourceById(reusedId), `reused source ${reusedId} missing`).toBeDefined();
    }
    for (const principle of DEFENSE_FILE.common) {
      for (const sid of principle.sourceIds) {
        expect(
          defenseSources([sid]).length,
          `defense principle ${principle.id} missing source ${sid}`,
        ).toBe(1);
      }
    }

    for (const guide of DEFENSE_FILE.guides) {
      expect(
        byId(guide.techniqueId),
        `defense guide ${guide.techniqueId} missing in TECHNIQUES`,
      ).toBeDefined();

      const allSourceIds = [
        ...guide.signals.flatMap((s) => s.sourceIds),
        ...guide.defenses.flatMap((d) => d.sourceIds),
        ...guide.followUpsAgainstMe.flatMap((f) => f.sourceIds),
        ...guide.counters.flatMap((c) => c.sourceIds),
        ...guide.safety.sourceIds,
        ...guide.defenseTriggers.flatMap((t) => t.sourceIds),
        ...(guide.defenseCue?.sourceIds ?? []),
      ];
      for (const sid of allSourceIds) {
        expect(
          defenseSources([sid]).length,
          `defense guide ${guide.techniqueId} missing source ${sid}`,
        ).toBe(1);
      }

      for (const followUp of guide.followUpsAgainstMe) {
        if (followUp.byTechniqueId !== null) {
          expect(
            byId(followUp.byTechniqueId),
            `defense followUp ${followUp.byTechniqueId} missing`,
          ).toBeDefined();
        }
      }

      for (const counter of guide.counters) {
        if (counter.byTechniqueId !== null) {
          expect(
            byId(counter.byTechniqueId),
            `defense counter ${counter.byTechniqueId} missing`,
          ).toBeDefined();
        }
        if (counter.linkedGuide !== null) {
          expect(
            guideFor(counter.linkedGuide.techniqueId),
            `defense linkedGuide ${counter.linkedGuide.techniqueId} missing`,
          ).toBeDefined();
        }
      }
    }
  });

  it('validates all confusables IDs, sourceIds, and verbatim guide text matches', () => {
    for (const group of CONFUSABLES) {
      expect(group.ids.length).toBeGreaterThanOrEqual(2);
      for (const id of group.ids) {
        expect(byId(id), `confusable technique ${id} missing`).toBeDefined();
      }

      for (const diff of group.differences) {
        const guide = guideFor(diff.techniqueId);
        expect(guide, `confusable diff guide ${diff.techniqueId} missing`).toBeDefined();
        expect(group.ids).toContain(diff.techniqueId);

        for (const sid of diff.sourceIds) {
          expect(sourceById(sid), `confusable diff source ${sid} missing`).toBeDefined();
        }

        if (diff.field === 'summary') {
          expect(guide!.summary).toContain(diff.text);
        } else if (diff.field === 'entry.keyPoints') {
          expect(guide!.entry.keyPoints).toContain(diff.text);
        } else if (diff.field === 'entry.steps') {
          expect(guide!.entry.steps).toContain(diff.text);
        } else if (diff.field === 'entry.kuzushi') {
          expect(guide!.entry.kuzushi).toBe(diff.text);
        }
      }
    }
  });

  it('has zero orphan video IDs in INTRO_END_BY_VIDEO and VIDEO_SCENES', () => {
    const knownVideoIds = new Set<string>([
      ...TECHNIQUES.map((t) => t.videoId).filter((v): v is string => Boolean(v)),
      ...TECHNIQUES.map((t) => t.escapeVideoId).filter((v): v is string => Boolean(v)),
      ...FUNDAMENTALS.map((f) => f.videoId),
    ]);

    for (const [videoId, seconds] of Object.entries(INTRO_END_BY_VIDEO)) {
      expect(knownVideoIds.has(videoId), `orphan INTRO_END_BY_VIDEO key: ${videoId}`).toBe(true);
      expect(seconds).toBeGreaterThan(0);
    }

    const techByVideoId = new Map(
      TECHNIQUES.filter((t) => t.videoId).map((t) => [t.videoId as string, t]),
    );
    for (const [videoId, marks] of Object.entries(VIDEO_SCENES)) {
      const tech = techByVideoId.get(videoId);
      expect(tech, `orphan VIDEO_SCENES key: ${videoId}`).toBeDefined();
      const guide = guideFor(tech!.id);
      const problems = stepMarkProblems(marks, {
        category: tech!.category,
        guideSteps: guide?.entry.steps ?? [],
      });
      expect(problems, `${tech!.id} (${videoId}) problems`).toEqual([]);
    }
  });

  it('preserves the frozen AsyncStorage key invariant', () => {
    expect(STORAGE_KEY).toBe('judo-app:prefs:v1');
  });
});
