import { describe, expect, it } from 'vitest';
import { suggestNextForPlaylist } from '../lib/combo-suggestions';
import { GUIDE_FILE } from '../data/technique-guides';
import { TECHNIQUES, byId } from '../data/techniques';

/** 데이터에 실린 검증 연결을 「from>to」 문자열 집합으로 */
const VERIFIED = new Set<string>();
for (const g of GUIDE_FILE.guides) {
  for (const c of g.combinations) {
    if (c.direction === 'to') VERIFIED.add(`${g.techniqueId}>${c.toTechniqueId}`);
    else VERIFIED.add(`${c.toTechniqueId}>${g.techniqueId}`);
  }
}
const isVerified = (a: string, b: string) => VERIFIED.has(`${a}>${b}`) || VERIFIED.has(`${b}>${a}`);

describe('suggestNextForPlaylist', () => {
  it('returns [] for an empty playlist', () => {
    expect(suggestNextForPlaylist([])).toEqual([]);
  });

  it.each(['o-uchi-gari', 'ko-uchi-gari', 'seoi-nage', 'kesa-gatame'])(
    'suggests only verified, existing, not-yet-added techniques for %s',
    (id) => {
      const out = suggestNextForPlaylist([id]);
      expect(out.length).toBeGreaterThan(0);
      for (const s of out) {
        expect(byId(s.techniqueId)).toBeDefined();
        expect(s.techniqueId).not.toBe(id);
        expect(s.fromTechniqueId).toBe(id);
        expect(isVerified(s.fromTechniqueId, s.techniqueId)).toBe(true);
        expect(s.how.length).toBeGreaterThan(0);
        if (s.relation === 'next') expect(VERIFIED.has(`${id}>${s.techniqueId}`)).toBe(true);
      }
    },
  );

  it('prioritizes forward edges from the last technique', () => {
    const out = suggestNextForPlaylist(['o-uchi-gari']);
    const ids = out.map((s) => s.techniqueId);
    expect(ids).toEqual(expect.arrayContaining(['o-soto-gari', 'seoi-nage', 'tai-otoshi']));
    expect(out.slice(0, 3).every((s) => s.relation === 'next')).toBe(true);
  });

  it('has no duplicates and respects limit', () => {
    for (const limit of [1, 2, 4, 10]) {
      const out = suggestNextForPlaylist(['tsurikomi-goshi', 'o-uchi-gari'], limit);
      expect(out.length).toBeLessThanOrEqual(limit);
      expect(new Set(out.map((s) => s.techniqueId)).size).toBe(out.length);
    }
    expect(suggestNextForPlaylist(['o-uchi-gari'], 0)).toEqual([]);
  });

  it('excludes added techniques and shifts to the new last technique', () => {
    const first = suggestNextForPlaylist(['o-uchi-gari']);
    const pick = first.find((s) => s.techniqueId === 'o-soto-gari');
    expect(pick).toBeDefined();
    const next = suggestNextForPlaylist(['o-uchi-gari', 'o-soto-gari']);
    expect(next.map((s) => s.techniqueId)).not.toContain('o-soto-gari');
    expect(next.map((s) => s.techniqueId)).not.toContain('o-uchi-gari');
    expect(next[0]).toMatchObject({
      techniqueId: 'kesa-gatame',
      fromTechniqueId: 'o-soto-gari',
      relation: 'next',
    });
    for (const s of next) expect(isVerified(s.fromTechniqueId, s.techniqueId)).toBe(true);
  });

  it('returns [] for techniques without any verified combination edge', () => {
    const linked = new Set([...VERIFIED].flatMap((k) => k.split('>')));
    const isolated = TECHNIQUES.filter((t) => !linked.has(t.id)).slice(0, 5);
    expect(isolated.length).toBeGreaterThan(0);
    for (const t of isolated) expect(suggestNextForPlaylist([t.id])).toEqual([]);
    expect(suggestNextForPlaylist(['not-a-technique'])).toEqual([]);
  });

  // 9판: 문부과학성 지도 자료·고교 해설·영국유도협회 급 심사 기준으로 새로 이어진 기술
  it.each([
    'uki-goshi',
    'o-goshi',
    'harai-goshi',
    'hiza-guruma',
    'de-ashi-harai',
    'okuri-ashi-harai',
    'ippon-seoi-nage',
    'o-soto-otoshi',
    'kuzure-kesa-gatame',
    'kata-gatame',
    'tate-shiho-gatame',
    'okuri-eri-jime',
    'ude-garami',
    'ude-hishigi-juji-gatame',
  ])('newly connected %s gets only verified suggestions', (id) => {
    const out = suggestNextForPlaylist([id]);
    expect(out.length).toBeGreaterThan(0);
    for (const s of out) {
      expect(byId(s.techniqueId)?.isForbidden).not.toBe(true);
      expect(s.fromTechniqueId).toBe(id);
      expect(isVerified(s.fromTechniqueId, s.techniqueId)).toBe(true);
      if (s.relation === 'next') expect(VERIFIED.has(`${id}>${s.techniqueId}`)).toBe(true);
    }
  });

  it('follows the new throw-to-throw and throw-to-hold edges forward', () => {
    const next = (id: string) =>
      suggestNextForPlaylist([id], 10)
        .filter((s) => s.relation === 'next')
        .map((s) => s.techniqueId);
    expect(next('hiza-guruma')).toEqual(expect.arrayContaining(['o-soto-gari', 'de-ashi-harai']));
    expect(next('ippon-seoi-nage')).toEqual(
      expect.arrayContaining(['ko-uchi-gari', 'kami-shiho-gatame', 'ude-hishigi-juji-gatame']),
    );
    expect(next('o-goshi')).toEqual(['kesa-gatame']);
    expect(next('kuzure-kesa-gatame')).toEqual(['ude-garami']);
    expect(next('okuri-eri-jime')).toEqual(['ude-hishigi-juji-gatame']);
  });

  it('keeps the first hold-to-hold edge from kesa-gatame and adds the new ones after it', () => {
    const out = suggestNextForPlaylist(['kesa-gatame']);
    expect(out[0]).toMatchObject({ techniqueId: 'yoko-shiho-gatame', relation: 'next' });
    expect(out.map((s) => s.techniqueId)).toEqual(
      expect.arrayContaining(['kata-gatame', 'okuri-eri-jime']),
    );
  });

  it('offers incoming edges as links for a technique with no outgoing edge', () => {
    const out = suggestNextForPlaylist(['harai-goshi']);
    expect(out.map((s) => s.techniqueId)).toEqual(
      expect.arrayContaining(['o-soto-gari', 'tsurikomi-goshi']),
    );
    expect(out.every((s) => s.relation === 'link')).toBe(true);
  });

  it('never shows raw hanja in parentheses', () => {
    for (const t of TECHNIQUES) {
      for (const s of suggestNextForPlaylist([t.id])) {
        expect(s.how).not.toMatch(/[(（][^()（）]*[一-鿿぀-ヿ][^()（）]*[)）]/);
      }
    }
  });
});
