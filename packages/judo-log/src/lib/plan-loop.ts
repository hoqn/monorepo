import type { AppState, Session } from '../types';
import { upsertPlanCheck, type PlanAnswer } from './plan';
import type { DateString } from './date';
import { clearRestWeekOf, isFirstBack } from './rhythm';

/**
 * 회고 연결(U4)의 상태 바꾸기. `use-app-state`가 그대로 부르고, 테스트가 기록 → 판정 → 제안을 끝에서 끝까지 잇는다.
 * 계획 회고(PlanCheck)는 수련 기록과 따로 두고 `sessionId`로 잇는다(설계 10-1).
 */

export interface PlanAnswerInput extends PlanAnswer {
  planId: string;
}

/**
 * 빠른 기록 저장. 계획 칩을 골랐으면 그 수련의 회고도 함께 남긴다(탈의실 칩 하나로 루프가 닫힌다).
 * 기술도 이름 없는 메모도 없는 기록(다녀온 것만)은 정리할 것이 없어 오늘 정리한 것으로 둔다(스펙 3). Dock에 「정리하기」가 안 뜬다.
 * 복귀 첫 기록이면 `isReturn`을 붙이고(`isFirstBack`, 쉬는 주였어도), 그 주가 쉬는 주였으면 저절로 간 주가 된다(스펙 4).
 */
export function logSessionState(
  prev: AppState,
  input: Session,
  answer: PlanAnswerInput | null,
  checkId: string,
  today: DateString = input.date,
): AppState {
  const isEmpty = input.techniqueIds.length === 0 && input.unknownNotes.length === 0;
  const isReturn = isFirstBack(
    prev.sessions.map((s) => s.date),
    input.date,
  );
  const session: Session = {
    ...input,
    ...(isEmpty && input.organizedAt === undefined ? { organizedAt: today } : {}),
    ...(isReturn ? { isReturn: true as const } : {}),
  };
  const reps = { ...prev.reps };
  session.techniqueIds.forEach((id) => {
    reps[id] = (reps[id] ?? 0) + 1;
  });
  const planChecks =
    answer === null
      ? prev.planChecks
      : upsertPlanCheck(
          prev.planChecks,
          { id: checkId, planId: answer.planId, sessionId: session.id, date: session.date, editedIn: 'quick-log' },
          { reach: answer.reach, blankMoments: answer.blankMoments },
        );
  return { ...prev, sessions: [...prev.sessions, session], reps, planChecks, restWeeks: clearRestWeekOf(prev.restWeeks, session.date) };
}

/** 정리 RP 「계획 돌아보기」. 탈의실 답을 고치거나, 건너뛴 회고를 처음 받는다. null이면 그 수련의 회고를 지운다 */
export function reflectState(
  prev: AppState,
  target: { planId: string; sessionId: string; date: string },
  answer: PlanAnswer | null,
  checkId: string,
): AppState {
  return {
    ...prev,
    planChecks: upsertPlanCheck(prev.planChecks, { id: checkId, ...target, editedIn: 'reflection' }, answer),
  };
}
