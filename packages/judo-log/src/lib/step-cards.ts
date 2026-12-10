import type { AppState, Card } from '../types';

/**
 * 「순서」 카드는 기술 하나에 한 장이다.
 *
 * 뒷면이 기술의 표준 단계라 몇 번을 정리해도 내용이 같다. 예전에는 정리할 때마다 한 장씩 더 생겨
 * 같은 카드가 복습에 여러 번 나왔다. 이미 저장된 중복은 불러올 때(`migrate.ts`) 여기서 한 장으로 모은다.
 * 「내 메모」 카드는 그날 쓴 문장이 뒷면이라 정리할 때마다 새로 만든다.
 */
export function hasStepCard(cards: Card[], techniqueId: string): boolean {
  return cards.some((c) => isStepCard(c) && c.techniqueId === techniqueId);
}

/** 저장값은 믿지 않는다. 카드 자리에 다른 것이 들어 있어도 넘어간다(`migrate.ts` 복구 방침). */
function isStepCard(card: Card): card is Card & { techniqueId: string } {
  return typeof card === 'object' && card !== null && card.type === '순서' && typeof card.techniqueId === 'string';
}

const stepOf = (card: Card) => (Number.isFinite(card.step) ? card.step : -1);
const dueOf = (card: Card) => (typeof card.dueDate === 'string' ? card.dueDate : '9999-12-31');

/**
 * 둘 중 남길 카드인지. step이 높은 쪽(쌓은 복습을 잃지 않게), 같으면 복습일이 이른 쪽
 * (늦은 쪽을 남기면 예정된 복습이 밀린다. 이른 쪽이면 많아야 한 번 먼저 본다), 그것도 같으면 먼저 만든 쪽.
 */
function isBetter(candidate: Card, current: Card): boolean {
  if (stepOf(candidate) !== stepOf(current)) return stepOf(candidate) > stepOf(current);
  return dueOf(candidate) < dueOf(current);
}

/**
 * 같은 기술의 「순서」 카드를 한 장만 남기고, 없어진 카드를 가리키던 복습 기록과 진행 중인 큐를 남은 카드로 잇는다.
 * 복습 기록은 지우지 않는다. 중복이 없으면 받은 상태를 그대로 돌려주므로 몇 번 돌려도 결과가 같다.
 */
export function dedupeStepCards(state: AppState): AppState {
  const kept = new Map<string, Card>();
  state.cards.forEach((card) => {
    if (!isStepCard(card)) return;
    const current = kept.get(card.techniqueId);
    if (current === undefined || isBetter(card, current)) kept.set(card.techniqueId, card);
  });

  const movedTo = new Map<string, string>();
  const cards = state.cards.filter((card) => {
    if (!isStepCard(card)) return true;
    const keep = kept.get(card.techniqueId);
    if (keep === undefined || keep === card) return true;
    if (card.id !== keep.id) movedTo.set(card.id, keep.id);
    return false;
  });
  if (cards.length === state.cards.length) return state;

  const currentId = (id: string) => movedTo.get(id) ?? id;
  return {
    ...state,
    cards,
    reviewLog: state.reviewLog.map((entry) =>
      typeof entry === 'object' && entry !== null && movedTo.has(entry.cardId)
        ? { ...entry, cardId: currentId(entry.cardId) }
        : entry,
    ),
    reviewProgress: remapProgress(state.reviewProgress, currentId),
  };
}

/**
 * 큐를 「이미 본 것」과 「남은 것」으로 나눠 각각 중복을 없앤다. 이미 본 카드는 남은 쪽에서도 뺀다
 * (중복이던 다른 장으로 방금 떠올린 내용이다). index는 이미 본 장수라 하던 자리가 그대로 이어진다.
 */
function remapProgress(
  progress: AppState['reviewProgress'],
  currentId: (id: string) => string,
): AppState['reviewProgress'] {
  if (progress === null || !Array.isArray(progress.queue) || !Number.isInteger(progress.index)) return progress;
  const index = Math.max(0, progress.index);
  const done = new Set(progress.queue.slice(0, index).map(currentId));
  const rest = new Set(progress.queue.slice(index).map(currentId));
  done.forEach((id) => rest.delete(id));
  return { ...progress, queue: [...done, ...rest], index: done.size };
}
