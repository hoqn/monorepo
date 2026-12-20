import { addDays, weekdayOf, type DateString } from './date';
import { isRestWeek } from './rhythm';

/**
 * 「도장 가는 날」 카드(서버 없는 질문 알림 1단계). 홈 맨 위에 「오늘 도장 가는 날 · 사범님께 물을 것 N개」.
 * 시각 맞춘 진짜 알림(Web Push)은 서버가 생기면 2단계에서. 그 전에는 앱을 열었을 때만 보인다.
 *
 * 보이는 때
 * - 오늘이 수련 요일이고, 오늘 기록이 아직 없다(다녀왔으면 그날 할 일은 「답 들었어요」다. 물을 것 묶음이 그대로 펼쳐져 있다)
 * - 아니면 저녁 `EVE_HOUR`시 이후이고 내일이 수련 요일이다(「내일 도장 가는 날」)
 * - 쉬는 주에는 그 주 수련일을 묻지 않는다(쉬는 주 규칙, 스펙 4)
 * - 그날 「닫기」를 눌렀으면 그날은 다시 안 보인다(`DOJO_DAY_DISMISS_KEY`에 그날 날짜)
 *
 * 순수 함수는 테스트로 묶는다(`__tests__/dojo-day.test.ts`).
 */

/** 전날 저녁 이 시각(로컬 0~23시)부터 「내일 도장 가는 날」 */
export const EVE_HOUR = 18;

/** 「닫기」를 누른 날 'YYYY-MM-DD'. 앱 상태(백업)에 넣지 않는다: 그날 하루만 쓰는 화면 값이라서 */
export const DOJO_DAY_DISMISS_KEY = 'judo-log:dojo-day-dismissed';

export type DojoDayKind = 'today' | 'tomorrow';

export interface DojoDayInput {
  today: DateString;
  /** 지금 시각(로컬 0~23) */
  hour: number;
  trainingWeekdays: readonly number[];
  sessionDates: DateString[];
  restWeeks: DateString[];
}

const isTrainingDay = (date: DateString, weekdays: readonly number[]) => weekdays.includes(weekdayOf(date));

/** 카드를 띄울 날이면 오늘/내일, 아니면 null. 「닫기」는 보지 않는다(`isDismissedOn`) */
export function dojoDayOf({ today, hour, trainingWeekdays, sessionDates, restWeeks }: DojoDayInput): DojoDayKind | null {
  if (trainingWeekdays.length === 0) return null;
  if (
    isTrainingDay(today, trainingWeekdays) &&
    !sessionDates.includes(today) &&
    !isRestWeek(sessionDates, restWeeks, today)
  ) {
    return 'today';
  }
  const tomorrow = addDays(today, 1);
  if (hour >= EVE_HOUR && isTrainingDay(tomorrow, trainingWeekdays) && !isRestWeek(sessionDates, restWeeks, tomorrow)) {
    return 'tomorrow';
  }
  return null;
}

/**
 * 물을 것 묶음을 펼쳐 둘 날: 수련일(가는 길에 볼 것)과 그다음 날(답을 「답 들었어요」로 뺄 것). 디자인 라운드 6, 3-1.
 * (전에는 `ThisWeek` 안에 있었다. 카드와 같은 요일 규칙이라 여기로 모았다)
 */
export function isQuestionDay(today: DateString, trainingWeekdays: readonly number[]): boolean {
  return isTrainingDay(today, trainingWeekdays) || isTrainingDay(addDays(today, -1), trainingWeekdays);
}

/** 카드 문구. 물을 것이 없으면 제목만 두고 「물어볼 것 적어 두기」로 적기 시트를 연다 */
export function dojoDayCopy(kind: DojoDayKind, openCount: number): { label: string; description: string } {
  const day = kind === 'today' ? '오늘 도장 가는 날' : '내일 도장 가는 날';
  if (openCount === 0) return { label: day, description: '물어볼 것 적어 두기' };
  return {
    label: `${day} · 사범님께 물을 것 ${openCount}개`,
    description: kind === 'today' ? '가는 길에 한 번 읽어 봐요' : '자기 전에 한 번 읽어 봐요',
  };
}

type DayStore = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): DayStore | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** 그날 「닫기」를 눌렀는가. 저장소를 못 읽으면(프라이빗 모드 등) 안 닫은 것으로 본다 */
export function isDismissedOn(today: DateString, store: DayStore | null = defaultStore()): boolean {
  try {
    return store?.getItem(DOJO_DAY_DISMISS_KEY) === today;
  } catch {
    return false;
  }
}

/** 「닫기」: 그날 날짜를 적는다. 못 적어도 앱은 그대로(그 화면에서는 부르는 쪽 상태로 닫힌다) */
export function dismissOn(today: DateString, store: DayStore | null = defaultStore()): void {
  try {
    store?.setItem(DOJO_DAY_DISMISS_KEY, today);
  } catch {
    // 저장소가 막혀 있으면 다음에 열 때 다시 보인다
  }
}
