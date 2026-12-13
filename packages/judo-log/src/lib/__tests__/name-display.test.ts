import { describe, expect, it } from 'vitest';
import { createSeedCards } from '../../data/seed-cards';
import { addDays } from '../date';
import { TECHNIQUES, byId, searchTechniques } from '../../data/techniques';
import { hideKanji, otherNamesLine, readingLine } from '../name-display';

const CJK = /[぀-ヿ㐀-䶿一-鿿]/;

describe('기술 이름 표시(기술 찾아보기 2차 4)', () => {
  const seoi = byId('seoi-nage')!;

  it('머리 줄은 일본어 읽기만', () => {
    expect(readingLine(seoi)).toBe('세오이나게');
  });

  it('「다른 이름」은 한자 · 로마자', () => {
    expect(otherNamesLine(seoi)).toBe(`${seoi.kanji} · ${seoi.romaji}`);
  });

  it('카드 글에서 한자만 뺀다', () => {
    expect(hideKanji('밭다리후리기 · 大外刈 오소토가리')).toBe('밭다리후리기 · 오소토가리');
    expect(hideKanji('업어치기 · 背負投')).toBe('업어치기');
    expect(hideKanji('입례 (立礼)')).toBe('입례');
    expect(hideKanji('시작 · 하지메')).toBe('시작 · 하지메');
    expect(hideKanji('깃을 당기면서 오른발을 깊게')).toBe('깃을 당기면서 오른발을 깊게');
  });

  it('기본 카드 글에 한자가 남지 않고, 앞면 질문은 한자를 묻지 않는다', () => {
    for (const c of createSeedCards('2026-12-07', addDays)) {
      expect(CJK.test(hideKanji(c.back ?? ''))).toBe(false);
      expect(CJK.test(c.front)).toBe(false);
    }
  });

  it('정리로 만든 「명칭」 카드 뒷면(이름 · 한자)도 한자 없이', () => {
    for (const t of TECHNIQUES) expect(hideKanji(`${t.ko} · ${t.kanji}`)).toBe(t.ko);
  });
});

describe('찾기는 한자·로마자로도 그대로(데이터는 그대로)', () => {
  it('한자로 찾는다', () => {
    expect(searchTechniques('背負投').map((t) => t.id)).toContain('seoi-nage');
  });
  it('로마자로 찾는다', () => {
    expect(searchTechniques('seoi').map((t) => t.id)).toContain('seoi-nage');
    expect(searchTechniques('Osoto').map((t) => t.id)).toContain('o-soto-gari');
  });
});
