import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store, mockGetItem, mockSetItem } = vi.hoisted(() => {
  const map = new Map<string, string>();
  return {
    store: map,
    mockGetItem: vi.fn(async (key: string) => map.get(key) ?? null),
    mockSetItem: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: mockGetItem,
    setItem: mockSetItem,
  },
}));

import { byId, searchTechniques } from '@/data/techniques';
import { TERMS } from '@/data/terms';
import { guideFor } from '@/data/technique-guides';
import { buildStepCompareRows, namedTechniqueIds, pairDifferencesFor } from '@/lib/step-compare';
import { relatedTechniquesForTerm, searchTerms } from '@/lib/unified-search';
import {
  DEFAULT_PREFS,
  MAX_RECENT_IDS,
  STORAGE_KEY,
  loadPrefs,
  savePrefs,
  type PersistedPrefs,
} from '@/lib/storage';
import type { Technique } from '@/types';

describe('Korean phonetic, choseong, and siot glossary search', () => {
  it.each([
    ['쓰리테', 'tsurite'],
    ['츠리테', 'tsurite'],
    ['히키테', 'hikite'],
    ['우케미', 'ukemi'],
    ['쓰쿠리', 'tsukuri-kake'],
    ['츠쿠리', 'tsukuri-kake'],
    ['시젠타이', 'shizentai'],
    ['란도리', 'randori'],
    ['우치코미', 'uchikomi'],
    ['하지메', 'hajime'],
    ['맛테', 'matte'],
    ['구즈시', 'kuzushi'],
    ['쿠즈시', 'kuzushi'],
  ])('matches phonetic reading "%s" -> %s as top hit', (query, expectedId) => {
    const hits = searchTerms(query);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.id).toBe(expectedId);
  });

  it('supports choseong queries (ㄱㅈㅅ, ㄴㅂ) with prefix ranking', () => {
    const kuzushiHits = searchTerms('ㄱㅈㅅ');
    expect(kuzushiHits.map((t) => t.id)).toContain('kuzushi');
    expect(kuzushiHits[0]?.id).toBe('kuzushi');

    const ukemiHits = searchTerms('ㄴㅂ');
    expect(ukemiHits[0]?.id).toBe('ukemi');
    expect(ukemiHits.map((t) => t.id)).toContain('koho-ukemi');

    // Single choseong character returns empty to avoid noisy results
    expect(searchTerms('ㄱ')).toEqual([]);
  });

  it('supports siot batchim normalization in glossary and technique search', () => {
    expect(searchTerms('마테').map((t) => t.id)).toContain('matte');
    expect(searchTechniques('안뒷축').map((t) => t.id)).toContain('ko-uchi-gari');
  });
});

describe('relatedTechniquesForTerm accuracy and false-positive guards', () => {
  const termOf = (id: string) => {
    const t = TERMS.find((item) => item.id === id);
    expect(t, `term ${id} should exist`).toBeDefined();
    return t!;
  };

  it('never falsely matches Kata-guruma or Kata-gatame for kata (형)', () => {
    const hits = relatedTechniquesForTerm(termOf('kata'), 10);
    const ids = hits.map((t) => t.id);
    expect(ids).not.toContain('kata-guruma');
    expect(ids).not.toContain('kata-gatame');
  });

  it('skips generic Korean body false positives for referee-call and scoring terms', () => {
    expect(relatedTechniquesForTerm(termOf('hajime'), 10)).toEqual([]);
    expect(relatedTechniquesForTerm(termOf('shido'), 10)).toEqual([]);
    expect(relatedTechniquesForTerm(termOf('ippon'), 10)).toEqual([]);
  });

  it('recalls genuine techniques for tsurite, hikite, kuzushi, and osaekomi-waza', () => {
    const tsuriteIds = relatedTechniquesForTerm(termOf('tsurite'), 5).map((t) => t.id);
    expect(tsuriteIds.length).toBeGreaterThan(0);
    expect(tsuriteIds).toContain('seoi-nage');

    const hikiteIds = relatedTechniquesForTerm(termOf('hikite'), 5).map((t) => t.id);
    expect(hikiteIds.length).toBeGreaterThan(0);

    const kuzushiIds = relatedTechniquesForTerm(termOf('kuzushi'), 3).map((t) => t.id);
    expect(kuzushiIds.length).toBe(3);

    const pinHits = relatedTechniquesForTerm(termOf('osaekomi-waza'), 5);
    expect(pinHits.length).toBeGreaterThan(0);
    expect(pinHits.every((t) => t.category === 'osaekomi-waza')).toBe(true);
  });
});

describe('buildStepCompareRows completeness and prefix stripping', () => {
  it('preserves all multi-step 짓기 1/2/3 entries and strips prefixes cleanly for seoi-nage vs ippon-seoi-nage', () => {
    const a = byId('seoi-nage')!;
    const b = byId('ippon-seoi-nage')!;
    const rows = buildStepCompareRows(a, b);

    const labels = rows.map((r) => r.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toEqual(['무너뜨리기 방향', '무너뜨리기', '짓기 1', '짓기 2', '짓기 3', '걸기']);

    const tsukuriRows = rows.filter((r) => r.label.startsWith('짓기'));
    expect(tsukuriRows.length).toBe(3);
    expect(tsukuriRows[0]?.aText).toBeTruthy();
    expect(tsukuriRows[1]?.aText).toBeTruthy();
    expect(tsukuriRows[2]?.aText).toBeTruthy();
    expect(tsukuriRows[0]?.bText).toBeTruthy();
    expect(tsukuriRows[1]?.bText).toBeTruthy();
    expect(tsukuriRows[2]?.bText).toBeNull();

    // No repeated stage prefixes inside compare cells
    for (const row of rows) {
      for (const text of [row.aText, row.bText]) {
        if (!text) continue;
        expect(text).not.toMatch(/^(무너뜨리기|짓기|걸기|마무리)[^:]*:/);
      }
    }
  });

  it('includes 마무리 stage for o-soto-gari vs o-soto-otoshi', () => {
    const rows = buildStepCompareRows(byId('o-soto-gari')!, byId('o-soto-otoshi')!);
    const finishRow = rows.find((r) => r.label === '마무리');
    expect(finishRow).toBeDefined();
    expect(finishRow?.aText).toContain('끌어당기는 손');
    expect(finishRow?.bText).toContain('버팀목');
    expect(finishRow?.aText).not.toMatch(/^마무리:/);
    expect(finishRow?.bText).not.toMatch(/^마무리:/);
  });

  it('never wipes out unlabeled grapple steps when comparing Throw vs Grapple', () => {
    const throwTech = byId('seoi-nage')!;
    const grappleTech = byId('kesa-gatame')!;
    const throwSteps = guideFor(throwTech.id)!.entry.steps;
    const grappleSteps = guideFor(grappleTech.id)!.entry.steps;

    const rows = buildStepCompareRows(throwTech, grappleTech);
    expect(rows.length).toBe(Math.max(throwSteps.length, grappleSteps.length));
    expect(rows.filter((r) => r.aText !== null).length).toBe(throwSteps.length);
    expect(rows.filter((r) => r.bText !== null).length).toBe(grappleSteps.length);
  });

  it('preserves colon-less step text without corruption', () => {
    const syntheticA: Technique = {
      id: 'synthetic-a',
      ko: '테스트A',
      kanji: '試A',
      jp: '테스트A',
      romaji: 'Test-a',
      aliases: [],
      category: 'te-waza',
      steps: ['무너뜨리기 동작으로 중심을 옮겨요', '걸기 동작으로 마무리해요'],
      mistakes: [],
    };
    const syntheticB: Technique = {
      ...syntheticA,
      id: 'synthetic-b',
      ko: '테스트B',
      steps: ['무너뜨리기(구즈시): 앞으로 당겨요'],
    };

    const rows = buildStepCompareRows(syntheticA, syntheticB);
    const kuzushi = rows.find((r) => r.label === '무너뜨리기');
    expect(kuzushi?.aText).toBe('무너뜨리기 동작으로 중심을 옮겨요');
    expect(kuzushi?.bText).toBe('앞으로 당겨요');
  });
});

describe('storage.ts loadPrefs and savePrefs resilience', () => {
  beforeEach(() => {
    store.clear();
    mockGetItem.mockReset();
    mockSetItem.mockReset();
    mockGetItem.mockImplementation(async (key: string) => store.get(key) ?? null);
    mockSetItem.mockImplementation(async (key: string, value: string) => {
      store.set(key, value);
    });
  });

  it('returns DEFAULT_PREFS when storage is empty', async () => {
    expect(await loadPrefs()).toEqual(DEFAULT_PREFS);
  });

  it('round-trips valid PersistedPrefs via savePrefs and loadPrefs', async () => {
    const sample: PersistedPrefs = {
      recentIds: ['seoi-nage', 'o-soto-gari'],
      bookmarkIds: ['uchi-mata'],
      videoPrefs: { muted: false, halfSpeed: true, introSkip: false },
      playlists: [
        {
          id: 'pl-1',
          name: '내 주특기 연결',
          techniqueIds: ['o-uchi-gari', 'seoi-nage'],
          createdAt: 1,
          updatedAt: 2,
        },
      ],
      trainingLogs: {
        '2026-12-28': {
          date: '2026-12-28',
          techniqueIds: ['seoi-nage'],
          fundamentalIds: ['ukemi'],
          note: '스파링 5판',
          updatedAt: 3,
        },
      },
      techniqueNotes: {
        'seoi-nage': { focus: '소매 먼저 당기기', memo: '무릎을 더 굽힌다', updatedAt: 4 },
      },
    };
    await savePrefs(sample);
    expect(mockSetItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(sample));
    expect(await loadPrefs()).toEqual(sample);
  });

  it('ignores the legacy v2 personal field while keeping recents, bookmarks and video prefs', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        recentIds: ['uchi-mata'],
        bookmarkIds: ['seoi-nage'],
        videoPrefs: { muted: false, halfSpeed: false, introSkip: true },
        personal: { 'seoi-nage': { status: 'practicing', note: 'x', updatedAt: 1 } },
      }),
    );
    const loaded = await loadPrefs();
    expect(loaded).toEqual({
      recentIds: ['uchi-mata'],
      bookmarkIds: ['seoi-nage'],
      videoPrefs: { muted: false, halfSpeed: false, introSkip: true },
      playlists: [],
      trainingLogs: {},
      techniqueNotes: {},
    });
    expect(loaded).not.toHaveProperty('personal');
  });

  it('loads legacy JSON without techniqueNotes or day notes cleanly', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        recentIds: [],
        bookmarkIds: [],
        videoPrefs: { muted: true, halfSpeed: false, introSkip: true },
        playlists: [],
        trainingLogs: {
          '2026-12-01': { date: '2026-12-01', techniqueIds: ['seoi-nage'], fundamentalIds: [], updatedAt: 1 },
        },
      }),
    );
    const loaded = await loadPrefs();
    expect(loaded.techniqueNotes).toEqual({});
    expect(loaded.trainingLogs['2026-12-01']).toEqual({
      date: '2026-12-01',
      techniqueIds: ['seoi-nage'],
      fundamentalIds: [],
      updatedAt: 1,
    });
    expect(loaded.trainingLogs['2026-12-01']).not.toHaveProperty('note');
  });

  it('sanitizes invalid techniqueNotes and keeps valid notes and day notes', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        trainingLogs: {
          '2026-12-02': {
            date: '2026-12-02',
            techniqueIds: [],
            fundamentalIds: [],
            note: '  오른쪽\n잡기   집중 ',
            updatedAt: 2,
          },
          '2026-12-03': { techniqueIds: [], fundamentalIds: [], note: '   ', updatedAt: 3 },
        },
        techniqueNotes: {
          'seoi-nage': { focus: ' 소매   먼저 ', memo: '메모', updatedAt: 5 },
          'not-a-technique': { focus: 'x', memo: 'y', updatedAt: 1 },
          'uchi-mata': { focus: '', memo: '   ', updatedAt: 1 },
          'o-soto-gari': 'broken',
          'tai-otoshi': { focus: '체중', memo: 42, updatedAt: -1 },
        },
      }),
    );
    const loaded = await loadPrefs();
    expect(loaded.trainingLogs['2026-12-02']?.note).toBe('오른쪽 잡기 집중');
    expect(loaded.trainingLogs['2026-12-03']).not.toHaveProperty('note');
    expect(loaded.techniqueNotes).toEqual({
      'seoi-nage': { focus: '소매 먼저', memo: '메모', updatedAt: 5 },
      'tai-otoshi': { focus: '체중', memo: '', updatedAt: 0 },
    });
  });

  it('falls back to an empty note map when techniqueNotes is not an object', async () => {
    store.set(STORAGE_KEY, JSON.stringify({ techniqueNotes: ['seoi-nage'] }));
    expect((await loadPrefs()).techniqueNotes).toEqual({});
  });

  it('recovers cleanly with DEFAULT_PREFS on corrupt JSON', async () => {
    store.set(STORAGE_KEY, '{not valid json');
    expect(await loadPrefs()).toEqual(DEFAULT_PREFS);
  });

  it('sanitizes partial JSON, invalid element types, and caps recentIds to MAX_RECENT_IDS', async () => {
    const tooManyRecent = Array.from({ length: MAX_RECENT_IDS + 5 }, (_, i) => `tech-${i}`);
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        recentIds: [123, ...tooManyRecent, null],
        bookmarkIds: ['seoi-nage', 42, { bad: true }],
        videoPrefs: { muted: false, halfSpeed: 'yes' },
      }),
    );

    const loaded = await loadPrefs();
    expect(loaded.recentIds).toEqual(tooManyRecent.slice(0, MAX_RECENT_IDS));
    expect(loaded.recentIds.length).toBe(MAX_RECENT_IDS);
    expect(loaded.bookmarkIds).toEqual(['seoi-nage']);
    expect(loaded.videoPrefs).toEqual({
      muted: false,
      halfSpeed: DEFAULT_PREFS.videoPrefs.halfSpeed,
      introSkip: DEFAULT_PREFS.videoPrefs.introSkip,
    });
  });

  it('swallows AsyncStorage read/write failures gracefully', async () => {
    mockGetItem.mockRejectedValueOnce(new Error('disk read failure'));
    expect(await loadPrefs()).toEqual(DEFAULT_PREFS);

    mockSetItem.mockRejectedValueOnce(new Error('quota exceeded'));
    await expect(savePrefs(DEFAULT_PREFS)).resolves.toBeUndefined();
  });
});

describe('pairDifferencesFor keeps only pair-relevant confusable lines', () => {
  it('drops the 업어떨어뜨리기-only line for 업어치기 vs 한팔업어치기', () => {
    const { differences } = pairDifferencesFor('seoi-nage', 'ippon-seoi-nage');
    const texts = differences.map((d) => d.text);
    expect(texts.some((t) => t.includes('업어떨어뜨리기'))).toBe(false);
    expect(texts.some((t) => t.includes('한팔업어치기는 깃을 놓고'))).toBe(true);
    expect(texts.some((t) => t.includes('두손업어치기'))).toBe(true);
    expect(differences.length).toBe(2);
  });

  it('is symmetric in argument order', () => {
    const ab = pairDifferencesFor('seoi-nage', 'ippon-seoi-nage').differences.map((d) => d.text);
    const ba = pairDifferencesFor('ippon-seoi-nage', 'seoi-nage').differences.map((d) => d.text);
    expect(ba).toEqual(ab);
  });

  it('keeps the 업어치기 vs 업어떨어뜨리기 line and drops 한팔업어치기 lines for that pair', () => {
    const texts = pairDifferencesFor('seoi-nage', 'seoi-otoshi').differences.map((d) => d.text);
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain('업어떨어뜨리기');
  });

  it('falls back to all group lines when filtering would leave none', () => {
    const { differences } = pairDifferencesFor('ippon-seoi-nage', 'seoi-otoshi');
    expect(differences.length).toBe(3);
  });

  it('does not count 업어치기 inside 한팔업어치기 as a separate mention', () => {
    const named = namedTechniqueIds('한팔업어치기만 말해요', ['seoi-nage', 'ippon-seoi-nage', 'seoi-otoshi']);
    expect([...named]).toEqual(['ippon-seoi-nage']);
  });

  it('returns two-technique groups unchanged and nothing for unrelated pairs', () => {
    expect(pairDifferencesFor('o-uchi-gari', 'ko-uchi-gari').differences).toHaveLength(1);
    expect(pairDifferencesFor('seoi-nage', 'o-uchi-gari').differences).toHaveLength(0);
  });
});
