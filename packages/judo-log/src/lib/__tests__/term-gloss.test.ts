import { describe, expect, it } from 'vitest';
import { TERMS } from '../../data/terms';
import { GUIDE_FILE } from '../../data/technique-guides';
import { TERM_GLOSSES, createGlosser, glossGuide, glossesOf, romajiToHangul } from '../term-gloss';

describe('로마자 → 한글 표기', () => {
  it('국립국어원 표기(어두 예사소리, つ=쓰)와 거센소리 표기(つ=츠) 두 갈래', () => {
    expect(romajiToHangul('kuzushi')).toBe('구즈시');
    expect(romajiToHangul('kuzushi', true)).toBe('쿠즈시');
    expect(romajiToHangul('tsukuri')).toBe('쓰쿠리');
    expect(romajiToHangul('tsukuri', true)).toBe('츠쿠리');
    expect(romajiToHangul('kake')).toBe('가케');
    expect(romajiToHangul('tsurite')).toBe('쓰리테');
  });

  it('발음(ん)·촉음은 받침, 하이픈은 붙이고 공백은 띄운다', () => {
    expect(romajiToHangul('ippon')).toBe('잇폰');
    expect(romajiToHangul('hansoku-make')).toBe('한소쿠마케');
    expect(romajiToHangul('osaekomi-waza')).toBe('오사에코미와자');
    expect(romajiToHangul('zenpo kaiten ukemi')).toBe('젠포 가이텐 우케미');
    expect(romajiToHangul('golden score')).toBeNull(); // 영어는 옮기지 않는다
  });
});

describe('풀이 목록은 용어 데이터에서만 온다', () => {
  it('풀이는 그 용어의 한국어 이름(지어낸 말 없음)', () => {
    const names = new Set(TERMS.flatMap((t) => [...t.term.split('·').map((n) => n.replace(/\s*\(.*\)$/, '').trim()), t.shortDefinition]));
    TERM_GLOSSES.forEach((e) => expect(names.has(e.gloss)).toBe(true));
    expect(TERM_GLOSSES.find((e) => e.reading === '구즈시')?.gloss).toBe('무너뜨리기');
    expect(TERM_GLOSSES.find((e) => e.reading === '쓰쿠리')?.gloss).toBe('들어가기');
  });

  it('짧은 표기(시도·가타·레이)는 한국어 낱말과 겹쳐서 찾지 않는다', () => {
    const readings = TERM_GLOSSES.map((e) => e.reading);
    ['시도', '가타', '레이', '마테', '오비'].forEach((r) => expect(readings).not.toContain(r));
  });

  it('용어 데이터에 없는 말은 풀지 않는다(쓰리테·자연본체는 목록에 없다)', () => {
    const readings = TERM_GLOSSES.map((e) => e.reading);
    expect(readings).not.toContain('쓰리테');
    expect(readings).not.toContain('자연본체');
    // 용어 데이터에 한 줄 더하면 풀린다(뜻은 그 데이터의 이름)
    expect(glossesOf({ id: 'x', term: '깃 잡은 손', romaji: 'tsurite', category: 'stance-grip', shortDefinition: '', longDefinition: '' })[0]).toMatchObject({
      reading: '쓰리테',
      gloss: '깃 잡은 손',
    });
  });
});

describe('한 화면에서 처음 나올 때만', () => {
  it('처음 한 곳에만 괄호, 두 번째부터는 그대로. 조사가 붙어도 찾는다', () => {
    const g = createGlosser();
    expect(g('구즈시로 기울여요')).toBe('구즈시(무너뜨리기)로 기울여요');
    expect(g('구즈시가 먼저')).toBe('구즈시가 먼저');
    // 다른 표기도 같은 용어로 본다
    expect(g('쿠즈시를 다시')).toBe('쿠즈시를 다시');
    expect(g.applied.map((a) => a.termId)).toEqual(['kuzushi']);
  });

  it('원문이 이미 괄호로 함께 적은 곳은 풀린 것으로 본다', () => {
    const g = createGlosser();
    expect(g('무너뜨리기(구즈시): 상대를 기울여요')).toBe('무너뜨리기(구즈시): 상대를 기울여요');
    expect(g('구즈시는')).toBe('구즈시는');
    expect(g.applied).toHaveLength(0);
  });

  it('다른 낱말의 일부는 건드리지 않는다', () => {
    const g = createGlosser();
    expect(g('세이자세')).toBe('세이자세');
    expect(g('세이자 자세')).toBe('세이자(정좌) 자세');
  });
});

describe('가이드 표시용 사본', () => {
  it('원본을 바꾸지 않고, 질문 원문·출처는 그대로(담기 비교에 쓰임)', () => {
    GUIDE_FILE.guides.forEach((guide) => {
      const before = JSON.stringify(guide);
      const shown = glossGuide(guide);
      expect(JSON.stringify(guide)).toBe(before);
      expect(shown.askInstructor).toEqual(guide.askInstructor);
      expect(shown.entry.sourceIds).toEqual(guide.entry.sourceIds);
      expect(shown.triggers.map((t) => t.sourceIds)).toEqual(guide.triggers.map((t) => t.sourceIds));
    });
  });

  it('지금 용어 데이터로 가이드 16개에서 풀 곳: 0(원문이 이미 「무너뜨리기(구즈시)」처럼 함께 적었다)', () => {
    const applied = GUIDE_FILE.guides.flatMap((guide) => {
      const g = createGlosser();
      glossGuide(guide, g);
      return g.applied.map((a) => `${guide.techniqueId}:${a.reading}`);
    });
    expect(applied).toEqual([]);
  });
});
