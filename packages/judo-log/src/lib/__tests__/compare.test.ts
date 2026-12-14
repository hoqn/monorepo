import { describe, expect, it } from 'vitest';
import { CONFUSABLES } from '../../data/confusables';
import { guideFor } from '../../data/technique-guides';
import { byId } from '../../data/techniques';
import { NO_DIFFERENCE, NO_DIFFERENCE_WITH_ROWS, compareLayout, missingNote, noDifferenceNote } from '../compare';

// 기술 찾아보기 2차 2: 비교 줄은 출처 있는 기술이 둘 이상일 때만, 없는 기술은 아래 한 줄
describe('compareLayout', () => {
  const has = (set: string[]) => (id: string) => set.includes(id);

  it('출처 있는 기술이 둘 이상이면 그 기술들만 줄에 넣는다', () => {
    expect(compareLayout(['a', 'b', 'c'], has(['a', 'c']))).toEqual({ rowIds: ['a', 'c'], missingIds: ['b'] });
  });

  it('하나뿐이면 비교 줄을 보이지 않는다', () => {
    expect(compareLayout(['a', 'b', 'c'], has(['b']))).toEqual({ rowIds: [], missingIds: ['a', 'c'] });
  });

  it('모두 있으면 아래 한 줄이 없다', () => {
    expect(compareLayout(['a', 'b'], has(['a', 'b']))).toEqual({ rowIds: ['a', 'b'], missingIds: [] });
    expect(missingNote([])).toBeNull();
  });
});

describe('missingNote', () => {
  it('이름을 「 · 」로 잇고 마지막 이름에 조사를 맞춘다', () => {
    expect(missingNote(['한팔업어치기', '업어떨어뜨리기'])).toBe('한팔업어치기 · 업어떨어뜨리기는 아직 자세한 설명이 없어요');
    expect(missingNote(['허리후리기'])).toBe('허리후리기는 아직 자세한 설명이 없어요');
    expect(missingNote(['안다리걸기'])).toBe('안다리걸기는 아직 자세한 설명이 없어요');
    expect(missingNote(['모두걸기'])).toBe('모두걸기는 아직 자세한 설명이 없어요');
    expect(missingNote(['배대뒤치기'])).toBe('배대뒤치기는 아직 자세한 설명이 없어요');
    expect(missingNote(['업어치기'])).toBe('업어치기는 아직 자세한 설명이 없어요');
    expect(missingNote(['허벅다리걸기 · 안뒤축후리기'])).toBe('허벅다리걸기 · 안뒤축후리기는 아직 자세한 설명이 없어요');
    expect(missingNote(['발목받치기'])).toBe('발목받치기는 아직 자세한 설명이 없어요');
    expect(missingNote(['배대뒤치기', '모두걸기'])).toBe('배대뒤치기 · 모두걸기는 아직 자세한 설명이 없어요');
  });
});

describe('지금 데이터', () => {
  it('모든 묶음이 규칙대로 나뉜다(줄의 기술은 모두 가이드가 있다)', () => {
    for (const group of CONFUSABLES) {
      const ids = group.ids;
      const { rowIds, missingIds } = compareLayout(ids, (id) => guideFor(id) !== undefined);
      expect(rowIds.every((id) => guideFor(id) !== undefined)).toBe(true);
      expect(missingIds.every((id) => guideFor(id) === undefined && byId(id) !== undefined)).toBe(true);
    }
  });
});

describe('noDifferenceNote(차이 문장이 없을 때, 3차 써 보기 Z씨 결정 A)', () => {
  it('비교 줄에 두 기술 이상이 채워져 있으면 아래 칸을 보라고 한다', () => {
    expect(noDifferenceNote(['o-uchi-gari', 'ko-uchi-gari'])).toBe('아래 칸을 나란히 비교해 보세요. 더 궁금하면 사범님께 물어봐요.');
    expect(noDifferenceNote(['a', 'b', 'c'])).toBe(NO_DIFFERENCE_WITH_ROWS);
  });

  it('비교 줄이 비어 있으면 지금 문구 그대로', () => {
    expect(noDifferenceNote([])).toBe('출처에서 확인한 차이가 아직 없어요. 사범님께 물어봐요.');
    expect(noDifferenceNote([])).toBe(NO_DIFFERENCE);
  });
});
