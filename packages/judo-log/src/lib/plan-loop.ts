import type { AppState, PlanCheck, Session, SparringPlan } from '../types';
import { answerFor, asksPlanAnswer, planForSession, upsertPlanCheck, type PlanAnswer } from './plan';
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
 * 기록이 하나도 없을 때의 기록이면 저장한 날을 `firstLogDate`로 남긴다(스펙 8-4).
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
  return {
    ...prev,
    sessions: [...prev.sessions, session],
    reps,
    planChecks,
    restWeeks: clearRestWeekOf(prev.restWeeks, session.date),
    // 첫 기록을 저장한 날(스펙 8-4). 기본 카드는 다음 날부터 나온다. 기록을 다 지웠다가 다시 남기면 그날로 새로 둔다
    ...(prev.sessions.length === 0 ? { firstLogDate: today } : {}),
  };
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

/**
 * 정리 끝에 「대련 돌아보기」를 물을 계획(스펙 8-2). 빠른 기록에서 이미 답했으면 묻지 않는다(고치고 싶으면 기록 고치기에서).
 * 복귀 첫 기록(쉬기 전 계획을 묻지 않았다, 스펙 4)도 묻지 않는다.
 * 정리 진행 「정리 3 / 3 · 대련 돌아보기」의 마지막 단계도 이것으로 센다.
 */
export function reflectPlanOf(session: Session, plans: SparringPlan[], checks: PlanCheck[]): SparringPlan | undefined {
  // 복귀 첫 기록, 대련을 안 한 날(스펙 8-5)은 돌아보지 않는다. 목표는 다음 대련으로 넘어간다
  if (session.isReturn === true || session.noSparring === true) return undefined;
  const plan = planForSession(session.date, plans);
  if (!asksPlanAnswer(plan)) return undefined;
  if (answerFor(checks, plan.id, session.id) !== null) return undefined;
  // 같은 날이나 그 뒤 기록에서 이 목표에 이미 답했으면 다시 묻지 않는다(8차 써 보기 1·PO 결정 2). 방금 남긴 기록에서
  // 「어디까지 갔어요?」에 답했는데, 밀린 지난 기록을 정리할 때 같은 목표를 또 물었다
  if (checks.some((c) => c.planId === plan.id && c.sessionId !== session.id && c.date >= session.date)) return undefined;
  return plan;
}
