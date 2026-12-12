import type { AppState, Card, Grade, Session } from '../types';
import { addDays, type DateString } from './date';
import { applyPlans, rehearsalOf } from './plan-cards';
import { applyGrade, buildQueue, planFirstRule, type Queue, type QueueOptions } from './scheduler';

/** 복습 큐와 진행 상태의 순수 함수. 화면의 「복습 N장」과 실제로 나오는 카드가 같은 계산을 쓰게 한곳에 모았다. */

/** 최근 세션에서 태그한 기술 — 수련일 보정에서 "또 나올 가능성이 높은 기술"로 본다. */
export function recentTechniqueIds(sessions: Session[]): string[] {
  // 다녀온 것만 남긴 기록(기술 0개)은 건너뛴다. 안 그러면 최근 칩이 빈다(스펙 3)
  const recent = sessions
    .filter((s) => s.techniqueIds.length > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 3);
  return [...new Set(recent.flatMap((s) => s.techniqueIds))];
}

export function queueOptionsOf(state: AppState, today: DateString): QueueOptions {
  return {
    today,
    trainingWeekdays: state.settings.trainingWeekdays,
    recentTechniqueIds: recentTechniqueIds(state.sessions),
    reviewLog: state.reviewLog,
    sessionDates: state.sessions.map((s) => s.date),
    rehearsal: rehearsalOf(state, today),
  };
}

interface Progress {
  done: Card[];
  rest: Card[];
}

/**
 * 오늘 하던 복습. 큐는 시작할 때 고정하지만 계획 카드는 그 뒤에 빠질 수 있다(계획을 바꿨거나 그사이 도장에 다녀왔다).
 * 남은 쪽에서만 빼므로 이미 본 장수(자리)는 그대로다.
 */
function progressOf(state: AppState, options: QueueOptions): Progress | null {
  const { reviewProgress } = state;
  if (reviewProgress === null || reviewProgress.date !== options.today) return null;
  const byId = new Map(state.cards.map((c) => [c.id, c]));
  const cardsOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const isPlanFirst = planFirstRule(options);
  const isStillDue = (card: Card) => {
    if (card.planId === undefined) return true;
    if (card.archivedAt !== undefined) return false;
    return card.planId === options.rehearsal?.planId ? isPlanFirst(card) : card.dueDate <= options.today;
  };
  return {
    done: cardsOf(reviewProgress.queue.slice(0, reviewProgress.index)),
    rest: cardsOf(reviewProgress.queue.slice(reviewProgress.index)).filter(isStillDue),
  };
}

export interface ReviewNow {
  queue: Queue;
  /** 복습 화면이 보여 줄 순서와 지금 자리 */
  cards: Card[];
  index: number;
  /** 하던 복습이 남아 있는지 */
  isResumable: boolean;
  /** 지금 복습을 누르면 볼 카드. 하던 복습이 있으면 그 남은 것 */
  next: Card[];
  /** 지금 볼 카드 중 활성 계획 카드: only = 그것뿐, first = 맨 앞 */
  planCard: 'only' | 'first' | null;
}

export function reviewNow(state: AppState, today: DateString): ReviewNow {
  const options = queueOptionsOf(state, today);
  const queue = buildQueue(state.cards, options);
  const progress = progressOf(state, options);
  const isResumable = progress !== null && progress.rest.length > 0;
  const next = isResumable ? progress.rest : queue.cards;
  const isPlan = next[0]?.planId !== undefined && next[0].planId === options.rehearsal?.planId;
  return {
    queue,
    cards: progress === null ? queue.cards : [...progress.done, ...progress.rest],
    index: progress?.done.length ?? 0,
    isResumable,
    next,
    planCard: !isPlan ? null : next.length === 1 ? 'only' : 'first',
  };
}

/** 복습 큐를 고정해 둔다. 앱을 껐다 켜도 같은 순서로 그 자리부터 이어진다. 하던 것이 남았으면 그대로 둔다. */
export function startReviewState(prev: AppState, today: DateString): AppState {
  const { isResumable, queue } = reviewNow(prev, today);
  if (isResumable) return prev;
  return { ...prev, reviewProgress: { queue: queue.cards.map((c) => c.id), index: 0, date: today } };
}

/** 한 장 넘긴 자리. 그사이 빠진 카드를 정리한 큐에 적어 둔다. */
function advanced(prev: AppState, today: DateString): AppState['reviewProgress'] {
  const progress = progressOf(prev, queueOptionsOf(prev, today));
  if (progress === null) return prev.reviewProgress;
  return {
    queue: [...progress.done, ...progress.rest].map((c) => c.id),
    index: progress.done.length + 1,
    date: today,
  };
}

/** 평가 하나. 카드의 다음 복습일을 옮기고 기록을 남긴다. */
export function gradeState(prev: AppState, cardId: string, grade: Grade, today: DateString): AppState {
  return {
    ...prev,
    cards: prev.cards.map((c) => (c.id === cardId ? applyGrade(c, grade, today) : c)),
    reviewLog: [...prev.reviewLog, { cardId, date: today, grade }],
    reviewProgress: advanced(prev, today),
  };
}

/**
 * 활성 계획 카드의 「다음」. 평가가 없는 카드라 간격(step·dueDate)과 복습 기록(reviewLog)은 건드리지 않고
 * 오늘 떠올렸다는 것만 카드에 남긴다.
 */
export function rehearseState(prev: AppState, cardId: string, today: DateString): AppState {
  return {
    ...prev,
    cards: prev.cards.map((c) => (c.id === cardId ? { ...c, rehearsedAt: today } : c)),
    reviewProgress: advanced(prev, today),
  };
}

/**
 * 지금 계획을 바꾸면 이어서 볼 장수(R4 「이 계획으로 · 이어서 복습 N장」). 바뀐 계획의 카드는 빠지고,
 * 새 계획의 카드는 오늘 나오지 않는다.
 */
export function dueAfterPlanChange(state: AppState, today: DateString): number {
  const plans = state.plans.map((p) =>
    p.status === 'active' ? { ...p, status: 'replaced' as const, endedAt: today } : p,
  );
  return reviewNow(applyPlans(state, plans, today), today).next.length;
}

/** 계획을 정한 뒤의 알림. 카드가 실제로 다음에 나오는 날로 쓴다(`planFirstRule`과 같은 조건). */
export function planSavedToast(trainingWeekdays: number[], today: DateString): string {
  const isDueOn = planFirstRule({
    today: addDays(today, 1),
    trainingWeekdays,
    recentTechniqueIds: [],
    reviewLog: [],
    rehearsal: { planId: 'new', madeOn: today, leadDays: 1 },
  });
  const isTomorrow = isDueOn({ id: 'new', planId: 'new', type: '심상', front: '', step: 0, dueDate: today });
  return `계획을 정했어요 · ${isTomorrow ? '내일' : '수련 전날'} 다시 보여 드릴게요`;
}
