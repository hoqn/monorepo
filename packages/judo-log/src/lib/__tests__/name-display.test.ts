import { describe, expect, it } from 'vitest';
import { createSeedCards } from '../../data/seed-cards';
import { addDays } from '../date';
import { TECHNIQUES, byId, searchTechniques } from '../../data/techniques';
import { FUNDAMENTALS } from '../../data/fundamentals';
import { fundamentalNames, headerSubLine, hideKanji, otherNamesLine, readingLine, recordCountLabel, segmentLine } from '../name-display';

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

describe('기초 화면(Z씨 결정: 상세 머리 줄과 같은 규칙)', () => {
  it('기초 데이터에는 한글 읽기가 없어 제목 아래 줄을 뺀다(읽기를 만들어 내지 않는다)', () => {
    for (const item of FUNDAMENTALS) expect(fundamentalNames(item).reading).toBeNull();
  });

  it('한자·로마자는 「다른 이름」으로', () => {
    expect(FUNDAMENTALS.map((item) => [item.koreanName, fundamentalNames(item).other])).toEqual([
      ['낙법', '受身 · Ukemi'],
      ['예법과 기본자세', '礼法 · Reiho'],
      ['기본 움직임', '基本動作 · Basic movements'],
    ]);
  });

  it('한글 읽기가 있으면 그것만(상세와 같은 함수)', () => {
    expect(readingLine({ jp: '세오이나게' })).toBe('세오이나게');
    expect(readingLine({})).toBeNull();
    expect(otherNamesLine({ romaji: 'Ukemi' })).toBe('Ukemi');
  });
});

describe('기초 「영상에 나오는 순서」 줄(Z씨 결정)', () => {
  it('로마자를 빼고 한글 설명만', () => {
    expect(segmentLine({ romaji: 'Ushiro-ukemi', note: '뒤로 넘어지며 양팔로 바닥을 쳐 충격을 분산시킵니다.' })).toBe(
      '뒤로 넘어지며 양팔로 바닥을 쳐 충격을 분산시킵니다.',
    );
  });
  it('한글 설명이 없는 줄만 로마자를 남긴다', () => {
    expect(segmentLine({ romaji: 'Ukemi', note: '' })).toBe('Ukemi');
    expect(segmentLine({ romaji: 'Ukemi', note: '  ' })).toBe('Ukemi');
  });
  it('지금 데이터는 모든 줄에 한글 설명이 있어 로마자가 남는 줄이 없다', () => {
    const left = FUNDAMENTALS.flatMap((f) => f.segments).filter((seg) => segmentLine(seg) === seg.romaji);
    expect(left).toEqual([]);
  });
});

describe('기록 수 표시(Z씨 결정: 0번이면 감추기)', () => {
  it('0번·없음이면 목록 줄과 상세 꼬리표 모두 없다', () => {
    for (const n of [0, undefined, -1, Number.NaN]) {
      expect(recordCountLabel(n, 'row')).toBeNull();
      expect(recordCountLabel(n, 'tag')).toBeNull();
    }
  });
  it('1번 이상이면 목록 줄은 「기록 N번」, 상세 꼬리표는 「내 기록 N번」', () => {
    expect(recordCountLabel(1, 'row')).toBe('기록 1번');
    expect(recordCountLabel(12, 'row')).toBe('기록 12번');
    expect(recordCountLabel(1, 'tag')).toBe('내 기록 1번');
    expect(recordCountLabel(12, 'tag')).toBe('내 기록 12번');
  });
});

describe('상세 머리 이름 밑 한 줄(3차 써 보기 Z씨 결정 9)', () => {
  it('도장 이름이 있으면 「읽기 · 도장에선 「…」」 한 줄', () => {
    const kouchi = byId('ko-uchi-gari')!;
    expect(kouchi.aliases[0]).toBe('코우치');
    expect(headerSubLine(kouchi)).toBe('코우치가리 · 도장에선 「코우치」');
  });

  it('도장 이름이 없으면 읽기만, 둘 다 없으면 없음', () => {
    expect(headerSubLine({ jp: '세오이나게', aliases: [] })).toBe('세오이나게');
    expect(headerSubLine({ aliases: ['코우치'] })).toBe('도장에선 「코우치」');
    expect(headerSubLine({ aliases: [] })).toBeNull();
  });
});

