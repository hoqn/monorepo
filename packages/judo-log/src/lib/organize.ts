import type { AppState, Card } from '../types';
import { byId } from '../data/techniques';
import type { DateString } from './date';
import { hasStepCard } from './step-cards';

export interface OrganizeEntry {
  techniqueId: string;
  memo: string;
}

/**
 * 정리 끝 → 카드 생성. 사용자가 쓴 문장이 그대로 '내 메모' 카드의 뒷면이 된다.
 * 이게 없으면 정리할 이유가 없어서 루프가 안 닫힌다.
 * '순서' 카드는 표준 단계가 있고 아직 그 기술의 '순서' 카드가 없을 때만 함께 만든다.
 * 이미 있으면 그 카드의 간격(step·dueDate)은 건드리지 않는다.
 *
 * `made`는 실제로 만든 카드 수. 화면의 「카드 N장이 생겼어요」가 이 값을 쓴다.
 */
export function organizeState(
  prev: AppState,
  sessionId: string,
  entries: OrganizeEntry[],
  today: DateString,
  createCardId: () => string,
): { state: AppState; made: number } {
  const cards: Card[] = [...prev.cards];
  const notes = { ...prev.notes };

  entries.forEach((entry) => {
    const tech = byId(entry.techniqueId);
    if (tech === undefined) return;

    cards.push({
      id: createCardId(),
      techniqueId: tech.id,
      type: '내 메모',
      front: `${tech.ko} — 내가 적어둔 포인트는?`,
      back: entry.memo,
      memoDate: today,
      // 정리하며 짜낸 것 자체가 1회차 복습이라, 첫 간격을 한 단계 앞선 데서 시작한다.
      step: 1,
      dueDate: today,
    });

    if (tech.steps.length > 0 && !hasStepCard(cards, tech.id)) {
      cards.push({
        id: createCardId(),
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
    state: {
      ...prev,
      cards,
      notes,
      sessions: prev.sessions.map((s) => (s.id === sessionId ? { ...s, organizedAt: today } : s)),
    },
    made: cards.length - prev.cards.length,
  };
}
