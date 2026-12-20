import type { AppState, Card, Grade, Session } from '../types';
import { addDays, formatNextDay, startOfWeek, type DateString } from './date';
import { RETURN_LIMIT, isReturnMode, isReturnWeek } from './rhythm';
import { applyPlans, rehearsalOf } from './plan-cards';
import { seedsAllowed } from './first-week';
import {
  applyGrade,
  buildQueue,
  isOwnCard,
  nextReviewDate,
  planFirstRule,
  type Queue,
  type QueueOptions,
} from './scheduler';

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

/**
 * 큐 조건. 쉬는 주·복귀 판정은 여기서 한 번 정해 `planFirstRule`·`boostRule`·상한으로 넘긴다(스펙 4).
 * 화면마다 따로 판정하지 않는다: 큐, 정리 끝 문구, 「이어서 복습 N장」, Dock 숫자가 모두 이 값을 쓴다.
 */
export function queueOptionsOf(state: AppState, today: DateString): QueueOptions {
  const sessionDates = state.sessions.map((s) => s.date);
  const went = new Set(sessionDates.map(startOfWeek));
  const isReturn = isReturnMode(sessionDates, state.restWeeks, today);
  return {
    today,
    trainingWeekdays: state.settings.trainingWeekdays,
    recentTechniqueIds: recentTechniqueIds(state.sessions),
    reviewLog: state.reviewLog,
    sessionDates,
    rehearsal: rehearsalOf(state, today),
    // 다녀온 주는 쉬는 주로 표시돼 있어도 쉬는 주가 아니다
    restWeeks: state.restWeeks.filter((w) => !went.has(w)),
    isReturn,
    // 하루 상한은 그날 이미 본 장수와 합쳐 센다(`buildQueue`). 복귀 때 5장을 끝냈으면 그날은 더 권하지 않는다
    ...(isReturn || isReturnWeek(state.sessions, today) ? { limit: RETURN_LIMIT } : {}),
    ...(seedsAllowed(state, today) ? {} : { seeds: false }),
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
  const repeated = new Set(reviewProgress.repeated ?? []);
  const isStillDue = (card: Card) => {
    // 「다시 볼래요」로 끝에 다시 넣은 자리. 평가로 내일이 됐어도 이 복습에서는 한 번 더 본다(스펙 8-6)
    if (repeated.has(card.id)) return card.archivedAt === undefined;
    if (card.isSeed === true && options.seeds === false) return false;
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
  /** 지금 볼 카드 중 내 카드(`isOwnCard`) 수. 이번 주 할 일 줄 「내 카드 N장부터」(스펙 6-4) */
  ownCount: number;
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
    ownCount: next.filter(isOwnCard).length,
  };
}

export interface NextReview {
  /** 오늘 다음으로 복습할 카드가 있는 가장 이른 날 */
  date: DateString;
  /** 그날 큐에 드는 장수(하루 상한 반영) */
  count: number;
}

/**
 * 가장 가까운 다음 복습(복습 끝 「내일 복습 N장이 기다려요」, 6차 써 보기). 전에는 오늘 평가한 내 카드만 보고
 * 「내 카드는 12월 23일(수)에 다시 나와요」라 해서, 방금 정리로 만든 카드(내일 나옴)도 23일인 줄 알았다.
 * 날짜는 카드마다 `nextReviewDate`(정리 끝 「내일 복습에 먼저 나와요」의 `firstReviewDate`와 같은 계산)로 뽑고,
 * 장수는 그날 `buildQueue`(같은 `queueOptionsOf`)로 센다. 오늘 상한에 걸려 넘어간 카드는 내일 몫에 든다.
 */
export function nextReviewDay(state: AppState, today: DateString): NextReview | null {
  const options = queueOptionsOf(state, today);
  const tomorrow = addDays(today, 1);
  const dates = [
    ...new Set(
      state.cards
        .filter((c) => c.archivedAt === undefined)
        .map((c) => nextReviewDate(c, options))
        .map((d) => (d <= today ? tomorrow : d)),
    ),
  ].sort();
  for (const date of dates) {
    const count = buildQueue(state.cards, { ...options, today: date }).cards.length;
    if (count > 0) return { date, count };
  }
  return null;
}

export interface ReviewDone {
  /** 끝 화면 설명 */
  description: string;
  /** 지금 더 볼 수 있는 장수(「이번 주」의 「복습 N장」과 같은 값, `reviewNow().next`). 0이면 오늘은 끝 */
  more: number;
}

/**
 * 복습 끝 화면(복습 흐름 1·2). 「이번 주」와 같은 계산(`reviewNow`)을 써서, 오늘 몫을 끝냈으면 둘 다 끝으로 보이고
 * 정말 더 볼 카드가 있으면 끝 화면도 그 장수를 말한다. 상한에 걸려 내일로 넘어간 카드가 있으면 그것도 말한다.
 */
export function reviewDone(state: AppState, today: DateString): ReviewDone {
  const now = reviewNow(state, today);
  const more = now.isResumable ? 0 : now.next.length;
  const deferred = more === 0 ? now.queue.deferredCount : 0;
  // 더 볼 카드나 내일로 넘긴 카드를 말할 때는 다음 날을 따로 말하지 않는다(둘 다 지금·내일 이야기다)
  const next = more === 0 && deferred === 0 ? nextReviewDay(state, today) : null;
  const parts = [
    next !== null ? `${formatNextDay(today, next.date)} 복습 ${next.count}장이 기다려요` : null,
    more > 0 ? `아직 ${more}장 더 볼 수 있어요` : null,
    deferred > 0 ? `나머지 ${deferred}장은 내일 이어서 봐요` : null,
  ].filter((p): p is string => p !== null);
  return { description: parts.length > 0 ? parts.join(' · ') : '내일 또 몇 장 꺼내 둘게요', more };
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
  const repeated = prev.reviewProgress?.repeated;
  return {
    queue: [...progress.done, ...progress.rest].map((c) => c.id),
    index: progress.done.length + 1,
    date: today,
    ...(repeated !== undefined && repeated.length > 0 ? { repeated } : {}),
  };
}

/**
 * 이 복습에서 이 카드의 「다시 볼래요」 자리(스펙 8-6).
 * - 'can': 누르면 끝에 한 번 더 나온다(밑 글 「이따 한 번 더」)
 * - 'again': 끝에 다시 나온 그 장이다. 평가 버튼 대신 「봤어요」 하나(`seenAgainState`), 다음은 1일 후 그대로
 * - null: 하던 복습이 아니다
 */
export function repeatInReview(state: AppState, cardId: string, today: DateString): 'can' | 'again' | null {
  const progress = state.reviewProgress;
  if (progress === null || progress.date !== today) return null;
  return (progress.repeated ?? []).includes(cardId) ? 'again' : 'can';
}

/**
 * 평가 하나. 카드의 다음 복습일을 옮기고 기록을 남긴다.
 * 「다시 볼래요」(0)면 이 복습 끝에 한 번 더 넣는다. 한 복습에서 한 장은 한 번만(스펙 8-6).
 * 다음 복습일은 그대로 1일 후다. 다시 나온 장도 전체 장수(「이어서 하기 · 복습 5/12」)에 든다.
 * 다시 나온 장은 평가하지 않는다: 들어오면 「봤어요」(`seenAgainState`)로 넘긴다.
 */
export function gradeState(prev: AppState, cardId: string, grade: Grade, today: DateString): AppState {
  const repeat = repeatInReview(prev, cardId, today);
  if (repeat === 'again') return seenAgainState(prev, cardId, today);
  const progress = advanced(prev, today);
  const repeats = grade === 0 && progress !== null && repeat === 'can';
  return {
    ...prev,
    cards: prev.cards.map((c) => (c.id === cardId ? applyGrade(c, grade, today) : c)),
    reviewLog: [...prev.reviewLog, { cardId, date: today, grade }],
    reviewProgress:
      repeats && progress !== null
        ? { ...progress, queue: [...progress.queue, cardId], repeated: [...(progress.repeated ?? []), cardId] }
        : progress,
  };
}

/**
 * 끝에 다시 나온 장의 「봤어요」(스펙 8-6, Z씨 결정). 몇 분 뒤 다시 맞힌 것은 하루 뒤 기억의 증거가 아니라 간격을 옮기지 않는다
 * (첫 「다시 볼래요」로 이미 처음 단계·1일 후). 기록은 평가(`reviewLog`)가 아니라 `reviewSeen`에 한 번만 남긴다.
 */
export function seenAgainState(prev: AppState, cardId: string, today: DateString): AppState {
  return {
    ...prev,
    reviewSeen: [...(prev.reviewSeen ?? []), { cardId, date: today }],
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

/**
 * 계획을 정한 뒤의 알림. 카드가 실제로 다음에 나오는 날로 쓴다(`planFirstRule`과 같은 조건: 쉬는 주·복귀 포함).
 * `options`는 `queueOptionsOf`의 값이다.
 */
export function planSavedToast(
  options: Pick<QueueOptions, 'trainingWeekdays' | 'restWeeks' | 'isReturn'>,
  today: DateString,
): string {
  const isDueOn = planFirstRule({
    today: addDays(today, 1),
    trainingWeekdays: options.trainingWeekdays,
    recentTechniqueIds: [],
    reviewLog: [],
    rehearsal: { planId: 'new', madeOn: today, leadDays: 1 },
    restWeeks: options.restWeeks,
    isReturn: options.isReturn,
  });
  const isTomorrow = isDueOn({ id: 'new', planId: 'new', type: '심상', front: '', step: 0, dueDate: today });
  return `목표를 정했어요 · ${isTomorrow ? '내일' : '수련 전날'} 다시 보여 드릴게요`;
}

/**
 * 사범님 답을 저장한 뒤 알림(8차 써 보기 3·PO 결정 5). 그 답 카드가 실제로 처음 나오는 날로 말한다(큐와 같은 판정 `nextReviewDate`).
 * 수련 전날 앞당김에 걸리면 같은 날 복습에 나와서, 늘 「내일 복습에 나와요」라 하던 말과 어긋났다.
 * - 오늘 나오면 「답을 적었어요. 복습에 나와요」
 * - 내일이면 「답을 적었어요. 내일 복습에 나와요」, 그 뒤면 「답을 적었어요. 12월 23일(수) 복습에 나와요」
 * `after`는 답을 적은 뒤 상태, `cardId`는 그 답 카드. 카드를 못 찾으면 「답을 적었어요」만
 */
export function answerSavedToast(after: AppState, cardId: string | undefined, today: DateString): string {
  const card = after.cards.find((c) => c.id === cardId);
  if (card === undefined) return '답을 적었어요';
  const date = nextReviewDate(card, queueOptionsOf(after, today));
  // 그날 하루 상한(20장)에 걸리면 그날 큐에 들지 않는다(9차 확인: 밀린 카드가 많으면 「내일」이 틀렸다). 그때는 날짜를 말하지 않는다
  const inQueue = buildQueue(after.cards, queueOptionsOf(after, date)).cards.some((c) => c.id === card.id);
  if (!inQueue) return '답을 적었어요. 밀린 복습 다음에 나와요';
  return date <= today ? '답을 적었어요. 복습에 나와요' : `답을 적었어요. ${formatNextDay(today, date)} 복습에 나와요`;
}
