/**
 * 「한눈에」(스펙 7-2)의 선: 한 줄은 원문 어절을 빼기만 한다. 걸리면 빌드가 실패한다(`pnpm test`).
 * 낱말 풀이 칩과 괄호 속 한자 숨기기도 여기서 본다.
 */
import { describe, expect, it } from 'vitest';
import { GUIDE_FILE } from '../technique-guides';
import { TECHNIQUES } from '../techniques';
import { TERMS } from '../terms';
import { romajiToHangul } from '../../lib/term-gloss';
import {
  firstSentence,
  glanceFromTechnique,
  hideHanjaInParens,
  isEojeolSubsequence,
  createTermMarker,
  termsIn,
  toHaeyoEnd,
} from '../../lib/glance';

const guideIds = new Set(GUIDE_FILE.guides.map((g) => g.techniqueId));
const CJK = /[぀-ヿ㐀-䶿一-鿿]/;

describe('한눈에 한 줄은 원문 어절의 부분열이다', () => {
  it('가이드 36개 모두 glance가 있고, summary 첫 문장 어절의 부분열이다(끝 어절의 어미만 예외)', () => {
    expect(GUIDE_FILE.guides).toHaveLength(36);
    const bad = GUIDE_FILE.guides
      .filter((g) => typeof g.glance !== 'string' || !isEojeolSubsequence(g.glance, firstSentence(g.summary)))
      .map((g) => `${g.techniqueId}: ${g.glance}`);
    expect(bad).toEqual([]);
  });

  it('스펙 표의 다섯 줄 그대로', () => {
    const of = (id: string) => GUIDE_FILE.guides.find((g) => g.techniqueId === id)?.glance;
    expect(of('seoi-nage')).toBe('몸을 돌려 등을 붙이고, 업은 채 오른어깨 너머로 던지는 손기술');
    expect(of('o-soto-gari')).toBe('내 오른다리로 상대 오른다리를 바깥에서 후려 뒤로 넘기는 발기술');
    expect(of('o-uchi-gari')).toBe('상대 왼다리를 안쪽에서 크게 후려 뒤로 넘기는 발기술');
    expect(of('ko-uchi-gari')).toBe('오른발 바닥(장심)을 상대 오른발 뒤꿈치 안쪽에 대어 짧게 후려 뒤로 넘기는 발기술');
    expect(of('kesa-gatame')).toBe('오른팔로 목 뒤를 감아 깃을 잡은 채 상체를 누르는 누르기 기술');
  });

  it('가이드 없는 기술: Technique.glance 또는 description 첫 문장(끝 어미만 해요체). 원문 부분열, 합쇼체·마침표 없음', () => {
    const bad: string[] = [];
    for (const t of TECHNIQUES) {
      if (guideIds.has(t.id)) continue;
      const line = glanceFromTechnique(t);
      if (t.description === undefined) {
        if (line !== undefined) bad.push(`${t.id}: 설명 없이 한 줄이 있다`);
        continue;
      }
      if (line === undefined) {
        bad.push(`${t.id}: 한 줄 없음`);
        continue;
      }
      if (!isEojeolSubsequence(line, firstSentence(t.description))) bad.push(`${t.id}: 부분열 아님 ${line}`);
      if (/니다$|\.$/.test(line)) bad.push(`${t.id}: 끝 ${line}`);
    }
    expect(bad).toEqual([]);
  });

  it('가이드가 있는 기술에는 Technique.glance를 두지 않는다(원본 JSON 한 곳)', () => {
    expect(TECHNIQUES.filter((t) => guideIds.has(t.id) && t.glance !== undefined).map((t) => t.id)).toEqual([]);
  });

  it('한 줄은 마침표·한자 없이 끝난다', () => {
    const lines = GUIDE_FILE.guides.map((g) => g.glance);
    expect(lines.filter((l) => /[.。]$/.test(l) || CJK.test(l))).toEqual([]);
  });

  it('부분열 검사: 원문에 없는 낱말·순서 바꾸기·어미 아닌 끝 바꾸기는 걸린다', () => {
    const src = '상대를 앞으로 끌어낸 뒤 몸을 돌려 등을 붙이고, 업은 채 던지는 손기술.';
    expect(isEojeolSubsequence('몸을 돌려 던지는 손기술', src)).toBe(true);
    expect(isEojeolSubsequence('쉽게 말해 몸을 돌려 던지는 손기술', src)).toBe(false);
    expect(isEojeolSubsequence('등을 붙이고, 몸을 돌려 던지는 손기술', src)).toBe(false);
    expect(isEojeolSubsequence('몸을 돌려 던지는 발기술', src)).toBe(false);
    expect(isEojeolSubsequence('몸을 돌려 등을 붙이고 던지는 손기술', src)).toBe(false); // 가운데 어절 꼴 바꿈
    expect(isEojeolSubsequence('던지는 기술이에요', '던지는 기술입니다.')).toBe(true);
    expect(isEojeolSubsequence('조르는 기술', '조르는 기술로, 널리 쓰입니다.')).toBe(true);
  });

  it('끝만 해요체', () => {
    expect(toHaeyoEnd('던지는 기술입니다.')).toBe('던지는 기술이에요');
    expect(toHaeyoEnd('고정하는 변형입니다.')).toBe('고정하는 변형이에요');
    expect(toHaeyoEnd('가장 기본적인 허리기술입니다.')).toBe('가장 기본적인 허리기술이에요');
    expect(firstSentence('첫 문장입니다. 둘째 문장입니다.')).toBe('첫 문장입니다.');
  });
});

describe('괄호 속 한자·가나 숨기기(표시만)', () => {
  it('스펙 예', () => {
    expect(hideHanjaInParens('오른쪽 뒤 모서리(右後ろ隅) 또는 바로 뒤')).toBe('오른쪽 뒤 모서리 또는 바로 뒤');
    expect(hideHanjaInParens('끌어당기는 손(引き手)을 놓지 않아요')).toBe('끌어당기는 손을 놓지 않아요');
    expect(hideHanjaInParens('업어떨어뜨리기(背負落)로 분류해요')).toBe('업어떨어뜨리기로 분류해요');
    expect(hideHanjaInParens('되치기(大外返, 오소토가에시)')).toBe('되치기(오소토가에시)');
    expect(hideHanjaInParens('바닥(장심)')).toBe('바닥(장심)');
    expect(hideHanjaInParens('(IJF는 어깨 밑으로 띠)')).toBe('(IJF는 어깨 밑으로 띠)');
  });

  it('가이드 화면 글 어디에도 괄호 속 한자·가나가 남지 않는다(원본 JSON은 그대로)', () => {
    const texts = GUIDE_FILE.guides.flatMap((g) => [
      g.summary,
      g.glance,
      ...g.safety.forUke,
      ...g.safety.forTori,
      g.entry.kuzushi ?? '',
      ...g.entry.steps,
      ...g.entry.keyPoints,
      g.cue?.phrase ?? '',
      g.cue?.detail ?? '',
      ...g.triggers.flatMap((t) => [t.phrase, t.detail]),
      ...g.situations.flatMap((t) => [t.when, t.why]),
      ...g.combinations.flatMap((t) => [t.name, t.how]),
      ...g.counters.flatMap((t) => [t.name, t.howToAvoid]),
      ...g.mistakes.flatMap((t) => [t.mistake, t.fix]),
      ...g.soloDrills.flatMap((t) => [t.name, t.how, t.safety]),
    ]);
    const left = texts.map(hideHanjaInParens).filter((t) => /[(（][^)）]*[぀-ヿ一-鿿]/.test(t));
    expect(left).toEqual([]);
    // 원본에는 아직 있다(원본은 고치지 않는다)
    expect(texts.some((t) => t.includes('右後ろ隅'))).toBe(true);
    // 질문은 원문 비교에 쓰므로 숨기지 않는데, 한자가 없다
    expect(GUIDE_FILE.guides.flatMap((g) => g.askInstructor).filter((q) => CJK.test(q))).toEqual([]);
  });
});

describe('낱말 풀이 칩', () => {
  const seoi = GUIDE_FILE.guides.find((g) => g.techniqueId === 'seoi-nage');
  const chips = (id: string) => {
    const g = GUIDE_FILE.guides.find((x) => x.techniqueId === id);
    if (g === undefined) throw new Error(id);
    return termsIn([g.glance, g.cue?.phrase ?? '', g.summary, ...g.entry.steps]);
  };

  it('업어치기: 「자연본체」가 자연본체 칩이 된다(자연체와 따로, 2026-12-15). 최대 4개, 처음 나온 순서', () => {
    expect(seoi).toBeDefined();
    const hits = chips('seoi-nage');
    expect(hits.length).toBeLessThanOrEqual(4);
    const shizen = hits.find((h) => h.term.id === 'shizen-hontai');
    expect(shizen?.shown).toBe('자연본체');
    expect(hits.map((h) => h.term.id)).not.toContain('shizentai');
    expect(hits.map((h) => h.term.id)).toContain('kuzushi');
  });

  it('심판 구호·점수·장비 같은 일상어는 칩이 되지 않는다(「시작해요」 → 시작 아님)', () => {
    expect(termsIn(['오른쪽 자연본체로 맞잡은 상태에서 시작해요. 그대로 띠를 잡아요.']).map((h) => h.term.id)).toEqual([
      'shizen-hontai',
    ]);
    for (const g of GUIDE_FILE.guides) {
      const cats = chips(g.techniqueId).map((h) => h.term.category);
      expect(cats.every((c) => c === 'stance-grip' || c === 'technique-family' || c === 'ukemi')).toBe(true);
    }
  });

  it('낱말 가운데는 잡지 않는다(「맞잡기」의 잡기, 「곁누르기」의 누르기)', () => {
    expect(termsIn(['오른쪽 맞잡기 기준', '곁누르기는']).map((h) => h.term.id)).toEqual([]);
    expect(termsIn(['누르는 누르기 기술']).map((h) => h.term.id)).toEqual(['osaekomi-waza']);
  });

  it('용어 데이터의 다른 이름은 소매·깃 ← 깃, 아이요쓰·겐카요쓰, 무너뜨리기 ← 구즈시, 들어가기·실행 ← 짓기·걸기·가케(이름 정보라 사람이 확인한 것만)', () => {
    expect(TERMS.filter((t) => (t.aliases ?? []).length > 0).map((t) => [t.id, t.aliases])).toEqual([
      ['sode-eri', ['깃']],
      ['aiyotsu', ['아이요쓰']],
      ['kenka-yotsu', ['겐카요쓰']],
      ['kuzushi', ['구즈시']],
      ['tsukuri-kake', ['짓기', '걸기', '가케']],
      // S씨 10차 써 보기 7 뒤 훑기: 가이드의 「앞낙법」·「옆낙법」(IJF/Kodokan Classification Mae-ukemi·Yoko-ukemi)
      ['zenpo-ukemi', ['앞낙법']],
      ['yoko-ukemi', ['옆낙법']],
    ]);
  });

  it('「받침점」·「몸쓰기」·「부딪치기」·「약속 연습」·「옆낙법」을 누르면 풀이가 뜬다(S씨 10차 써 보기 7)', () => {
    const shown = (text: string) =>
      createTermMarker()(text).flatMap((s) => (typeof s === 'string' ? [] : [`${s.term.id}:${s.shown}`]));
    expect(shown('무릎을 받침점 삼아 앞으로 돌려 던져요')).toEqual(['batchimjeom:받침점']);
    expect(shown('몸을 왼쪽으로 돌린 뒤(오른발 앞 몸쓰기), 오른발을 축으로 서요')).toEqual(['tai-sabaki:몸쓰기']);
    expect(shown('부딪치기·약속 연습으로 먼저 익혀요')).toEqual(['uchikomi:부딪치기', 'yakusoku-renshu:약속 연습']);
    expect(shown('받는 쪽은 옆낙법을 쳐요')).toEqual(['yoko-ukemi:옆낙법']);
  });

  it('「구즈시」·「가케」·「장심」을 누르면 무너뜨리기·들어가기·실행·장심 풀이가 뜬다(3차 써 보기 Z씨 결정 4)', () => {
    const shown = (text: string) =>
      createTermMarker()(text).flatMap((s) => (typeof s === 'string' ? [] : [`${s.term.id}:${s.shown}`]));
    expect(shown('걸기(가케): 오른발 장심을 대요')).toEqual(['tsukuri-kake:걸기', 'shoshin:장심']);
    expect(shown('가케를 해요')).toEqual(['tsukuri-kake:가케']);
    expect(shown('구즈시가 먼저예요')).toEqual(['kuzushi:구즈시']);
    // 결정 8: 「깃」도 소매·깃 풀이로. 「옆깃」 속 깃은 낱말이 아니라 풀지 않는다
    expect(shown('잡은 깃·소매를 놓아요')).toEqual(['sode-eri:깃']);
    expect(shown('깃을 잡아요')).toEqual(['sode-eri:깃']);
    expect(shown('왼쪽 옆깃을 잡아요')).toEqual([]);
    expect(shown('오른발 바닥(장심)을 대어')).toEqual(['shoshin:장심']);
    expect(TERMS.find((t) => t.id === 'shoshin')?.shortDefinition).toBe('손바닥이나 발바닥의 한가운데');
  });

  it('「오금」은 용어이고 표준 설명(안다리후리기 단계)에서 밑줄로 풀린다. 기술 이름 속 오금은 풀지 않는다(복습 흐름 8)', () => {
    const shown = (text: string) =>
      createTermMarker()(text).flatMap((s) => (typeof s === 'string' ? [] : [`${s.term.id}:${s.shown}`]));
    const ouchi = TECHNIQUES.find((t) => t.id === 'o-uchi-gari');
    expect(ouchi?.steps.flatMap(shown)).toEqual(['ogeum:오금']);
    expect(shown('발등을 상대의 오금(무릎 뒤 오목한 곳)에 걸어')).toEqual(['ogeum:오금']);
    expect(shown('안오금띄기')).toEqual([]);
    expect(shown('오금대떨어뜨리기')).toEqual([]);
    expect(TERMS.find((t) => t.id === 'ogeum')).toMatchObject({ term: '오금', shortDefinition: '무릎 뒤쪽 오목한 곳' });
  });

  it('「장심」 줄은 다른 줄처럼 일본어 뒤에 읽는 법이 있다(쓰치후마즈, 복습 흐름 8)', () => {
    const shoshin = TERMS.find((t) => t.id === 'shoshin');
    expect(shoshin).toMatchObject({ japanese: '土踏まず', romaji: 'tsuchifumazu' });
    expect(romajiToHangul('tsuchifumazu')).toBe('쓰치후마즈');
    expect(TERMS.filter((t) => t.japanese !== undefined && t.romaji === undefined).map((t) => t.id)).toEqual([]);
  });

  it('자연본체는 자연체의 다른 이름이 아니라 따로 된 용어이고, 자연체 풀이에 세 가지가 적혀 있다(2026-12-15 Z씨 결정)', () => {
    const shizentai = TERMS.find((t) => t.id === 'shizentai');
    const hontai = TERMS.find((t) => t.id === 'shizen-hontai');
    expect(shizentai?.aliases ?? []).not.toContain('자연본체');
    expect(hontai?.term).toBe('자연본체');
    expect(hontai?.category).toBe(shizentai?.category);
    expect(shizentai?.longDefinition).toContain('자연본체, 오른쪽 자연체, 왼쪽 자연체 세 가지');
    expect(termsIn(['자연체로 서요']).map((h) => h.term.id)).toEqual(['shizentai']);
  });

  it('「짓기」·「걸기」는 들어가기·실행으로 풀고, 기술 이름 속 「걸기」는 풀지 않는다(2026-12-15 Z씨 결정)', () => {
    expect(termsIn(['짓기(쓰쿠리): 왼발을 축으로 서요.']).map((h) => [h.term.id, h.shown])).toEqual([['tsukuri-kake', '짓기']]);
    expect(termsIn(['걸기(가케): 오른다리를 휘둘러요.']).map((h) => [h.term.id, h.shown])).toEqual([['tsukuri-kake', '걸기']]);
    expect(termsIn(['허벅다리걸기와 밭다리걸기, 발뒤축후리기·발뒤축걸기']).map((h) => h.term.id)).toEqual([]);
  });

  it('「오른쪽 맞잡기」(오른손잡이식으로 잡기)에는 같은 쪽 맞잡기 풀이가 붙지 않는다(2026-12-14 Z씨 결정)', () => {
    expect(termsIn(['모든 설명은 오른쪽 맞잡기(右組) 기준이에요', '왼쪽 맞잡기는 좌우를 바꿔요']).map((h) => h.term.id)).toEqual([]);
    expect(termsIn(['같은 쪽 맞잡기에서는', '아이요쓰', '겐카요쓰']).map((h) => h.term.id)).toEqual(['aiyotsu', 'kenka-yotsu']);
  });

  it('용어 뜻은 해요체(어미만 바꿈, 합쇼체가 남지 않는다)', () => {
    const left = TERMS.flatMap((t) => [t.shortDefinition, t.longDefinition]).filter((s) => /니다[.)"]?/.test(s));
    expect(left).toEqual([]);
  });
});
