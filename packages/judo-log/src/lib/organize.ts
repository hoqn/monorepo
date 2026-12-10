import type { AppState, Card, OrganizeDraft, OrganizeEntry, Session } from '../types';
import { byId } from '../data/techniques';
import type { DateString } from './date';
import { hasStepCard } from './step-cards';

/** 정리 화면이 지금 보여 줄 자리 */
export interface OrganizeStep {
  /** 정리할 기술이 하나도 없으면 undefined */
  techniqueId: string | undefined;
  memo: string;
  done: OrganizeEntry[];
  /** 1부터 */
  position: number;
  total: number;
  isLast: boolean;
}

/**
 * 기록과 초안에서 지금 쓸 기술을 정한다. 다른 기록의 초안은 무시하고, 초안이 가리키는 기술이 기록에서 빠졌으면
 * 아직 안 쓴 첫 기술부터 시작한다.
 */
export function resumeOrganize(session: Session, draft: OrganizeDraft | null): OrganizeStep {
  const ids = [...new Set(session.techniqueIds)];
  const mine = draft !== null && draft.sessionId === session.id ? draft : null;
  const memos = new Map((mine?.done ?? []).map((e) => [e.techniqueId, e.memo]));
  let done = ids.flatMap((id): OrganizeEntry[] => {
    const memo = memos.get(id);
    return memo === undefined ? [] : [{ techniqueId: id, memo }];
  });

  const left = ids.filter((id) => !memos.has(id));
  let techniqueId: string | undefined = left[0];
  let memo = '';
  if (mine !== null && left.includes(mine.techniqueId)) {
    techniqueId = mine.techniqueId;
    memo = mine.memo;
  } else if (techniqueId === undefined) {
    // 다 쓰고 못 끝낸 초안(기록에서 기술이 빠진 경우). 마지막 것을 다시 열어 「정리 끝내기」를 누를 수 있게 한다.
    const last = done.at(-1);
    done = done.slice(0, -1);
    techniqueId = last?.techniqueId;
    memo = last?.memo ?? '';
  }

  return { techniqueId, memo, done, position: done.length + 1, total: ids.length, isLast: done.length + 1 >= ids.length };
}

/** 저장된 초안 확인. 없어졌거나 이미 정리한 기록의 초안, 형태가 깨진 초안은 버리고 살릴 수 있는 메모는 살린다. */
export function sanitizeOrganizeDraft(value: unknown, sessions: Session[]): OrganizeDraft | null {
  if (!isRecord(value) || typeof value.sessionId !== 'string') return null;
  const { sessionId } = value;
  if (!sessions.some((s) => isRecord(s) && s.id === sessionId && s.organizedAt === undefined)) return null;
  return {
    sessionId,
    techniqueId: typeof value.techniqueId === 'string' ? value.techniqueId : '',
    memo: typeof value.memo === 'string' ? value.memo : '',
    done: (Array.isArray(value.done) ? value.done : []).flatMap((e: unknown): OrganizeEntry[] =>
      isRecord(e) && typeof e.techniqueId === 'string' && typeof e.memo === 'string'
        ? [{ techniqueId: e.techniqueId, memo: e.memo }]
        : [],
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 정리 끝 → 카드 생성. 사용자가 쓴 문장이 그대로 '내 메모' 카드의 뒷면이 된다.
 * 이게 없으면 정리할 이유가 없어서 루프가 안 닫힌다.
 * '순서' 카드는 표준 단계가 있고 아직 그 기술의 '순서' 카드가 없을 때만 함께 만든다.
 * 이미 있으면 그 카드의 간격(step·dueDate)은 건드리지 않는다.
 *
 * 이 기록의 초안은 여기서 지운다.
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
      organizeDraft: prev.organizeDraft?.sessionId === sessionId ? null : prev.organizeDraft,
    },
    made: cards.length - prev.cards.length,
  };
}
