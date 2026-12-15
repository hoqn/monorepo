import type { Session } from '../types';
import { addDays, diffDays, startOfWeek, type DateString } from './date';

/**
 * 최근 8주 리듬 · 쉬는 주 · 복귀(스펙 4). 모두 순수 함수이고 저장하지 않는다(볼 때마다 계산한다).
 *
 * 주는 월요일부터. 기록(출석만 남긴 것 포함)이 하나라도 있으면 간 주다. 쉬는 주(`restWeeks`, 그 주 월요일)는
 * 리듬에서 빼고 그만큼 앞 주를 본다. 기록이 있는 주는 쉬는 주로 표시돼 있어도 간 주다.
 * 「연속」·「달성」·「놓친」·「%」는 쓰지 않는다.
 */

/** 리듬이 보는 주 수 */
export const RHYTHM_WEEKS = 8;
/** 마지막으로 간 주 다음부터 지난주까지 기록 없는 주가 이만큼이면 복귀(쉬는 주도 센다) */
export const RETURN_GAP_WEEKS = 2;
/** 복귀 중과 복귀한 주의 하루 복습 상한(계획 심상 카드 포함) */
export const RETURN_LIMIT = 5;

export interface RhythmWeek {
  /** 그 주 월요일 */
  monday: DateString;
  went: boolean;
  /** 쉬는 주(기록이 없을 때만) */
  isRest: boolean;
}

export interface Rhythm {
  /** 시트에 보일 주(오래된 것부터). 쉬는 주도 「쉼」으로 들어 있다 */
  weeks: RhythmWeek[];
  /** 간 주 수 */
  went: number;
  /** 센 주 수(쉬는 주 제외). `RHYTHM_WEEKS`에 닿았으면 「최근 8주 중」 */
  counted: number;
  isFull: boolean;
}

const mondaysOf = (dates: DateString[]) => new Set(dates.map(startOfWeek));

/**
 * 리듬. 기록이 없으면 null.
 * - 이번 주는 다녀온 뒤부터 센다(안 그러면 월요일마다 숫자가 하나 줄어 보인다)
 * - 첫 기록보다 앞 주는 세지 않는다
 */
export function rhythmOf(sessionDates: DateString[], restWeeks: DateString[], today: DateString): Rhythm | null {
  if (sessionDates.length === 0) return null;
  const went = mondaysOf(sessionDates);
  const rest = new Set(restWeeks);
  const first = startOfWeek([...sessionDates].sort()[0]!);
  const thisMonday = startOfWeek(today);
  const weeks: RhythmWeek[] = [];
  let counted = 0;
  for (let m = went.has(thisMonday) ? thisMonday : addDays(thisMonday, -7); m >= first && counted < RHYTHM_WEEKS; m = addDays(m, -7)) {
    const isWent = went.has(m);
    const isRest = !isWent && rest.has(m);
    weeks.unshift({ monday: m, went: isWent, isRest });
    if (!isRest) counted += 1;
  }
  return { weeks, went: weeks.filter((w) => w.went).length, counted, isFull: counted >= RHYTHM_WEEKS };
}

/**
 * `date`가 속한 주 앞에서, 마지막으로 간 주 다음부터 바로 앞 주까지 기록 없는 주 수(쉬는 주도 센다).
 * `date`보다 앞선 기록만 본다. 앞선 기록이 없으면 null(첫 기록 전에는 복귀가 아니다).
 */
export function missedWeeks(sessionDates: DateString[], date: DateString): number | null {
  const earlier = sessionDates.filter((d) => d < date);
  if (earlier.length === 0) return null;
  const last = startOfWeek(earlier.sort().at(-1)!);
  return Math.max(0, diffDays(last, startOfWeek(date)) / 7 - 1);
}

/**
 * 이 날짜의 새 기록이 복귀 첫 기록인가(`Session.isReturn`). 그보다 앞선 기록만 본다.
 * 화면용 `isReturnMode`와 달리 이번 주가 쉬는 주인지는 보지 않는다: 쉬는 주로 둔 채 다녀와도 복귀 첫 수련이다.
 */
export function isFirstBack(sessionDates: DateString[], date: DateString): boolean {
  const missed = missedWeeks(sessionDates, date);
  return missed !== null && missed >= RETURN_GAP_WEEKS;
}

/** 이번 주가 쉬는 주인가. 이번 주에 기록이 있으면 아니다(다녀오면 저절로 간 주가 된다) */
export function isRestWeek(sessionDates: DateString[], restWeeks: DateString[], today: DateString): boolean {
  const monday = startOfWeek(today);
  return restWeeks.includes(monday) && !mondaysOf(sessionDates).has(monday);
}

/**
 * 복귀 화면인가: 이번 주 기록이 없고, 쉬는 주가 아니며, 그 앞이 `RETURN_GAP_WEEKS`주 이상 비었다.
 * 다녀온 기록을 남기면 저절로 끝난다. 지난 주를 쉬는 주로 바꿔도 풀리지 않는다.
 */
export function isReturnMode(sessionDates: DateString[], restWeeks: DateString[], today: DateString): boolean {
  const monday = startOfWeek(today);
  if (isRestWeek(sessionDates, restWeeks, today) || mondaysOf(sessionDates).has(monday)) return false;
  return isFirstBack(sessionDates, monday);
}

/** 복귀한 주(그 주 일요일까지)인가. 복습은 그 주 내내 가볍게(`RETURN_LIMIT`) */
export function isReturnWeek(sessions: Session[], today: DateString): boolean {
  const monday = startOfWeek(today);
  return sessions.some((s) => s.isReturn === true && startOfWeek(s.date) === monday);
}

/**
 * 이번 주 카드로 올라오는 리듬 줄: 지난주 하나만 비었고(쉬는 주 아님) 이번 주에 아직 안 갔으며 복귀가 아닐 때.
 * 쉬는 주로 둘지 정하기 가장 좋은 때다.
 */
export function isLastWeekOpen(sessionDates: DateString[], restWeeks: DateString[], today: DateString): boolean {
  const monday = startOfWeek(today);
  const lastMonday = addDays(monday, -7);
  const went = mondaysOf(sessionDates);
  if (went.has(monday) || went.has(lastMonday) || restWeeks.includes(lastMonday)) return false;
  if (isRestWeek(sessionDates, restWeeks, today) || isReturnMode(sessionDates, restWeeks, today)) return false;
  return sessionDates.some((d) => d < lastMonday);
}

/** 리듬 자리 문구. 복귀 중이면 숫자 대신 「쉬는 주 정하기」, 기록이 없으면 null */
export function rhythmLabel(rhythm: Rhythm | null, isReturn: boolean): string | null {
  if (isReturn) return '쉬는 주 정하기';
  if (rhythm === null) return null;
  return rhythm.isFull
    ? `도장 간 주 · 최근 ${RHYTHM_WEEKS}주 중 ${rhythm.went}주`
    : `도장 간 주 · 지금까지 ${rhythm.went}주`;
}

/**
 * 리듬 줄을 눌러 시트를 열 만한가(S씨 써 보기 9). 복귀 중이거나, 쉬는 주로 정할 주가 있거나, 시트에 두 주 이상 보일 때.
 * 처음 기록한 주(「지금까지 1주」)는 시트에 그 주 하나뿐이라 열 것이 없다. 그때 홈은 누를 수 없는 보조 글자로 둔다
 */
export function canOpenRhythm(rhythm: Rhythm | null, isReturn: boolean, candidates: readonly DateString[]): boolean {
  if (isReturn) return true;
  if (rhythm === null) return false;
  return candidates.length > 0 || rhythm.weeks.length > 1;
}

/** 쉬는 주로 정할 수 있는 주: 이번 주와 기록 없는 지난 주(첫 기록 주부터, 리듬이 보는 범위). 최근 것부터 */
export function restCandidates(sessionDates: DateString[], restWeeks: DateString[], today: DateString): DateString[] {
  const monday = startOfWeek(today);
  const went = mondaysOf(sessionDates);
  const rhythm = rhythmOf(sessionDates, restWeeks, today);
  const past = (rhythm?.weeks ?? []).filter((w) => !w.went && w.monday < monday).map((w) => w.monday);
  return [...(went.has(monday) ? [] : [monday]), ...past.reverse()];
}

/** 쉬는 주 켜고 끄기. 기록이 있는 주와 다음 주는 정하지 않는다 */
export function toggleRestWeek(
  restWeeks: DateString[],
  monday: DateString,
  isOn: boolean,
  sessionDates: DateString[],
  today: DateString,
): DateString[] {
  if (isOn && (monday > startOfWeek(today) || mondaysOf(sessionDates).has(monday))) return restWeeks;
  const rest = restWeeks.filter((w) => w !== monday);
  return isOn ? [...rest, monday].sort() : rest;
}

/** 기록을 남기면 그 주는 저절로 간 주가 된다: 쉬는 주에서 뺀다 */
export function clearRestWeekOf(restWeeks: DateString[], date: DateString): DateString[] {
  const monday = startOfWeek(date);
  return restWeeks.includes(monday) ? restWeeks.filter((w) => w !== monday) : restWeeks;
}
