import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppState, Card, Checkin, Grade, PlanContent, PlanOrigin, Session, SparringPlan } from '../types';
import { byId } from '../data/techniques';
import { clearAllState, createId, createInitialState, loadState, saveState } from './storage';
import type { MigrationSummary } from './migrate';
import { applyGrade } from './scheduler';
import * as questions from './questions';
import { todayISO } from './date';
import * as plan from './plan';
import { logSessionState, reflectState, type PlanAnswerInput } from './plan-loop';

export interface OrganizeEntry {
  techniqueId: string;
  memo: string;
}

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

  /** 최근 세션에서 태그한 기술 — 수련일 보정에서 "또 나올 가능성이 높은 기술"로 본다. */
  const recentTechniqueIds = useMemo(() => {
    const recent = [...state.sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);
    return [...new Set(recent.flatMap((s) => s.techniqueIds))];
  }, [state.sessions]);

  /** 빠른 기록. 날짜를 주면 그날 기록으로 남긴다(「어제 다녀왔어요?」 → 다녀왔어요). */
  const logSession = useCallback(
    (techniqueIds: string[], unknownNotes: string[], date: string = todayISO(), answer: PlanAnswerInput | null = null) => {
      const session: Session = {
        id: createId('session'),
        date,
        techniqueIds,
        unknownNotes,
      };
      const checkId = createId('check');
      setState((prev) => logSessionState(prev, session, answer, checkId));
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

  /**
   * 정리 끝 → 카드 생성. 사용자가 쓴 문장이 그대로 '내 메모' 카드의 뒷면이 된다.
   * 이게 없으면 정리할 이유가 없어서 루프가 안 닫힌다.
   * 표준 단계가 있는 기술만 '순서' 카드를 함께 만든다.
   */
  const organizeSession = useCallback((sessionId: string, entries: OrganizeEntry[]) => {
    const today = todayISO();
    setState((prev) => {
      const added: Card[] = [];
      const notes = { ...prev.notes };

      entries.forEach((entry) => {
        const tech = byId(entry.techniqueId);
        if (tech === undefined) return;

        added.push({
          id: createId('card'),
          techniqueId: tech.id,
          type: '내 메모',
          front: `${tech.ko} — 내가 적어둔 포인트는?`,
          back: entry.memo,
          memoDate: today,
          // 정리하며 짜낸 것 자체가 1회차 복습이라, 첫 간격을 한 단계 앞선 데서 시작한다.
          step: 1,
          dueDate: today,
        });

        if (tech.steps.length > 0) {
          added.push({
            id: createId('card'),
            techniqueId: tech.id,
            type: '순서',
            front: `${tech.ko}를 ${tech.steps.length}단계로 떠올려 보세요`,
            step: 1,
            dueDate: today,
          });
        }

        notes[tech.id] = [{ memo: entry.memo, date: today }, ...(notes[tech.id] ?? [])];
      });

      return {
        ...prev,
        cards: [...prev.cards, ...added],
        notes,
        sessions: prev.sessions.map((s) => (s.id === sessionId ? { ...s, organizedAt: today } : s)),
      };
    });
    return entries.length;
  }, []);

  const gradeCard = useCallback((cardId: string, grade: Grade) => {
    const today = todayISO();
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === cardId ? applyGrade(c, grade, today) : c)),
      reviewLog: [...prev.reviewLog, { cardId, date: today, grade }],
      reviewProgress:
        prev.reviewProgress === null ? null : { ...prev.reviewProgress, index: prev.reviewProgress.index + 1 },
    }));
  }, []);

  /** 복습 큐를 고정해 둔다. 앱을 껐다 켜도 같은 순서로 그 자리부터 이어진다. */
  const startReview = useCallback((queue: string[]) => {
    const today = todayISO();
    setState((prev) => {
      const existing = prev.reviewProgress;
      if (existing !== null && existing.date === today && existing.index < existing.queue.length) {
        return prev;
      }
      return { ...prev, reviewProgress: { queue, index: 0, date: today } };
    });
  }, []);

  const setTrainingWeekdays = useCallback((weekdays: number[]) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, trainingWeekdays: weekdays } }));
  }, []);

  /** 자유 텍스트로 남겨둔 기록을 나중에 실제 기술과 맞춘다. */
  const matchUnknownNote = useCallback((sessionId: string, noteIndex: number, techniqueId: string) => {
    setState((prev) => {
      const reps = { ...prev.reps };
      reps[techniqueId] = (reps[techniqueId] ?? 0) + 1;
      return {
        ...prev,
        reps,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                techniqueIds: s.techniqueIds.includes(techniqueId) ? s.techniqueIds : [...s.techniqueIds, techniqueId],
                unknownNotes: s.unknownNotes.filter((_, i) => i !== noteIndex),
              }
            : s,
        ),
      };
    });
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
  const addQuestion = useCallback((techniqueId: string, text: string) => {
    setState((prev) => ({
      ...prev,
      questions: questions.addQuestion(prev.questions, techniqueId, text, todayISO(), () => createId('question')),
    }));
  }, []);

  const removeQuestion = useCallback((techniqueId: string, text: string) => {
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
   * 대련 계획 확정(설계 5-5). 앞 활성 계획을 끝내고 새 계획을 활성으로, 질문을 담아 계획에 잇는다.
   * 심상 카드 생성(9장)은 U5에서 더한다.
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
        return {
          ...prev,
          questions: added.list,
          plans: plans.map((p) => (p.id === made.id ? { ...p, questionIds: added.ids } : p)),
        };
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
    setState((prev) => ({ ...prev, plans: plan.editSentence(prev.plans, planId, sentence) }));
  }, []);

  /** 「이번 주는 계획 없이」 */
  const setPlanOffThisWeek = useCallback(() => {
    setState((prev) => ({ ...prev, ...plan.setPlanOffThisWeek(prev.plans, prev.planOffWeeks, todayISO()) }));
  }, []);

  /** 「아직 모르겠어요 · 하얘지는 곳만 봐 두기」 */
  const startObservePlan = useCallback(() => {
    setState((prev) => ({
      ...prev,
      plans: plan.commitPlan(prev.plans, { kind: 'observe' }, { id: createId('plan'), now: new Date().toISOString(), origin: 'builder' }).plans,
    }));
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
    organizeSession,
    gradeCard,
    startReview,
    setTrainingWeekdays,
    setAutoplayVideo,
    matchUnknownNote,
    addQuestion,
    removeQuestion,
    answerQuestion,
    unanswerQuestion,
    savePlan,
    dismissPlanSuggestion,
    editPlanSentence,
    setPlanOffThisWeek,
    startObservePlan,
  };
}
