import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFENSE_FILE, defenseFor } from '../data/defense-guides';
import { GUIDE_FILE, guideFor } from '../data/technique-guides';
import { byId } from '../data/techniques';
import {
  COUNTER_SOURCE_PDF_PAGE,
  SOURCE_PDF_PAGE,
  TECHNIQUE_SOURCE_PDF_PAGE,
  counterKey,
  counterSourcePage,
  formatInlineSourceLabel,
  normalizeSourceUrl,
  resolveSources,
  sourceUsagesForTechnique,
  type PdfPageRef,
  type ResolvedSource,
} from '../lib/source-links';

const ALL_SOURCES = [...GUIDE_FILE.sources, ...DEFENSE_FILE.sources];
const urlOf = (id: string): string | undefined => {
  const s = ALL_SOURCES.find((x) => x.id === id);
  return s && s.kind !== 'instructor' ? s.url : undefined;
};

function expectValidRef(ref: PdfPageRef, where: string) {
  expect(Number.isInteger(ref.pdfPage), where).toBe(true);
  expect(ref.pdfPage, where).toBeGreaterThanOrEqual(1);
  expect(ref.label.trim().length, where).toBeGreaterThan(0);
}

describe('PDF page tables', () => {
  it('maps source-level pages only for PDF sources that exist', () => {
    expect(Object.keys(SOURCE_PDF_PAGE).length).toBeGreaterThan(0);
    for (const [id, ref] of Object.entries(SOURCE_PDF_PAGE)) {
      const url = urlOf(id);
      expect(url, id).toBeDefined();
      expect(url!.toLowerCase(), id).toContain('.pdf');
      expectValidRef(ref, id);
    }
  });

  it('maps (technique, source) pages only for real techniques and PDF sources', () => {
    expect(Object.keys(TECHNIQUE_SOURCE_PDF_PAGE).length).toBeGreaterThan(0);
    for (const [techniqueId, bySource] of Object.entries(TECHNIQUE_SOURCE_PDF_PAGE)) {
      expect(byId(techniqueId), techniqueId).toBeDefined();
      for (const [sourceId, ref] of Object.entries(bySource)) {
        const where = `${techniqueId} / ${sourceId}`;
        const url = urlOf(sourceId);
        expect(url, where).toBeDefined();
        expect(url!.toLowerCase(), where).toContain('.pdf');
        expectValidRef(ref, where);
      }
    }
  });

  it('only maps a technique page for a source that technique actually cites', () => {
    for (const [techniqueId, bySource] of Object.entries(TECHNIQUE_SOURCE_PDF_PAGE)) {
      const guide = guideFor(techniqueId);
      const defense = defenseFor(techniqueId);
      const cited = new Set(sourceUsagesForTechnique(guide, defense).keys());
      // 동작 · 안전 외 구역(상황 · 혼자 연습 등)도 셈한다
      for (const x of [...(guide?.triggers ?? []), ...(guide?.situations ?? []), ...(guide?.soloDrills ?? [])]) {
        x.sourceIds.forEach((id) => cited.add(id));
      }
      for (const sourceId of Object.keys(bySource)) {
        expect(cited.has(sourceId), `${techniqueId} does not cite ${sourceId}`).toBe(true);
      }
    }
  });
});

describe('counter-level PDF pages', () => {
  const allCounters = GUIDE_FILE.guides.flatMap((g) =>
    g.counters.map((c) => ({ techniqueId: g.techniqueId, counter: c })),
  );

  it('maps only valid integer pages >= 1 with labels, for PDF sources and real counters', () => {
    expect(Object.keys(COUNTER_SOURCE_PDF_PAGE).length).toBeGreaterThan(0);
    const keys = new Set(allCounters.map(({ counter }) => counterKey(counter.name)));
    for (const [name, bySource] of Object.entries(COUNTER_SOURCE_PDF_PAGE)) {
      expect(keys.has(name), `${name} is not a guide counter`).toBe(true);
      for (const [sourceId, ref] of Object.entries(bySource)) {
        const where = `${name} / ${sourceId}`;
        expect(urlOf(sourceId)?.toLowerCase(), where).toContain('.pdf');
        expectValidRef(ref, where);
        expect(ref.label, where).toBe(`${ref.pdfPage}쪽`);
      }
    }
  });

  it('has a verified page for every counter that cites kodokan-definitions, and only for cited sources', () => {
    const citing = allCounters.filter(({ counter }) => counter.sourceIds.includes('kodokan-definitions'));
    expect(citing.length).toBe(8);
    for (const { techniqueId, counter } of citing) {
      expect(counterSourcePage(counter.name, 'kodokan-definitions'), `${techniqueId} / ${counter.name}`).toBeDefined();
    }
    for (const [name, bySource] of Object.entries(COUNTER_SOURCE_PDF_PAGE)) {
      for (const sourceId of Object.keys(bySource)) {
        const cites = allCounters.some(
          ({ counter }) => counterKey(counter.name) === name && counter.sourceIds.includes(sourceId),
        );
        expect(cites, `${name} does not cite ${sourceId}`).toBe(true);
      }
    }
  });

  it('extracts the Korean head word as the key', () => {
    expect(counterKey('밭다리되치기 (大外返, 오소토가에시)')).toBe('밭다리되치기');
    expect(counterKey('허벅다리걸기 피해 던지기 (内股すかし, 우치마타스카시)')).toBe('허벅다리걸기 피해 던지기');
    expect(counterKey('  이름만  ')).toBe('이름만');
  });

  it('resolves the counter page instead of the parent technique page', () => {
    const name = guideFor('o-soto-gari')!.counters.find((c) => c.name.startsWith('밭다리되치기'))!.name;
    const parent = resolveSources(['kodokan-definitions'], { techniqueId: 'o-soto-gari' })[0];
    expect(parent.pdfPage).toBe(3);
    const counter = resolveSources(['kodokan-definitions'], { techniqueId: 'o-soto-gari', counterName: name })[0];
    expect(counter.pdfPage).toBe(4);
    expect(counter.pageLabel).toBe('4쪽');
    expect(counter.url.endsWith('#page=4')).toBe(true);
    expect(formatInlineSourceLabel([counter])).toBe('출처 · 강도관 · 4쪽');
  });

  it('matches the pages read from the Kodokan PDF', () => {
    const expected: Array<[string, string, number]> = [
      ['o-soto-gari', '밭다리되치기', 4],
      ['o-uchi-gari', '안다리되치기', 4],
      ['de-ashi-harai', '제비되치기', 3],
      ['ko-uchi-gari', '안뒤축되치기', 2],
      ['harai-goshi', '허리후리기되치기', 4],
      ['uchi-mata', '허벅다리되치기', 4],
      ['uchi-mata', '허벅다리걸기 피해 던지기', 2],
      ['hane-goshi', '허리튀기되치기', 4],
    ];
    for (const [tid, head, page] of expected) {
      const c = guideFor(tid)!.counters.find((x) => counterKey(x.name) === head);
      expect(c, `${tid} / ${head}`).toBeDefined();
      const r = resolveSources(c!.sourceIds, { techniqueId: tid, counterName: c!.name }).find(
        (x) => x.id === 'kodokan-definitions',
      );
      expect(r?.pdfPage, `${tid} / ${head}`).toBe(page);
    }
  });

  it('falls back to the technique page when the counter has no entry for that source', () => {
    const r = resolveSources(['kodokan-definitions'], { techniqueId: 'o-soto-gari', counterName: '없는 되치기' })[0];
    expect(r.pdfPage).toBe(3);
  });
});

describe('normalizeSourceUrl', () => {
  it('percent-encodes Japanese, Korean and fullwidth brackets', () => {
    const ajjf = normalizeSourceUrl(urlOf('ajjf-safety-6')!);
    expect(ajjf).toBe(
      'https://www.judo.or.jp/cms/wp-content/uploads/2020/11/%E6%9F%94%E9%81%93%E3%81%AE%E6%9C%AA%E6%9D%A5%E3%81%AE%E3%81%9F%E3%82%81%E3%81%AB_web%E7%94%A8%E3%80%90%E6%9C%80%E7%B5%82%E7%89%88%E3%80%912023.1.10.pdf',
    );
    expect(ajjf).not.toMatch(/[【】]/);
    expect(normalizeSourceUrl('https://x.jp/a（b）.pdf')).toBe('https://x.jp/a%EF%BC%88b%EF%BC%89.pdf');
    expect(normalizeSourceUrl(urlOf('mju-judo1-syllabus')!)).toBe(
      'https://www.mju.ac.kr/CrossEditor/binary/files/000012/%EC%9C%A0%EB%8F%84%E2%85%A0.pdf',
    );
    for (const s of ALL_SOURCES) {
      if (s.kind === 'instructor') continue;
      // eslint-disable-next-line no-control-regex
      expect(normalizeSourceUrl(s.url), s.id).toMatch(/^[\x21-\x7e]+$/);
    }
  });

  it('keeps already-encoded %XX sequences (no %25 double encoding)', () => {
    for (const id of ['nakatani-2017-chukyo', 'okamoto-2016-shizentai']) {
      const raw = urlOf(id)!;
      expect(raw).toContain('%E');
      expect(normalizeSourceUrl(raw), id).toBe(raw);
      expect(normalizeSourceUrl(raw), id).not.toContain('%25');
    }
    expect(normalizeSourceUrl('https://x.jp/100%.pdf')).toBe('https://x.jp/100%25.pdf');
  });

  it('leaves scheme, host and query delimiters alone and encodes spaces', () => {
    expect(normalizeSourceUrl('https://a.b/c d.pdf?x=1&y=2')).toBe('https://a.b/c%20d.pdf?x=1&y=2');
  });

  it('appends #page=N only for integer pages >= 1 and never adds a second #', () => {
    expect(normalizeSourceUrl('https://a.b/c.pdf', 12)).toBe('https://a.b/c.pdf#page=12');
    expect(normalizeSourceUrl('https://a.b/c.pdf', 0)).toBe('https://a.b/c.pdf');
    expect(normalizeSourceUrl('https://a.b/c.pdf', 2.5)).toBe('https://a.b/c.pdf');
    expect(normalizeSourceUrl('https://a.b/c.pdf', -1)).toBe('https://a.b/c.pdf');
    expect(normalizeSourceUrl('https://a.b/c.pdf#page=3', 7)).toBe('https://a.b/c.pdf#page=3');
    expect(normalizeSourceUrl('https://a.b/c.pdf#page=3', 7).match(/#/g)).toHaveLength(1);
  });
});

describe('resolveSources', () => {
  afterEach(() => {
    vi.doUnmock('../data/defense-guides');
    vi.resetModules();
  });

  it('dedupes ids in order and skips missing ids', () => {
    const out = resolveSources(['kodokan-definitions', 'nope', 'ijf-o-soto-gari', 'kodokan-definitions']);
    expect(out.map((r) => r.id)).toEqual(['kodokan-definitions', 'ijf-o-soto-gari']);
    expect(resolveSources([])).toEqual([]);
    expect(resolveSources(['missing-source'])).toEqual([]);
  });

  it('resolves defense-only sources alongside guide sources', () => {
    const out = resolveSources(['nakatani-2017-chukyo', 'miyagi-boe-2012', 'kodokan-names']);
    expect(out.map((r) => r.id)).toEqual(['nakatani-2017-chukyo', 'miyagi-boe-2012', 'kodokan-names']);
    expect(out[0].shortName).toBe('나카타니 외 2017');
    expect(out[0].url).toBe(out[0].rawUrl);
    expect(out[2].pdfPage).toBeUndefined();
  });

  it('applies verified technique pages and keeps the raw url', () => {
    const [r] = resolveSources(['kodokan-definitions'], { techniqueId: 'o-soto-gari' });
    expect(r.pdfPage).toBe(3);
    expect(r.pageLabel).toBe('3쪽');
    expect(r.url).toBe(`${r.rawUrl}#page=3`);
    const [plain] = resolveSources(['kodokan-definitions']);
    expect(plain.pdfPage).toBeUndefined();
    expect(plain.url).toBe(plain.rawUrl);
    const [src] = resolveSources(['ijf-sor-2025-changes']);
    expect(src.url.endsWith('#page=264')).toBe(true);
    expect(src.pageLabel).toBe('264쪽');
  });

  it('prefers the (technique, source) page over the source-level default', () => {
    const table = SOURCE_PDF_PAGE as Record<string, PdfPageRef>;
    table['kodokan-definitions'] = { pdfPage: 5, label: '5쪽' };
    try {
      expect(resolveSources(['kodokan-definitions'], { techniqueId: 'o-soto-gari' })[0].pdfPage).toBe(3);
      expect(resolveSources(['kodokan-definitions'], { techniqueId: 'ippon-seoi-nage' })[0].pdfPage).toBe(1);
      expect(resolveSources(['kodokan-definitions'])[0].pdfPage).toBe(5);
    } finally {
      delete table['kodokan-definitions'];
    }
  });

  it('skips instructor sources', async () => {
    vi.resetModules();
    vi.doMock('../data/defense-guides', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../data/defense-guides')>();
      return {
        ...actual,
        defenseSources: (ids: string[]) =>
          ids[0] === 'inst-1'
            ? [{ id: 'inst-1', kind: 'instructor', instructor: '도장 사범님', date: '2026-12-01', note: '...' }]
            : actual.defenseSources(ids),
      };
    });
    const mod = await import('../lib/source-links');
    expect(mod.resolveSources(['inst-1', 'kodokan-names']).map((r) => r.id)).toEqual(['kodokan-names']);
  });
});

describe('formatInlineSourceLabel', () => {
  const r = (id: string, shortName: string, pageLabel?: string): ResolvedSource => ({
    id,
    shortName,
    title: `${id} title`,
    publisher: shortName,
    url: `https://x/${id}`,
    rawUrl: `https://x/${id}`,
    accessed: '2026-12-01',
    ...(pageLabel ? { pdfPage: 1, pageLabel } : {}),
  });

  it('covers 0, 1, same-publisher, two and three publishers', () => {
    expect(formatInlineSourceLabel([])).toBe('');
    expect(formatInlineSourceLabel([r('a', '강도관')])).toBe('출처 · 강도관');
    expect(formatInlineSourceLabel([r('a', '강도관', '3쪽')])).toBe('출처 · 강도관 · 3쪽');
    expect(formatInlineSourceLabel([r('a', '일본 문부과학성', '12쪽'), r('b', '일본 문부과학성')])).toBe(
      '출처 · 일본 문부과학성 2건',
    );
    expect(formatInlineSourceLabel([r('a', '강도관'), r('b', '국제유도연맹')])).toBe('출처 · 강도관 · 국제유도연맹');
    expect(
      formatInlineSourceLabel([r('a', '강도관'), r('b', '국제유도연맹'), r('c', '강도관'), r('d', '영국유도협회')]),
    ).toBe('출처 · 강도관 · 국제유도연맹 외 1');
  });

  it('never uses em or en dashes', () => {
    expect(formatInlineSourceLabel([r('a', '강도관'), r('b', '국제유도연맹'), r('c', '영국유도협회')])).not.toMatch(
      /[–—]/,
    );
  });
});

describe('sourceUsagesForTechnique', () => {
  it('labels sections in a stable order', () => {
    const usages = sourceUsagesForTechnique(guideFor('o-soto-gari'), defenseFor('o-soto-gari'));
    const ORDER = ['안전', '동작', '실수', '방어', '연결', '되치기'];
    for (const [id, labels] of usages) {
      expect(new Set(labels).size, id).toBe(labels.length);
      const idx = labels.map((l) => ORDER.indexOf(l));
      expect(idx.every((x) => x >= 0), id).toBe(true);
      expect([...idx].sort((a, b) => a - b), id).toEqual(idx);
    }
    // 강도관 정의: 동작(entry) · 방어(signals) · 되치기(counters)
    expect(usages.get('kodokan-definitions')).toEqual(['동작', '방어', '되치기']);
    // 2012 안전 지도: 안전 · 동작 · 실수 · 방어
    expect(usages.get('mext-safety-2012-practice')).toEqual(['안전', '동작', '실수', '방어']);
    // 방어 가이드만 인용한 출처
    expect(usages.get('nakatani-2017-chukyo')).toEqual(['방어']);
  });

  it('returns an empty map without a guide or defense', () => {
    expect(sourceUsagesForTechnique(undefined, undefined).size).toBe(0);
  });
});
