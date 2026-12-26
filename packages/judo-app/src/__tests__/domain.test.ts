import { describe, expect, it } from 'vitest';
import { CORE_TECHNIQUES, TECHNIQUES, byId, searchTechniques } from '@/data/techniques';
import { CATEGORIES } from '@/data/categories';
import { GUIDE_FILE, guideFor } from '@/data/technique-guides';
import { DEFENSE_FILE } from '@/data/defense-guides';
import { CONFUSABLES, orderedFor } from '@/data/confusables';
import { TERMS } from '@/data/terms';
import { FUNDAMENTALS } from '@/data/fundamentals';
import {
  VIDEO_SCENES,
  formatVideoTime,
  introSkipFor,
  markDisplayLabel,
  marksFor,
  repeatRangeFor,
  shortcutsFor,
  stepMarkProblems,
} from '@/data/video-scenes';
import { similarTechniques } from '@/lib/similar-names';
import { hideHanjaInParens, splitGlossedSegments } from '@/lib/glance';
import { buildStepCompareRows, sharedDifferencesFor } from '@/lib/step-compare';

describe('domain data integrity', () => {
  it('loads 49 techniques and matches category counts', () => {
    expect(TECHNIQUES.length).toBe(49);
    const totalByCat = CATEGORIES.reduce((sum, c) => sum + c.count, 0);
    expect(totalByCat).toBe(TECHNIQUES.length);
    expect(CORE_TECHNIQUES.length).toBeGreaterThanOrEqual(8);
  });

  it('loads verified guides, defense guides, confusables, terms, fundamentals', () => {
    expect(GUIDE_FILE.guides.length).toBe(36);
    expect(DEFENSE_FILE.guides.length).toBeGreaterThan(0);
    expect(CONFUSABLES.length).toBe(4);
    expect(TERMS.length).toBeGreaterThanOrEqual(40);
    expect(FUNDAMENTALS.length).toBe(3);

    for (const group of CONFUSABLES) {
      for (const id of group.ids) {
        expect(byId(id), `confusable id ${id} should exist`).toBeDefined();
      }
      expect(orderedFor(group, group.ids[1] ?? group.ids[0])[0]).toBe(group.ids[1] ?? group.ids[0]);
    }
  });

  it('validates all VIDEO_SCENES entries against stepMarkProblems', () => {
    for (const [videoId, marks] of Object.entries(VIDEO_SCENES)) {
      const tech = TECHNIQUES.find((t) => t.videoId === videoId);
      expect(tech, `videoId ${videoId} should belong to a technique`).toBeDefined();
      const guide = tech ? guideFor(tech.id) : undefined;
      const problems = stepMarkProblems(marks, {
        category: tech!.category,
        guideSteps: guide?.entry.steps ?? [],
      });
      expect(problems, `${tech!.ko} (${videoId}) marks invalid: ${problems.join(', ')}`).toEqual([]);
    }
  });
});

describe('search and similar names', () => {
  it('matches korean name, alias, romaji, and dropSiotBatchim', () => {
    expect(searchTechniques('업어치기')[0]?.id).toBe('seoi-nage');
    expect(searchTechniques('허벅다리후리기').map((t) => t.id)).toContain('uchi-mata');
    expect(searchTechniques('osoto').map((t) => t.id)).toContain('o-soto-gari');
    expect(searchTechniques('안뒷축').map((t) => t.id)).toContain('ko-uchi-gari');
  });

  it('suggests similar names for typos and choseong', () => {
    expect(similarTechniques('업어치끼', TECHNIQUES).map((t) => t.id)).toContain('seoi-nage');
    expect(similarTechniques('ㅇㄷㄹ', TECHNIQUES).map((t) => t.id)).toContain('o-uchi-gari');
  });
});

describe('video scene helpers', () => {
  it('computes intro skip, shortcuts order, display labels, and repeat range', () => {
    expect(introSkipFor('VoktcQAxEPg')).toBe(21.5);
    expect(introSkipFor('zIq0xI0ogxk')).toBe(4.5);

    const kouchi = marksFor('3Jb3tZvr9Ng');
    const sc = shortcutsFor(kouchi);
    expect(sc.map((m) => m.label)).toEqual(['짓기', '걸기', '발 가까이']);
    expect(markDisplayLabel('발 가까이')).toBe('발 크게');

    const range = repeatRangeFor(kouchi.steps);
    expect(range).toEqual({ start: 27.5, end: 29.5 });
    expect(formatVideoTime(27.5)).toBe('0:27.5');
  });
});

describe('glossing and comparison helpers', () => {
  it('hides hanja inside parens while keeping korean/romaji', () => {
    expect(hideHanjaInParens('오른쪽 뒤 모서리(右後ろ隅)')).toBe('오른쪽 뒤 모서리');
    expect(hideHanjaInParens('되치기(大外返, 오소토가에시)')).toBe('되치기(오소토가에시)');
  });

  it('splits glossed term segments cleanly', () => {
    const segs = splitGlossedSegments('오른손으로 쓰리테를 잡고 무너뜨려요.');
    const hit = segs.find((s) => typeof s !== 'string');
    expect(hit).toBeDefined();
  });

  it('builds side-by-side step rows and shared differences', () => {
    const a = byId('seoi-nage')!;
    const b = byId('ippon-seoi-nage')!;
    const rows = buildStepCompareRows(a, b);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const shared = sharedDifferencesFor(['seoi-nage', 'ippon-seoi-nage']);
    expect(shared.differences.length).toBeGreaterThan(0);
    expect(shared.differences[0]?.text).toContain('한팔업어치기');
  });
});

describe('extra coverage for navigation and edge cases', () => {
  it('links defense guides to existing techniques', () => {
    for (const d of DEFENSE_FILE.guides) {
      expect(byId(d.techniqueId), `defense guide ${d.techniqueId} missing`).toBeDefined();
    }
  });

  it('splits throw and grapple categories cleanly', async () => {
    const { THROW_CATEGORIES, GRAPPLE_CATEGORIES, categoryMetaOf } = await import('@/data/categories');
    expect(THROW_CATEGORIES.length).toBe(5);
    expect(GRAPPLE_CATEGORIES.length).toBe(3);
    expect(categoryMetaOf('te-waza')?.label).toBe('손기술');
    expect(categoryMetaOf('unknown-slug')).toBeUndefined();
  });

  it('matches step marks from step text prefixes', async () => {
    const { stepMarkForText } = await import('@/data/video-scenes');
    const seoi = marksFor('zIq0xI0ogxk');
    expect(stepMarkForText(seoi.steps, '짓기: 몸을 낮춰 등을 붙여요')?.at).toBe(34);
    expect(stepMarkForText(seoi.steps, '무너뜨리기: 당겨요')).toBeUndefined();
  });
});

describe('unified search', () => {
  it('searches techniques, terms, fundamentals, segments, and choseong together', async () => {
    const { searchAll } = await import('@/lib/unified-search');

    expect(searchAll('업어치기').techniques[0]?.id).toBe('seoi-nage');
    expect(searchAll('구즈시').terms.map((t) => t.id).length).toBeGreaterThan(0);

    const ukemi = searchAll('후방낙법');
    expect(ukemi.fundamentals[0]?.fundamental.id).toBe('ukemi');
    expect(ukemi.fundamentals[0]?.matchedSegment).toBe('후방낙법');

    const choseong = searchAll('ㅇㄷㄹ');
    expect(choseong.techniques).toEqual([]);
    expect(choseong.similar.map((t) => t.id)).toContain('o-uchi-gari');

    expect(searchAll('   ')).toEqual({ techniques: [], similar: [], terms: [], fundamentals: [] });
  });
});

describe('firstPlayStart helper', () => {
  it('starts ahead of introSkip so YouTube chrome clears before the demo', async () => {
    const { firstPlayStart, introSkipFor } = await import('@/data/video-scenes');
    expect(firstPlayStart(introSkipFor('zIq0xI0ogxk'), true)).toBe(0);
    expect(firstPlayStart(introSkipFor('3Jb3tZvr9Ng'), true)).toBe(1);
    expect(firstPlayStart(introSkipFor('VoktcQAxEPg'), true)).toBe(17);
    expect(firstPlayStart(introSkipFor('VoktcQAxEPg'), false)).toBe(0);
  });
});

describe('UX flow helpers', () => {
  it('finds related techniques for a glossary term up to the limit', async () => {
    const { relatedTechniquesForTerm } = await import('@/lib/unified-search');
    const kuzushi = TERMS.find((t) => t.id === 'kuzushi') ?? TERMS.find((t) => t.term.includes('무너뜨리기'));
    expect(kuzushi).toBeDefined();
    const hits = relatedTechniquesForTerm(kuzushi!, 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThanOrEqual(3);
  });

  it('scopes searchTerms to filtered term categories', async () => {
    const { searchTerms } = await import('@/lib/unified-search');
    const ukemiTerms = TERMS.filter((t) => t.category === 'ukemi');
    const hits = searchTerms('낙법', ukemiTerms);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((t) => t.category === 'ukemi')).toBe(true);
  });

  it('supports pairwise step comparisons across 3-item confusable groups', () => {
    const trio = CONFUSABLES.find((g) => g.ids.length >= 3);
    expect(trio).toBeDefined();
    const [a, b, c] = trio!.ids.map((id) => byId(id)!);
    expect(buildStepCompareRows(a, c).length).toBeGreaterThan(0);
    expect(buildStepCompareRows(b, c).length).toBeGreaterThan(0);
  });
});
