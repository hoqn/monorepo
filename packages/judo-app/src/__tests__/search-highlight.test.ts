import { describe, expect, it } from 'vitest';
import { highlightParts, matchRange } from '@/lib/search-highlight';

const join = (parts: { text: string }[]) => parts.map((p) => p.text).join('');

describe('search match highlighting (bold only)', () => {
  it('marks a plain substring', () => {
    expect(highlightParts('후방낙법', '낙법')).toEqual([
      { text: '후방', match: false },
      { text: '낙법', match: true },
    ]);
  });

  it('matches choseong queries against syllables', () => {
    expect(matchRange('안다리후리기', 'ㅇㄷㄹ')).toEqual([0, 3]);
    expect(highlightParts('업어치기', 'ㅇㅇ')).toEqual([
      { text: '업어', match: true },
      { text: '치기', match: false },
    ]);
  });

  it('ignores case and spaces on both sides', () => {
    expect(matchRange('Seoi Nage', 'seoinage')).toEqual([0, 9]);
    expect(matchRange('업어치기', '업어 치기')).toEqual([0, 4]);
  });

  it('never throws on regex characters and keeps the text intact', () => {
    for (const q of ['(', '.*', '[', '\\', '+?', ')']) {
      expect(() => highlightParts('업어치기 (背負投)', q)).not.toThrow();
      expect(join(highlightParts('업어치기 (背負投)', q))).toBe('업어치기 (背負投)');
    }
    expect(highlightParts('a.b', '.')).toEqual([
      { text: 'a', match: false },
      { text: '.', match: true },
      { text: 'b', match: false },
    ]);
  });

  it('returns the whole text unmarked when nothing matches or the query is empty', () => {
    expect(highlightParts('업어치기', '굳히기')).toEqual([{ text: '업어치기', match: false }]);
    expect(highlightParts('업어치기', '   ')).toEqual([{ text: '업어치기', match: false }]);
    expect(highlightParts('업어치기', undefined)).toEqual([{ text: '업어치기', match: false }]);
    expect(highlightParts('', '업')).toEqual([{ text: '', match: false }]);
  });
});
