import { describe, expect, it } from 'vitest';
import {
  DOJO_DAY_DISMISS_KEY,
  EVE_HOUR,
  dismissOn,
  dojoDayCopy,
  dojoDayOf,
  isDismissedOn,
  type DojoDayInput,
} from '../dojo-day';
import { mirrorOpenQuestionCount } from '../question-mirror';

// 2026-12-15 화요일, 2026-12-16 수요일, 2026-12-17 목요일. 수련 요일은 화(2)·목(4)
const TUE = '2026-12-15';
const WED = '2026-12-16';
const THU = '2026-12-17';
const base: DojoDayInput = { today: TUE, hour: 9, trainingWeekdays: [2, 4], sessionDates: [], restWeeks: [] };
const at = (over: Partial<DojoDayInput>) => dojoDayOf({ ...base, ...over });

describe('도장 가는 날 카드: 요일', () => {
  it('수련 요일 당일이면 아침이든 밤이든 「오늘」', () => {
    expect(at({ hour: 0 })).toBe('today');
    expect(at({ hour: 9 })).toBe('today');
    expect(at({ hour: 23 })).toBe('today');
    expect(at({ today: THU })).toBe('today');
  });

  it('수련 요일이 아닌 날 낮에는 없다', () => {
    expect(at({ today: WED, hour: 9 })).toBeNull();
    expect(at({ today: WED, hour: EVE_HOUR - 1 })).toBeNull();
  });

  it('요일을 정하지 않았으면 없다', () => {
    expect(at({ trainingWeekdays: [] })).toBeNull();
    expect(at({ trainingWeekdays: [], hour: 20 })).toBeNull();
  });

  it('오늘 이미 기록을 남겼으면(다녀왔으면) 「오늘」 카드는 없다', () => {
    expect(at({ sessionDates: [TUE] })).toBeNull();
  });

  it('쉬는 주에는 없다. 그 주에 기록이 있으면 쉬는 주가 아니다', () => {
    expect(at({ restWeeks: ['2026-12-14'] })).toBeNull();
    expect(at({ today: WED, restWeeks: ['2026-12-14'], hour: 20 })).toBeNull();
  });
});

describe('도장 가는 날 카드: 전날 저녁', () => {
  it(`내일이 수련일이고 ${EVE_HOUR}시부터 「내일」`, () => {
    expect(at({ today: WED, hour: EVE_HOUR })).toBe('tomorrow');
    expect(at({ today: WED, hour: 23 })).toBe('tomorrow');
  });

  it('일요일 저녁 → 월요일 수련(다음 주로 넘어가도)', () => {
    expect(at({ today: '2026-12-20', hour: 19, trainingWeekdays: [1] })).toBe('tomorrow');
  });

  it('다음 주가 쉬는 주면 일요일 저녁에도 없다', () => {
    expect(at({ today: '2026-12-20', hour: 19, trainingWeekdays: [1], restWeeks: ['2026-12-21'] })).toBeNull();
  });

  it('오늘도 내일도 수련일: 오늘 아직 안 갔으면 「오늘」, 다녀왔으면 저녁에도 없다(8차 써 보기 2)', () => {
    const daily = { trainingWeekdays: [0, 1, 2, 3, 4, 5, 6] };
    expect(at({ ...daily, hour: 20 })).toBe('today');
    expect(at({ ...daily, hour: 20, sessionDates: [TUE] })).toBeNull();
    expect(at({ ...daily, hour: 10, sessionDates: [TUE] })).toBeNull();
  });

  it('수련 요일이 아닌 날 다녀온 기록을 남겼으면 전날 저녁 카드도 없다(8차 써 보기 2: 일요일에 다녀왔는데 「내일 도장」)', () => {
    expect(at({ today: '2026-12-20', hour: 23, trainingWeekdays: [1, 4] })).toBe('tomorrow');
    expect(at({ today: '2026-12-20', hour: 23, trainingWeekdays: [1, 4], sessionDates: ['2026-12-20'] })).toBeNull();
    // 어제 기록은 상관없다
    expect(at({ today: '2026-12-20', hour: 23, trainingWeekdays: [1, 4], sessionDates: ['2026-12-19'] })).toBe('tomorrow');
  });
});

describe('도장 가는 날 카드: 문구', () => {
  it('물을 것이 있으면 개수, 없으면 「물어볼 것 적어 두기」', () => {
    expect(dojoDayCopy('today', 3).label).toBe('오늘 도장 가는 날 · 사범님께 물을 것 3개');
    expect(dojoDayCopy('tomorrow', 1).label).toBe('내일 도장 가는 날 · 사범님께 물을 것 1개');
    expect(dojoDayCopy('today', 0)).toEqual({ label: '오늘 도장 가는 날', description: '물어볼 것 적어 두기' });
    expect(dojoDayCopy('tomorrow', 0).label).toBe('내일 도장 가는 날');
  });
});

describe('도장 가는 날 카드: 닫기', () => {
  class MemoryStorage {
    data = new Map<string, string>();
    getItem(key: string) {
      return this.data.get(key) ?? null;
    }
    setItem(key: string, value: string) {
      this.data.set(key, value);
    }
  }

  it('닫은 날은 다시 안 보이고, 다음 날에는 다시 보인다', () => {
    const store = new MemoryStorage();
    expect(isDismissedOn(TUE, store)).toBe(false);
    dismissOn(TUE, store);
    expect(store.data.get(DOJO_DAY_DISMISS_KEY)).toBe(TUE);
    expect(isDismissedOn(TUE, store)).toBe(true);
    expect(isDismissedOn(WED, store)).toBe(false);
  });

  it('저장소가 없거나 막혀 있어도 던지지 않는다', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(isDismissedOn(TUE, null)).toBe(false);
    expect(isDismissedOn(TUE, broken)).toBe(false);
    expect(() => dismissOn(TUE, broken)).not.toThrow();
    expect(() => dismissOn(TUE, null)).not.toThrow();
  });
});

describe('물을 것 수 IndexedDB 미러', () => {
  it('IndexedDB가 없으면 false로 끝나고 던지지 않는다', async () => {
    await expect(mirrorOpenQuestionCount(2)).resolves.toBe(false);
  });
});
