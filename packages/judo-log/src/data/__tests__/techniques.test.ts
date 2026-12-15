import { describe, expect, it } from 'vitest';
import { CATEGORY_ORDER, TECHNIQUES, byId, dropSiotBatchim, searchTechniques } from '../techniques';
import { createSeedCards } from '../seed-cards';
import { addDays } from '../../lib/date';

describe('통합 기술 DB', () => {
  it('49개, ID가 겹치지 않는다', () => {
    expect(TECHNIQUES).toHaveLength(49);
    expect(new Set(TECHNIQUES.map((t) => t.id)).size).toBe(49);
  });

  it('judo 사전 앱의 46개가 영상과 함께 다 있다', () => {
    expect(TECHNIQUES.filter((t) => t.videoId !== undefined)).toHaveLength(46);
  });

  it('judo-log에만 있던 3개도 있다(영상 없음)', () => {
    ['o-soto-otoshi', 'ko-soto-gake', 'sankaku-jime'].forEach((id) => {
      expect(byId(id), id).toBeDefined();
      expect(byId(id)?.videoId).toBeUndefined();
    });
  });

  it('누르기 탈출 영상 6개, 금지 기술 1개', () => {
    expect(TECHNIQUES.filter((t) => t.escapeVideoId !== undefined)).toHaveLength(6);
    expect(TECHNIQUES.filter((t) => t.isForbidden === true).map((t) => t.id)).toEqual(['ashi-garami']);
  });

  it('표준 단계는 사람이 확인한 9개에만 있고, 단계가 있으면 실수도 있다', () => {
    const withSteps = TECHNIQUES.filter((t) => t.steps.length > 0);
    expect(withSteps).toHaveLength(9);
    withSteps.forEach((t) => expect(t.mistakes.length, t.id).toBeGreaterThan(0));
    TECHNIQUES.filter((t) => t.steps.length === 0).forEach((t) => expect(t.mistakes, t.id).toEqual([]));
  });

  it('모든 필드가 채워져 있고 분류가 유효하다', () => {
    TECHNIQUES.forEach((t) => {
      expect(t.ko && t.kanji && t.jp && t.romaji, t.id).toBeTruthy();
      expect(CATEGORY_ORDER).toContain(t.category);
    });
  });

  it('데아시바라이는 모두걸기와 섞이지 않고, 이름 확인 메모가 달려 있다', () => {
    const de = byId('de-ashi-harai');
    const okuri = byId('okuri-ashi-harai');
    expect(de?.nameNote).toBeDefined();
    expect(de?.aliases).not.toContain('모두걸기');
    expect(okuri?.aliases.join()).not.toMatch(/데아시|出足/);
    expect(searchTechniques('모두걸기').map((t) => t.id)).toEqual(['okuri-ashi-harai']);
  });

  it('두 앱의 이름이 다른 기술은 양쪽 이름으로 다 찾아진다', () => {
    expect(searchTechniques('안아조르기').map((t) => t.id)).toContain('okuri-eri-jime');
    expect(searchTechniques('죽지걸어조르기').map((t) => t.id)).toContain('okuri-eri-jime');
  });
});

describe('검색: 한국어 · 별칭 · 일본어 · 로마자 · 한자', () => {
  it.each([
    ['허벅다리걸기', 'uchi-mata'],
    ['허벅다리후리기', 'uchi-mata'],
    ['우치마타', 'uchi-mata'],
    ['uchimata', 'uchi-mata'],
    ['Uchi-Mata', 'uchi-mata'],
    ['内股', 'uchi-mata'],
    ['안다리', 'o-uchi-gari'],
    ['osoto', 'o-soto-gari'],
    ['十字', 'ude-hishigi-juji-gatame'],
    ['토모에', 'tomoe-nage'],
  ])('%s → %s', (q, id) => {
    expect(searchTechniques(q).map((t) => t.id)).toContain(id);
  });

  it('이름이 검색어로 시작하는 기술을 앞에 둔다', () => {
    expect(searchTechniques('안다리')[0]?.id).toBe('o-uchi-gari');
  });

  it('빈 검색어는 빈 결과', () => {
    expect(searchTechniques('  ')).toEqual([]);
  });
});

describe('기본 카드', () => {
  it('기본 카드의 기술 ID가 모두 DB에 있다', () => {
    createSeedCards('2026-12-06', addDays)
      .filter((c) => c.techniqueId !== undefined)
      .forEach((c) => expect(byId(c.techniqueId ?? ''), c.id).toBeDefined());
  });

  it('기본 카드 문구에 반말이 남아 있지 않다', () => {
    createSeedCards('2026-12-06', addDays).forEach((c) => expect(c.front, c.id).not.toMatch(/해봐|떠올려봐|하지\?/));
  });
});

describe('사이시옷을 넣어 친 검색어(3차 써 보기 Z씨 결정 5)', () => {
  it('「안뒷축」으로도 안뒤축후리기가 찾아진다(띄어 쓰거나 끝까지 쳐도)', () => {
    expect(searchTechniques('안뒷축').map((t) => t.id)).toContain('ko-uchi-gari');
    expect(searchTechniques('안뒷축 후리기').map((t) => t.id)).toContain('ko-uchi-gari');
    expect(searchTechniques('안뒷축후리기').map((t) => t.id)[0]).toBe('ko-uchi-gari');
  });

  it('그대로 맞는 기술이 있으면 받침을 빼지 않는다', () => {
    expect(searchTechniques('안뒤축').map((t) => t.id)).toEqual(searchTechniques('안뒤축').map((t) => t.id));
    expect(searchTechniques('밭다리').length).toBeGreaterThan(0);
  });

  it('받침 ㅅ만 뺀다', () => {
    expect(dropSiotBatchim('안뒷축')).toBe('안뒤축');
    expect(dropSiotBatchim('뒷발 hiza')).toBe('뒤발 hiza');
    expect(dropSiotBatchim('밭다리')).toBe('밭다리');
  });

  it('받침을 빼도 맞는 게 없으면 빈 목록', () => {
    expect(searchTechniques('없는깃짓')).toEqual([]);
  });
});

