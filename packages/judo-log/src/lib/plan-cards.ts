import type { AppState, Card, SparringPlan } from '../types';
import { evaluatePlan, selectActivePlan } from './plan';
import { addDays, dateOfInstant, type DateString } from './date';
import { intervalDays, type Rehearsal } from './scheduler';

/**
 * 대련 계획의 심상 카드(U5, 설계 9장). 활성 계획의 문장이 카드 한 장이 된다. 관찰·복귀 계획은 카드가 없다(설계 5-5).
 *
 * - 활성인 동안: 간격 반복을 따르지 않는다(step·dueDate를 쓰지 않는다). 언제 앞에 올릴지는 `scheduler.ts`의 `planFirstRule` 하나가 정한다
 * - 졸업(graduated): 보통 심상 카드가 되어 step 0부터 간격 반복
 * - 바뀜(replaced): `archivedAt`을 찍어 큐에서 뺀다. 지우지 않는다
 */

/** 계획 하나에 카드 하나라 ID를 계획에서 만든다. 여러 번 불러와도 같은 카드다 */
export function planCardId(planId: string): string {
  return `card-plan-${planId}`;
}

/** 저장값은 믿지 않는다. 카드 자리에 다른 것이 들어 있어도 넘어간다(`migrate.ts` 복구 방침) */
function isPlanCard(card: Card): card is Card & { planId: string } {
  return typeof card === 'object' && card !== null && typeof card.planId === 'string';
}

/**
 * 계획 목록에 카드를 맞춘다: 활성 계획마다 꼭 한 장(앞면은 지금 문장), 바뀐 계획의 카드는 보관.
 * 계획을 바꿀 때와 저장값·백업을 읽을 때 같은 함수를 쓰므로 U5 전부터 있던 계획에도 카드가 생기고, 몇 번 돌려도 결과가 같다.
 */
export function syncPlanCards(state: AppState): AppState {
  const active = selectActivePlan(state.plans);
  const wanted = active?.kind === 'moment' ? active : undefined;
  const planOf = new Map(state.plans.map((p) => [p.id, p]));
  const mine = state.cards.filter((c) => isPlanCard(c) && c.planId === wanted?.id);
  const lastSeen = mine.flatMap((c) => c.rehearsedAt ?? []).sort().at(-1);

  const cards = state.cards.flatMap((card): Card[] => {
    if (!isPlanCard(card)) return [card];
    if (wanted !== undefined && card.planId === wanted.id) {
      if (card !== mine[0]) return [];
      const { archivedAt: _archived, rehearsedAt: _seen, ...rest } = card;
      return [{ ...rest, front: wanted.sentence, ...(lastSeen !== undefined ? { rehearsedAt: lastSeen } : {}) }];
    }
    const plan = planOf.get(card.planId);
    const isOver = plan?.status === 'replaced' || plan?.status === 'paused';
    return [isOver && card.archivedAt === undefined ? { ...card, archivedAt: plan.endedAt ?? plan.windowStart } : card];
  });
  if (wanted !== undefined && mine.length === 0) {
    cards.push({
      id: planCardId(wanted.id),
      planId: wanted.id,
      type: '심상',
      front: wanted.sentence,
      step: 0,
      dueDate: wanted.windowStart,
    });
  }

  const cardId = mine[0]?.id ?? (wanted !== undefined ? planCardId(wanted.id) : undefined);
  return {
    ...state,
    cards,
    plans: state.plans.map((p) => (p === wanted && p.cardId !== cardId ? { ...p, cardId } : p)),
  };
}

/** 계획 목록을 바꾼다. 계획을 건드리는 곳은 모두 이 함수를 거쳐 카드가 어긋나지 않게 한다. */
export function applyPlans(prev: AppState, plans: SparringPlan[], today: DateString): AppState {
  const wasActive = selectActivePlan(prev.plans)?.id;
  const hasGraduated = plans.some((p) => p.id === wasActive && p.status === 'graduated');
  const cards = hasGraduated
    ? prev.cards.map((c) =>
        isPlanCard(c) && c.planId === wasActive ? { ...c, step: 0, dueDate: addDays(today, intervalDays(0)) } : c,
      )
    : prev.cards;
  return syncPlanCards({ ...prev, cards, plans });
}

/** 지금 떠올릴 계획. 카드가 없는 계획(관찰·복귀)이거나 활성 계획이 없으면 null */
export function rehearsalOf(
  { plans, planChecks }: Pick<AppState, 'plans' | 'planChecks'>,
  today: DateString,
): Rehearsal | null {
  const active = selectActivePlan(plans);
  if (active?.kind !== 'moment') return null;

  const isForgotten = (plan: SparringPlan, at: DateString) => {
    const verdict = evaluatePlan(plan, planChecks, at);
    return verdict.kind === 'easier' && verdict.reason === 'forgot';
  };
  // 잊어서 쉽게 하자고 했는데 문장이 그대로면 하루 더 일찍(설계 7-4·9장). 제안을 받아 같은 문장으로 다시 정한 경우도 같다.
  const before =
    active.origin === 'easier' ? plans.find((p) => p.id === active.previousPlanId) : undefined;
  const isKept =
    before !== undefined && before.sentence === active.sentence && isForgotten(before, before.endedAt ?? today);
  return {
    planId: active.id,
    madeOn: dateOfInstant(active.createdAt),
    leadDays: isKept || isForgotten(active, today) ? 2 : 1,
  };
}
