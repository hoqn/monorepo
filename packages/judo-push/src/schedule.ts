/**
 * 지금 보낼 차례인가. Cron이 15분마다(UTC :00 :15 :30 :45) 돈다.
 *
 * - 알림 시각은 15분 단위만 받는다(`validate.ts`). 시간대 오프셋이 :30·:45인 곳(인도·네팔 등)도 15분 배수라
 *   어느 시각이든 Cron 한 번이 정확히 그 창 안에 떨어진다.
 * - 창은 [알림 시각, +15분). Cron이 몇십 초 늦게 돌아도 들어간다.
 * - 같은 날 두 번 보내지 않게 그 시간대의 날짜(`lastSent`)를 적어 둔다.
 * - 당일(day): 오늘이 수련 요일. 전날(eve): 내일이 수련 요일.
 */

export type Timing = 'day' | 'eve';

export interface Schedule {
  /** 0(일)~6(토) */
  weekdays: number[];
  /** 'HH:MM' 로컬 시각 */
  time: string;
  timing: Timing;
  /** IANA 시간대 */
  timeZone: string;
  /** 마지막으로 보낸 날(그 시간대 기준 'YYYY-MM-DD') */
  lastSent?: string | null;
}

export const WINDOW_MINUTES = 15;

export interface LocalNow {
  date: string;
  weekday: number;
  /** 0시부터 분 */
  minutes: number;
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function localNow(now: Date, timeZone: string): LocalNow {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const hour = Number(get('hour')) % 24;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    weekday: WEEKDAY_INDEX[get('weekday')] ?? 0,
    minutes: hour * 60 + Number(get('minute')),
  };
}

export function timeToMinutes(time: string): number {
  const [h = '0', m = '0'] = time.split(':');
  return Number(h) * 60 + Number(m);
}

/** 보낼 차례면 그 시간대의 오늘 날짜(`lastSent`에 적을 값), 아니면 null */
export function dueDate(schedule: Schedule, now: Date): string | null {
  if (schedule.weekdays.length === 0) return null;
  const local = localNow(now, schedule.timeZone);
  const target = timeToMinutes(schedule.time);
  if (local.minutes < target || local.minutes >= target + WINDOW_MINUTES) return null;
  if (schedule.lastSent === local.date) return null;
  const trainingWeekday = schedule.timing === 'day' ? local.weekday : (local.weekday + 1) % 7;
  return schedule.weekdays.includes(trainingWeekday) ? local.date : null;
}
