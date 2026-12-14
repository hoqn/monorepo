import type { AppState } from '../types';
import type { DateString } from './date';

/**
 * 첫 주 흐름(스펙 8-4). 온보딩 화면 없이 「이번 주」 맨 위 카드와 Dock 문구만 단계에 따라 바뀐다.
 *
 * | 단계 | 조건 | 이번 주 맨 위 | Dock |
 * | first | 기록 0개 | 「처음이에요」 카드, 할 일 줄 없이 요일 줄만 | 첫 기록 남기기 · 30초 |
 * | logged | 첫 주를 이 흐름으로 시작했고(`firstLogDate`) 정리한 기록이 아직 없다 | 없음(계획 카드는 아직) | 지금 규칙(정리하기) |
 * | regular | 그 밖 | 지금 그대로 | 지금 그대로 |
 *
 * 기존 사용자(기록이 하나라도 있고 `firstLogDate`가 없는 저장값)는 늘 regular라 화면이 바뀌지 않는다.
 * 다녀온 것만 남긴 기록은 저장할 때 정리한 것으로 두므로(스펙 3) 곧바로 regular다.
 */
export type FirstWeekStage = 'first' | 'logged' | 'regular';

export function firstWeekStage(state: Pick<AppState, 'sessions' | 'firstLogDate'>): FirstWeekStage {
  if (state.sessions.length === 0) return 'first';
  if (state.firstLogDate !== undefined && state.sessions.every((s) => s.organizedAt === undefined)) return 'logged';
  return 'regular';
}

/**
 * 기본 카드(`isSeed`)를 복습에 낼지. 첫 기록 다음 날부터(정할 것 2). 기록이 없으면 내지 않는다:
 * 첫 Dock이 「복습 10장」이면 앱이 퀴즈로 읽힌다. 기본기는 기술 화면에서 늘 볼 수 있다.
 * `firstLogDate`가 없는 기존 사용자는 기록이 있으면 지금처럼 낸다.
 */
export function seedsAllowed(state: Pick<AppState, 'sessions' | 'firstLogDate'>, today: DateString): boolean {
  if (state.sessions.length === 0) return false;
  return state.firstLogDate === undefined || state.firstLogDate < today;
}

/** 처음 연 사람의 Dock 주 버튼 */
export const FIRST_LOG_LABEL = '첫 기록 남기기 · 30초';
