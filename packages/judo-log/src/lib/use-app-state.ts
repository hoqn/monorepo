import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppState, Card, Checkin, InstructorQuestion, Grade, OrganizeDraft, OrganizeEntry, PlanContent, PlanOrigin, Session, SparringPlan } from '../types';
import { pushRecentView } from './recent-views';
import { clearAllState, createId, createInitialState, loadState, saveState } from './storage';
import type { MigrationSummary } from './migrate';
import { applyPlans } from './plan-cards';
import { gradeState, recentTechniqueIds as recentTechniques, rehearseState, seenAgainState, startReviewState } from './review-state';
import * as questions from './questions';
import { organizeState, undoSkipState, writeDraftState, type OrganizeSlice } from './organize';
import { todayISO } from './date';
import * as plan from './plan';
import { logSessionState, reflectState, type PlanAnswerInput } from './plan-loop';
import { toggleRestWeek } from './rhythm';
import {
  deleteRecord,
  editMemoState,
  editRecord,
  matchUnknownNoteState,
  restoreRecords,
  snapshotRecords,
  type MemoRef,
  type PlanCheckEdit,
  type RecordEdit,
  type RecordSnapshot,
} from './records';

export function useAppState() {
  const [initial] = useState(() => loadState());
  const [state, setState] = useState<AppState>(initial.state);
  /** 첫 실행 때 v1 데이터를 옮겼으면 그 요약. 화면이 한 번 알리고 나면 지운다. */
  const [migrated, setMigrated] = useState<MigrationSummary | null>(initial.migrated);
  const [saveFailed, setSaveFailed] = useState(false);

  // 상태가 바뀔 때마다 통째로 저장한다. 데이터가 한 사람 몫이라 크지 않고,
  // "내릴 때 끄면 그 자리부터"를 보장하려면 지연 없이 써 두는 편이 안전하다.
  useEffect(() => {
    setSaveFailed(!saveState(state));
  }, [state]);

  const pendingSessions = useMemo(() => state.sessions.filter((s) => s.organizedAt === undefined), [state.sessions]);

  const recentTechniqueIds = useMemo(() => recentTechniques(state.sessions), [state.sessions]);

  /** 빠른 기록. 날짜를 주면 그날 기록으로 남긴다(「어제 다녀왔어요?」 → 다녀왔어요). */
  const logSession = useCallback(
    (
      techniqueIds: string[],
      unknownNotes: string[],
      date: string = todayISO(),
      answer: PlanAnswerInput | null = null,
      noSparring = false,
    ) => {
      const session: Session = {
        id: createId('session'),
        date,
        techniqueIds,
        unknownNotes,
        // 「오늘은 대련 안 했어요」(스펙 8-5). 회고는 남기지 않는다
        ...(noSparring ? { noSparring: true as const } : {}),
      };
      const checkId = createId('check');
      const today = todayISO();
      setState((prev) => logSessionState(prev, session, answer, checkId, today));
      return session;
    },
    [],
  );

  /** 정리 RP 「계획 돌아보기」의 답 */
  const reflectPlan = useCallback(
    (target: { planId: string; sessionId: string; date: string }, answer: plan.PlanAnswer | null) => {
      const checkId = createId('check');
      setState((prev) => reflectState(prev, target, answer, checkId));
    },
    [],
  );

  /** 정리하며 쓰는 글. 한 글자마다 저장해 언제 꺼도 그대로 이어진다. */
  const saveOrganizeDraft = useCallback((draft: OrganizeDraft) => {
    // 다른 기록에 쓰던 글은 덮지 않고 밀어 둔다(`writeDraftState`)
    setState((prev) => writeDraftState(prev, draft));
  }, []);

  /** 정리 끝 → 카드 생성. 실제로 만든 카드(수·종류)를 돌려준다. 규칙은 `lib/organize.ts`. */
  const organizeSession = useCallback(
    (sessionId: string, entries: OrganizeEntry[]): { made: number; madeCards: Card[] } => {
      const today = todayISO();
      // 저장(업데이터)과 돌려줄 값(아래)이 같은 카드 ID를 쓰게 한다. 「오늘 만든 카드 보기」가 이 ID로 카드를 찾는다(9차 써 보기 3)
      const ids: string[] = [];
      const idSequence = () => {
        let n = 0;
        return () => {
          const i = n;
          n += 1;
          ids[i] ??= createId('card');
          return ids[i];
        };
      };
      setState((prev) => organizeState(prev, sessionId, entries, today, idSequence()).state);
      const { made, madeCards } = organizeState(state, sessionId, entries, today, idSequence());
      return { made, madeCards };
    },
    [state],
  );

  /** 건너뛰기 「되돌리기」. 정리가 이미 끝났으면 `before`(끝나기 전 카드·메모·기록)도 함께 준다. */
  const undoSkip = useCallback((draft: OrganizeDraft, before: OrganizeSlice | null) => {
    setState((prev) => undoSkipState(prev, draft, before));
  }, []);

  const gradeCard = useCallback((cardId: string, grade: Grade) => {
    const today = todayISO();
    setState((prev) => gradeState(prev, cardId, grade, today));
  }, []);

  /** 끝에 다시 나온 장의 「봤어요」(스펙 8-6) */
  const seeAgain = useCallback((cardId: string) => {
    const today = todayISO();
    setState((prev) => seenAgainState(prev, cardId, today));
  }, []);

  /** 활성 계획 카드의 「다음」 */
  const rehearseCard = useCallback((cardId: string) => {
    const today = todayISO();
    setState((prev) => rehearseState(prev, cardId, today));
  }, []);

  /** 복습 시작. 큐는 바뀐 뒤의 상태로 만든다(방금 계획을 정하고 이어서 복습하는 경우). */
  const startReview = useCallback(() => {
    const today = todayISO();
    setState((prev) => startReviewState(prev, today));
  }, []);

  const setTrainingWeekdays = useCallback((weekdays: number[]) => {
    // 바꾼 날을 남긴다: 그 전 수련일은 「다녀왔어요?」로 묻지 않는다(8차 써 보기 5)
    const today = todayISO();
    setState((prev) => ({ ...prev, settings: { ...prev.settings, trainingWeekdays: weekdays, weekdaysSetOn: today } }));
  }, []);

  /** 자유 텍스트로 남겨둔 기록을 나중에 실제 기술과 맞춘다. 규칙은 `lib/records.ts`. */
  const matchUnknownNote = useCallback((sessionId: string, noteIndex: number, techniqueId: string) => {
    setState((prev) => matchUnknownNoteState(prev, sessionId, noteIndex, techniqueId));
  }, []);

  /**
   * 기록 고치기(스펙 2). 고치기 전 값을 돌려준다. 「되돌리기」가 이것으로 정한 키만 되돌린다.
   * 계획 답: `shownPlanId`는 시트에 보인 계획(그날 계획). 보였으면 답대로 쓰거나 지우고, 안 보였으면 날짜를 옮기거나
   * (계획이 달라졌으면) 지운다.
   */
  const editSession = useCallback(
    (
      sessionId: string,
      edit: RecordEdit,
      answer: { shownPlanId: string | undefined; answer: plan.PlanAnswer | null; isPlanSame: boolean },
    ): RecordSnapshot => {
      const checkId = createId('check');
      const today = todayISO();
      const before = snapshotRecords(state);
      setState((prev) => {
        let change: PlanCheckEdit;
        if (answer.shownPlanId !== undefined) {
          const mine = prev.planChecks.filter((c) => c.sessionId === sessionId);
          const input = { id: checkId, planId: answer.shownPlanId, sessionId, date: edit.date, editedIn: 'quick-log' } as const;
          const check = plan.upsertPlanCheck(mine, input, answer.answer).find((c) => c.planId === answer.shownPlanId);
          change = check === undefined ? { kind: 'clear' } : { kind: 'set', check };
        } else {
          change = answer.isPlanSame ? { kind: 'keep' } : { kind: 'clear' };
        }
        return editRecord(prev, sessionId, edit, change, today);
      });
      return before;
    },
    [state],
  );

  /** 기록 지우기. 지우기 전 값을 돌려준다 */
  const deleteSession = useCallback(
    (sessionId: string): RecordSnapshot => {
      const before = snapshotRecords(state);
      setState((prev) => deleteRecord(prev, sessionId));
      return before;
    },
    [state],
  );

  /** 「되돌리기」. 기록에 딸린 키만 그때 값으로 */
  const restoreSnapshot = useCallback((snapshot: RecordSnapshot) => {
    setState((prev) => restoreRecords(prev, snapshot));
  }, []);

  /** 「다녀왔어요?」에 답한다. 같은 수련일은 다시 묻지 않는다. */
  const answerCheckin = useCallback((date: string, answer: Checkin['answer']) => {
    setState((prev) => ({
      ...prev,
      checkins: [...prev.checkins.filter((c) => c.date !== date), { date, answer }],
    }));
  }, []);

  const setAutoplayVideo = useCallback((on: boolean) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, autoplayVideo: on } }));
  }, []);

  /** 가이드의 질문을 「사범님께 물을 것」에 담는다. 규칙은 `lib/questions.ts`. */
  const addQuestion = useCallback((techniqueId: string | undefined, text: string, origin: 'guide' | 'template' = 'guide') => {
    setState((prev) => ({
      ...prev,
      questions: questions.addQuestion(prev.questions, techniqueId, text, todayISO(), () => createId('question'), origin),
    }));
  }, []);

  const removeQuestion = useCallback((techniqueId: string | undefined, text: string) => {
    setState((prev) => ({ ...prev, questions: questions.removeQuestion(prev.questions, techniqueId, text) }));
  }, []);

  /** 「답 들었어요」. 목록에서 빠지지만 기록은 남는다. */
  const answerQuestion = useCallback((id: string) => {
    setState((prev) => ({ ...prev, questions: questions.answerQuestion(prev.questions, id, todayISO()) }));
  }, []);

  const unanswerQuestion = useCallback((id: string) => {
    setState((prev) => ({ ...prev, questions: questions.unanswerQuestion(prev.questions, id) }));
  }, []);

  /**
   * 내 말로 적은 질문 담기(스펙 12). 같은 문장이 열려 있으면 담지 않고 false를 돌려준다(토스트 문구가 갈린다).
   * 판단은 지금 값으로, 쓰기는 앞 값 위에 한다(`savePlan`과 같은 꼴).
   */
  const addOwnQuestion = useCallback(
    (text: string, techniqueId: string | undefined): boolean => {
      const id = createId('question');
      const today = todayISO();
      const { isAdded } = questions.addOwnQuestion(state.questions, text, techniqueId, today, () => id);
      if (isAdded) {
        setState((prev) => ({
          ...prev,
          questions: questions.addOwnQuestion(prev.questions, text, techniqueId, today, () => id).list,
        }));
      }
      return isAdded;
    },
    [state.questions],
  );

  /** 내 질문 고치기. `change`가 있으면 기술도 바꾼다(「어느 기술?」, 7차 써 보기 3) */
  const editOwnQuestion = useCallback((id: string, text: string, change?: questions.QuestionTechniqueChange) => {
    setState((prev) => questions.editOwnQuestionWithCard(prev, id, text, change));
  }, []);

  /** 내 질문 지우기. 되돌리기용으로 지운 것과 자리를 돌려준다(없으면 null) */
  const deleteOwnQuestion = useCallback(
    (id: string) => {
      const { removed } = questions.deleteOwnQuestion(state.questions, id);
      if (removed !== null) {
        setState((prev) => ({ ...prev, questions: questions.deleteOwnQuestion(prev.questions, id).list }));
      }
      return removed;
    },
    [state.questions],
  );

  const restoreQuestion = useCallback((removed: { question: InstructorQuestion; index: number }) => {
    setState((prev) => ({ ...prev, questions: questions.restoreQuestion(prev.questions, removed) }));
  }, []);

  /** 사범님 답 적기(스펙 14). 질문은 목록에서 빠지고 「사범님 답」 카드 한 장이 생긴다(첫 복습 내일) */
  const answerWithText = useCallback((id: string, answer: string) => {
    const cardId = createId('card');
    const today = todayISO();
    setState((prev) => questions.answerWithText(prev, id, answer, today, () => cardId));
  }, []);

  /** 사범님 답 고치기. 카드 뒷면도 바뀌고 간격은 그대로 */
  const editAnswer = useCallback((id: string, answer: string) => {
    setState((prev) => questions.editAnswer(prev, id, answer));
  }, []);

  /** 사범님 답 지우기. 되돌리기용으로 지운 답과 카드를 돌려준다(없으면 null). 판단은 지금 값으로, 쓰기는 앞 값 위에 */
  const deleteAnswer = useCallback(
    (id: string) => {
      const { removed } = questions.deleteAnswer(state, id);
      if (removed !== null) setState((prev) => questions.deleteAnswer(prev, id).state);
      return removed;
    },
    [state],
  );

  const restoreAnswer = useCallback((id: string, removed: questions.RemovedAnswer) => {
    setState((prev) => questions.restoreAnswer(prev, id, removed));
  }, []);

  /** 뺀 질문 「다시 담기」(7차 써 보기 9). 같은 질문이 이미 열려 있으면 false. 판단은 지금 값으로, 쓰기는 앞 값 위에 */
  const reopenSkipped = useCallback(
    (id: string): boolean => {
      const { isReopened } = questions.reopenSkipped(state.questions, id);
      if (isReopened) setState((prev) => ({ ...prev, questions: questions.reopenSkipped(prev.questions, id).list }));
      return isReopened;
    },
    [state.questions],
  );

  /**
   * 대련 계획 확정(설계 5-5). 앞 활성 계획을 끝내고 새 계획을 활성으로, 질문을 담아 계획에 잇는다.
   * 심상 카드는 `applyPlans`가 계획에 맞춘다(9장).
   */
  const savePlan = useCallback(
    (
      content: PlanContent,
      options: { origin: PlanOrigin; editedSentence?: string; questions: questions.PlanQuestionDraft[] },
    ): SparringPlan => {
      const now = new Date().toISOString();
      const id = createId('plan');
      const committed = plan.commitPlan(state.plans, content, { id, now, origin: options.origin, editedSentence: options.editedSentence });
      setState((prev) => {
        const { plans, plan: made } = plan.commitPlan(prev.plans, content, {
          id,
          now,
          origin: options.origin,
          editedSentence: options.editedSentence,
        });
        const added = questions.addPlanQuestions(prev.questions, options.questions, id, todayISO(), () => createId('question'));
        return applyPlans(
          { ...prev, questions: added.list },
          plans.map((p) => (p.id === made.id ? { ...p, questionIds: added.ids } : p)),
          todayISO(),
        );
      });
      return committed.plan;
    },
    [state.plans],
  );

  /** 「한 번 더」: 같은 제안을 다음 기록 전까지 숨긴다 */
  const dismissPlanSuggestion = useCallback((planId: string) => {
    setState((prev) => ({ ...prev, plans: plan.dismissSuggestion(prev.plans, planId, todayISO()) }));
  }, []);

  const editPlanSentence = useCallback((planId: string, sentence: string) => {
    setState((prev) => applyPlans(prev, plan.editSentence(prev.plans, planId, sentence), todayISO()));
  }, []);

  /** 쉬는 주 켜고 끄기(스펙 4). 바로 반영하고 묻지 않는다. 규칙은 `lib/rhythm.ts` */
  const setRestWeek = useCallback((monday: string, isOn: boolean) => {
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      restWeeks: toggleRestWeek(prev.restWeeks, monday, isOn, prev.sessions.map((s) => s.date), today),
    }));
  }, []);

  /** 「이번 주는 계획 없이」 */
  const setPlanOffThisWeek = useCallback(() => {
    const today = todayISO();
    setState((prev) => {
      const { plans, planOffWeeks } = plan.setPlanOffThisWeek(prev.plans, prev.planOffWeeks, today);
      return applyPlans({ ...prev, planOffWeeks }, plans, today);
    });
  }, []);

  /** 「아직 모르겠어요 · 하얘지는 곳만 봐 두기」 */
  const startObservePlan = useCallback(() => {
    const options = { id: createId('plan'), now: new Date().toISOString(), origin: 'builder' } as const;
    setState((prev) =>
      applyPlans(prev, plan.commitPlan(prev.plans, { kind: 'observe' }, options).plans, todayISO()),
    );
  }, []);

  /** 백업에서 가져온 상태로 통째로 바꾼다. */
  const replaceState = useCallback((next: AppState) => {
    setState(next);
  }, []);

  /** 모든 데이터 지우기. 옛 v1 키까지 지우고 기본 카드부터 다시 시작한다. */
  const resetAll = useCallback(() => {
    clearAllState();
    setState(createInitialState());
  }, []);

  const clearMigrated = useCallback(() => setMigrated(null), []);

  /** 적은 말 고치기(스펙 8-5). 그 「내 메모」 카드 뒷면도 바꾸고 간격은 그대로다 */
  const editMemo = useCallback((ref: MemoRef, memo: string) => {
    setState((prev) => editMemoState(prev, ref, memo));
  }, []);

  /** 상세를 열었다(스펙 7-1 최근 본 기술). 이미 맨 앞이면 상태를 바꾸지 않는다(저장도 안 한다) */
  const viewTechnique = useCallback((id: string) => {
    setState((prev) => (prev.recentViews?.[0] === id ? prev : { ...prev, recentViews: pushRecentView(prev.recentViews, id) }));
  }, []);

  return {
    state,
    migrated,
    clearMigrated,
    saveFailed,
    answerCheckin,
    replaceState,
    resetAll,
    pendingSessions,
    recentTechniqueIds,
    logSession,
    reflectPlan,
    saveOrganizeDraft,
    organizeSession,
    undoSkip,
    gradeCard,
    seeAgain,
    rehearseCard,
    startReview,
    setTrainingWeekdays,
    setAutoplayVideo,
    matchUnknownNote,
    editSession,
    deleteSession,
    restoreSnapshot,
    addQuestion,
    removeQuestion,
    answerQuestion,
    unanswerQuestion,
    addOwnQuestion,
    editOwnQuestion,
    deleteOwnQuestion,
    restoreQuestion,
    answerWithText,
    editAnswer,
    deleteAnswer,
    restoreAnswer,
    reopenSkipped,
    savePlan,
    dismissPlanSuggestion,
    editPlanSentence,
    setPlanOffThisWeek,
    setRestWeek,
    startObservePlan,
    viewTechnique,
    editMemo,
  };
}
