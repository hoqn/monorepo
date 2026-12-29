import { describe, expect, it } from 'vitest';
import { GUIDE_FILE, guideFor, splitUkeStages } from '../data/technique-guides';
import { TECHNIQUES, byId } from '../data/techniques';
import {
  CARD_LINES_PER_SIDE,
  CARD_SHORT_LINE_MAX,
  SAFETY_LIMITS,
  isGrappleLock,
  pickToriLines,
  pickUkeLines,
  safetyCardModel,
} from '../lib/safety-card';

/** `picked`가 `source`의 순서를 지킨 부분열인가(원문 그대로, 순서 바꾸지 않음) */
function isOrderedSubsequence(picked: string[], source: string[]): boolean {
  let at = 0;
  for (const line of picked) {
    const idx = source.indexOf(line, at);
    if (idx < 0) return false;
    at = idx + 1;
  }
  return true;
}

describe('card line rules (data order and length only)', () => {
  const long = '가'.repeat(CARD_SHORT_LINE_MAX + 10);
  const short = '나'.repeat(CARD_SHORT_LINE_MAX);
  it('uke: the first line, even when long', () => {
    expect(pickUkeLines([long, short])).toEqual([long]);
    expect(pickUkeLines([])).toEqual([]);
  });
  it('tori: up to 2 short lines in data order, else the first line', () => {
    expect(pickToriLines([long, short, '다', '라'])).toEqual([short, '다']);
    expect(pickToriLines([long, long])).toEqual([long]);
    expect(pickToriLines([])).toEqual([]);
  });
});

describe('safetyCardModel', () => {
  it('returns null for normal safety and for techniques without a guide', () => {
    for (const tech of TECHNIQUES) {
      const guide = guideFor(tech.id);
      if (!guide || guide.safety.level !== 'high') expect(safetyCardModel(tech, guide)).toBeNull();
    }
  });

  it('shows both sides for locks and strangles, at most 2 original lines each, in data order', () => {
    for (const guide of GUIDE_FILE.guides) {
      const tech = byId(guide.techniqueId)!;
      if (!isGrappleLock(tech) || guide.safety.level !== 'high') continue;
      const model = safetyCardModel(tech, guide)!;
      expect(model.lines, tech.id).toEqual([]);
      expect(model.sides.map((s) => s.label), tech.id).toEqual(['받는 쪽', '거는 쪽']);
      const [uke, tori] = model.sides;
      for (const [side, source] of [
        [uke!, guide.safety.forUke],
        [tori!, guide.safety.forTori],
      ] as const) {
        expect(side.lines.length, tech.id).toBeGreaterThan(0);
        expect(side.lines.length, tech.id).toBeLessThanOrEqual(CARD_LINES_PER_SIDE);
        expect(isOrderedSubsequence(side.lines, source), `${tech.id} ${side.label} order`).toBe(true);
      }
      expect(uke!.lines, `${tech.id} uke`).toEqual(guide.safety.forUke.slice(0, 1));
      expect(model.moreLabel, `${tech.id} more row`).not.toBeNull();
    }
  });

  it('keeps throws on the uke stages first and adds the more row when there is more to read', () => {
    for (const guide of GUIDE_FILE.guides) {
      const tech = byId(guide.techniqueId)!;
      if (isGrappleLock(tech) || guide.safety.level !== 'high') continue;
      const model = safetyCardModel(tech, guide)!;
      const split = splitUkeStages(guide.safety.forUke);
      expect(model.sides, tech.id).toEqual([]);
      expect(model.lines, tech.id).toEqual((split.stages.length ? split.stages : guide.safety.forUke).slice(0, 3));
      if (guide.safety.forTori.length > 0) expect(model.moreLabel, tech.id).not.toBeNull();
    }
  });

  it('puts the forbidden notice of a forbidden technique on the card', () => {
    for (const tech of TECHNIQUES.filter((t) => t.isForbidden)) {
      const guide = guideFor(tech.id)!;
      const model = safetyCardModel(tech, guide)!;
      expect(model.sides[0]?.lines[0]).toBe(guide.safety.forUke[0]);
    }
  });

  it('names age and competition limits in the more row only for techniques listed in SAFETY_LIMITS', () => {
    const waki = byId('ude-hishigi-waki-gatame')!;
    expect(safetyCardModel(waki, guideFor(waki.id))!.moreLabel).toBe('나이 · 시합 제한까지 전체 보기');
    const juji = byId('ude-hishigi-juji-gatame')!;
    expect(safetyCardModel(juji, guideFor(juji.id))!.moreLabel).toBe('나이 제한까지 전체 보기');
    const uchiMata = byId('uchi-mata')!;
    expect(safetyCardModel(uchiMata, guideFor(uchiMata.id))!.moreLabel).toBe('시합 규정까지 전체 보기');
    const oSoto = byId('o-soto-gari')!;
    expect(safetyCardModel(oSoto, guideFor(oSoto.id))!.moreLabel).toBe('안전 안내 전체 보기');
  });
});

/**
 * SAFETY_LIMITS는 손으로 고른 목록이다(화면은 글을 보지 않는다). 가이드 글이 바뀌어 목록과 어긋나면 여기서 잡는다.
 * 이 검사만 글을 본다: 나이를 콕 집는 말 · 시합/규정이라는 말.
 */
describe('SAFETY_LIMITS stays in step with the guides', () => {
  const AGE = /\d+세 (미만|이상)|(초등학생|중학생) 이하|고등학생 이상/;
  const COMPETITION = /시합|규정/;
  it('matches every high-safety guide', () => {
    for (const guide of GUIDE_FILE.guides) {
      if (guide.safety.level !== 'high') {
        expect(SAFETY_LIMITS[guide.techniqueId], guide.techniqueId).toBeUndefined();
        continue;
      }
      const lines = [...guide.safety.forUke, ...guide.safety.forTori];
      const age = lines.some((l) => AGE.test(l));
      const competition = lines.some((l) => COMPETITION.test(l));
      const listed = SAFETY_LIMITS[guide.techniqueId];
      expect(listed?.age ?? false, `${guide.techniqueId} age`).toBe(age);
      expect(listed?.competition ?? false, `${guide.techniqueId} competition`).toBe(competition);
    }
  });
});

describe('forbidden techniques', () => {
  it('describe only what the guide sources support', () => {
    for (const tech of TECHNIQUES.filter((t) => t.isForbidden)) {
      // 금지 까닭(부상 위험)·「형에만 남아」는 출처가 없다(가이드 gaps). 강도관 정의는 「펴서 꺾는」
      expect(tech.description ?? '', tech.id).not.toMatch(/부상|비트|에만 남아/);
      expect(tech.description ?? '', tech.id).not.toMatch(/[—–]/);
    }
    expect(byId('ashi-garami')?.description).toContain('펴서 꺾는');
  });
});
