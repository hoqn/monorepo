import type { AppState, Card, OrganizeDraft, PlanCheck, Session, TechniqueNote } from '../types';
import { draftFor, hasLeftToOrganize, withParked } from './organize';
import { type DateString } from './date';

/**
 * 저장한 기록 고치기·지우기(스펙 2). 모두 순수 함수다.
 *
 * 원칙 하나: **그 기록에서 나온 것은 그 기록과 함께 간다. 여러 기록이 함께 쓰는 것은 마지막 기록이 사라질 때 간다.**
 * 기록 지우기와 「고치기에서 기술 빼기」는 같은 규칙이다(지우기는 그 기록의 기술을 모두 뺀 것).
 *
 * - 내 메모(`notes`)·「내 메모」 카드: `sessionId`가 이 기록인 것만
 * - 「순서」 카드와 건너뛰며 만든 「명칭」 카드: 기술당 한 장. 그 기술을 가진 다른 기록이 하나라도 있으면(정리 전이어도) 그대로 둔다
 * - 기본 제공 카드(`isSeed`)와 계획 카드(`planId`)는 건드리지 않는다
 * - 연습 횟수는 뺀 기술마다 1 내리고 0이면 키를 지운다. PlanCheck는 지운 기록의 것만 지운다
 * - 하던 복습은 사라진 카드를 큐에서 빼고 앞쪽에서 빠진 만큼 자리를 당긴다. 다 빠지면 null
 * - 복습 기록·물어볼 것·계획·「다녀왔어요?」 답은 지우지 않는다
 */

/** 되돌리기가 바꾸는 키. 나머지 키는 그사이 바뀌었어도 건드리지 않는다 */
export const RECORD_KEYS = [
  'sessions',
  'cards',
  'notes',
  'reps',
  'planChecks',
  'reviewProgress',
  'organizeDraft',
  'parkedDrafts',
] as const;
export type RecordSnapshot = Pick<AppState, (typeof RECORD_KEYS)[number]>;

export function snapshotRecords(state: AppState): RecordSnapshot {
  return {
    sessions: state.sessions,
    cards: state.cards,
    notes: state.notes,
    reps: state.reps,
    planChecks: state.planChecks,
    reviewProgress: state.reviewProgress,
    organizeDraft: state.organizeDraft,
    // 밀려난 초안(선택 키)도 되돌린다. 없던 상태로 돌아가면 키도 없앤다(restoreRecords)
    parkedDrafts: state.parkedDrafts,
  };
}

/** 「되돌리기」. 정한 키만 바로 전 값으로 */
export function restoreRecords(state: AppState, snapshot: RecordSnapshot): AppState {
  const { parkedDrafts, ...rest } = snapshot;
  return withParked({ ...state, ...rest }, parkedDrafts ?? []);
}

export interface Loss {
  /** 함께 사라지는 메모 수(정리 초안에 쓴 글 포함, 빈 글은 세지 않음) */
  memos: number;
  cards: number;
}

const isMemoCard = (card: Card) => card.type === '내 메모';

/** 이 기록에서 이 기술들을 빼면 함께 사라지는 카드 ID와 남는 메모 */
function owned(state: AppState, session: Session, removed: string[]) {
  const others = state.sessions.filter((s) => s.id !== session.id);
  const cardIds = new Set<string>();
  const notes: AppState['notes'] = { ...state.notes };
  let memos = 0;
  new Set(removed).forEach((techniqueId) => {
    const isShared = others.some((s) => s.techniqueIds.includes(techniqueId));
    state.cards.forEach((card) => {
      // 「사범님 답」 카드는 기록이 아니라 질문에 딸린다(스펙 14). 기록을 지워도 남긴다
      if (card.techniqueId !== techniqueId || card.isSeed === true || card.planId !== undefined || card.questionId !== undefined) return;
      if (isMemoCard(card) ? card.sessionId === session.id : !isShared) cardIds.add(card.id);
    });
    const list: TechniqueNote[] = state.notes[techniqueId] ?? [];
    const rest = list.filter((n) => n.sessionId !== session.id);
    memos += list.length - rest.length;
    if (rest.length === list.length) return;
    if (rest.length === 0) delete notes[techniqueId];
    else notes[techniqueId] = rest;
  });
  return { cardIds, notes, memos };
}

/** 이 기록의 초안 중 이 기술들에 쓴 글(빈 글 제외) */
function draftWriting(draft: OrganizeDraft | null, sessionId: string, removed: string[]): number {
  if (draft === null || draft.sessionId !== sessionId) return 0;
  const written = [
    ...draft.done.filter((e) => e.memo !== null && e.memo.trim() !== '').map((e) => e.techniqueId),
    ...(draft.memo.trim() !== '' ? [draft.techniqueId] : []),
    ...(draft.held !== undefined && draft.held.memo.trim() !== '' ? [draft.held.techniqueId] : []),
    ...Object.entries(draft.kept ?? {})
      .filter(([, memo]) => memo.trim() !== '')
      .map(([id]) => id),
  ];
  return new Set(written.filter((id) => removed.includes(id))).size;
}

/** 기술을 `next`만 남기면(지우기는 []) 잃는 것. 확인 시트의 숫자 */
export function lossOf(state: AppState, session: Session, next: string[]): Loss {
  const removed = session.techniqueIds.filter((id) => !next.includes(id));
  const o = owned(state, session, removed);
  // 밀려난 초안도 센다(그 기록 것은 하나뿐이다)
  const draft = draftFor(state, session.id);
  return { memos: o.memos + draftWriting(draft, session.id, removed), cards: o.cardIds.size };
}

/** 하던 복습에서 사라진 카드를 뺀다. 이미 본 쪽에서 빠진 만큼 자리를 당기고, 다 빠지면 null */
function pruneProgress(progress: AppState['reviewProgress'], gone: Set<string>): AppState['reviewProgress'] {
  if (progress === null || gone.size === 0) return progress;
  const queue = progress.queue.filter((id) => !gone.has(id));
  if (queue.length === 0) return null;
  const index = progress.queue.slice(0, progress.index).filter((id) => !gone.has(id)).length;
  return { ...progress, queue, index };
}

/** 정리 초안에서 뺀 기술을 걷어 낸다. 기록이 사라졌으면 초안도 null */
function pruneDraft(draft: OrganizeDraft | null, session: Session | null, removed: string[]): OrganizeDraft | null {
  if (draft === null) return null;
  if (session === null) return null;
  if (draft.sessionId !== session.id || removed.length === 0) return draft;
  const next: OrganizeDraft = { ...draft, done: draft.done.filter((e) => !removed.includes(e.techniqueId)) };
  if (removed.includes(draft.techniqueId)) {
    next.techniqueId = '';
    next.memo = '';
  }
  if (draft.held !== undefined && removed.includes(draft.held.techniqueId)) delete next.held;
  if (draft.kept !== undefined) {
    const kept = Object.fromEntries(Object.entries(draft.kept).filter(([id]) => !removed.includes(id)));
    if (Object.keys(kept).length > 0) next.kept = kept;
    else delete next.kept;
  }
  return next;
}

function removeTechniques(state: AppState, session: Session, removed: string[]): AppState {
  const { cardIds, notes } = owned(state, session, removed);
  const reps = { ...state.reps };
  new Set(removed).forEach((id) => {
    const n = (reps[id] ?? 0) - 1;
    if (n > 0) reps[id] = n;
    else delete reps[id];
  });
  return {
    ...state,
    notes,
    reps,
    cards: state.cards.filter((c) => !cardIds.has(c.id)),
    reviewProgress: pruneProgress(state.reviewProgress, cardIds),
  };
}

/** 기록 지우기 */
export function deleteRecord(state: AppState, sessionId: string): AppState {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (session === undefined) return state;
  const next = removeTechniques(state, session, session.techniqueIds);
  return withParked(
    {
      ...next,
      sessions: next.sessions.filter((s) => s.id !== sessionId),
      planChecks: next.planChecks.filter((c) => c.sessionId !== sessionId),
      organizeDraft: next.organizeDraft?.sessionId === sessionId ? null : next.organizeDraft,
    },
    (next.parkedDrafts ?? []).filter((d) => d.sessionId !== sessionId),
  );
}

export interface RecordEdit {
  date: DateString;
  techniqueIds: string[];
  unknownNotes: string[];
  /** 「오늘은 대련 안 했어요」(스펙 8-5). 없으면 그대로 둔다 */
  noSparring?: boolean;
}

/**
 * 계획 답을 어떻게 할지. 시트가 정한다(날짜를 바꿔 그날 계획이 달라지면 옛 답을 지운다).
 * - keep: 손대지 않는다(날짜가 바뀌면 같은 계획의 답은 날짜만 옮긴다)
 * - set: 이 답으로 쓴다(같은 기록의 다른 계획 답은 지운다)
 * - clear: 이 기록의 계획 답을 지운다
 */
export type PlanCheckEdit = { kind: 'keep' } | { kind: 'set'; check: PlanCheck } | { kind: 'clear' };

/**
 * 기록 고치기. 뺀 기술은 지우기와 같은 규칙, 더한 기술은 연습 횟수 +1.
 * - 이미 정리한 기록에 기술을 더하면 「정리 전」으로 돌리고 정리한 기술을 `organizedTechniqueIds`에 둔다(더한 기술만 묻는다).
 *   정리한 기술이 다 빠졌어도 빈 목록으로 둔다: 이름 맞추기는 이미 물었다(스펙 8-5)
 * - 빼기만 하거나 날짜만 바꾸면 `organizedAt`은 그대로
 * - 뺐다가 다시 더한 기술은 건너뛴 적 없는 새 기술이다(`skippedTechniqueIds`에서 빠진 채)
 * - 물을 것이 남지 않으면(정리한 기술만 남았거나 다녀온 것만 남았다) 정리한 것으로 둔다. 정리한 날은 처음 날 그대로, 없으면 오늘
 * - 메모의 날짜와 `organizedAt`은 날짜를 바꿔도 옮기지 않는다
 */
export function editRecord(
  state: AppState,
  sessionId: string,
  edit: RecordEdit,
  planCheck: PlanCheckEdit,
  today: DateString,
): AppState {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (session === undefined) return state;
  const techniqueIds = [...new Set(edit.techniqueIds)];
  const removed = session.techniqueIds.filter((id) => !techniqueIds.includes(id));
  const added = techniqueIds.filter((id) => !session.techniqueIds.includes(id));
  const next = removeTechniques(state, session, removed);
  const reps = { ...next.reps };
  added.forEach((id) => {
    reps[id] = (reps[id] ?? 0) + 1;
  });

  const {
    organizedAt,
    organizedTechniqueIds,
    skippedTechniqueIds,
    ...rest
  } = session;
  const edited: Session = { ...rest, date: edit.date, techniqueIds, unknownNotes: edit.unknownNotes };
  const skipped = (skippedTechniqueIds ?? []).filter((id) => techniqueIds.includes(id));
  if (skipped.length > 0) edited.skippedTechniqueIds = skipped;
  if (edit.noSparring === true) edited.noSparring = true;
  else if (edit.noSparring === false) delete edited.noSparring;
  const kept = session.techniqueIds.filter((id) => techniqueIds.includes(id));
  /** 한 번이라도 정리한 기록인가. 기술을 더해 「정리 전」으로 돌아가 있어도(`organizedTechniqueIds`, 빈 목록 포함) 그렇다 */
  const wasOrganized = organizedAt !== undefined || organizedTechniqueIds !== undefined;
  // 이미 정리한 기술. 정리한 기록이면 남은 옛 기술 전부, 정리 전이면 전에 정리해 둔 것 중 남은 것
  const done = organizedAt !== undefined ? kept : (organizedTechniqueIds ?? []).filter((id) => techniqueIds.includes(id));
  // 이름 없이 적은 것은 고치기에서 뺄 수만 있다. 정리한 기록이면 이미 물었던 것이다
  const isAllDone = techniqueIds.every((id) => done.includes(id)) && (wasOrganized || edit.unknownNotes.length === 0);
  if (isAllDone) {
    // 묻을 것이 없다: 빼기만 했거나 날짜만 바꿨거나, 다녀온 것만 남았다(스펙 3)
    edited.organizedAt = organizedAt ?? today;
  } else if (wasOrganized) {
    // 정리 전으로 돌아가 새로 더한 기술만 묻는다(스펙 8-5). 정리한 기술이 하나도 안 남았어도 빈 목록으로 남겨
    // 이미 물었던 이름 맞추기를 다시 묻지 않는다
    edited.organizedTechniqueIds = done;
  }

  const sessions = next.sessions.map((s) => (s.id === sessionId ? edited : s));
  const others = next.planChecks.filter((c) => c.sessionId !== sessionId);
  const mine = next.planChecks.filter((c) => c.sessionId === sessionId);
  const planChecks =
    planCheck.kind === 'clear'
      ? others
      : planCheck.kind === 'set'
        ? [...others, planCheck.check]
        : [...others, ...mine.map((c) => ({ ...c, date: edit.date }))];

  return withParked(
    {
      ...next,
      reps,
      sessions,
      planChecks,
      organizeDraft: pruneDraft(next.organizeDraft, edited, removed),
    },
    (next.parkedDrafts ?? []).flatMap((d) => {
      const pruned = pruneDraft(d, edited, removed);
      return pruned === null ? [] : [pruned];
    }),
  );
}

/** 이 기록에 지금 정리할 것이 있는가(「건너뛴 기술 적기」 포함) */
export function isOrganizable(session: Session): boolean {
  return hasLeftToOrganize(session);
}

/**
 * 이름 없이 적은 것을 기술과 맞춘다. 이미 그 기록에 있는 기술이면 연습 횟수를 올리지 않는다(새로 더해질 때만).
 */
export function matchUnknownNoteState(prev: AppState, sessionId: string, noteIndex: number, techniqueId: string): AppState {
  const session = prev.sessions.find((s) => s.id === sessionId);
  if (session === undefined) return prev;
  const isNew = !session.techniqueIds.includes(techniqueId);
  const reps = isNew ? { ...prev.reps, [techniqueId]: (prev.reps[techniqueId] ?? 0) + 1 } : prev.reps;
  return {
    ...prev,
    reps,
    sessions: prev.sessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            techniqueIds: isNew ? [...s.techniqueIds, techniqueId] : s.techniqueIds,
            unknownNotes: s.unknownNotes.filter((_, i) => i !== noteIndex),
          }
        : s,
    ),
  };
}

/**
 * `sessionId`가 없는 예전 메모·「내 메모」 카드를 기록에 잇는다. 불러올 때 한 번(몇 번 돌려도 같다).
 * 메모 날짜와 `organizedAt`이 같고 그 기술을 가진 기록이 **하나뿐일 때만** 잇는다. 둘 이상이면 비워 둔다:
 * 그 메모는 기록을 지워도 남는다. 남의 메모를 지우는 것보다 남는 쪽이 낫다.
 */
export function linkMemos(state: AppState): AppState {
  const sessions = state.sessions.filter(
    (s): s is Session => typeof s === 'object' && s !== null && Array.isArray(s.techniqueIds),
  );
  const find = (techniqueId: string | undefined, date: string | undefined): string | undefined => {
    if (techniqueId === undefined || date === undefined) return undefined;
    const hits = sessions.filter((s) => s.organizedAt === date && s.techniqueIds.includes(techniqueId));
    return hits.length === 1 ? hits[0]?.id : undefined;
  };
  let changed = false;
  const cards = state.cards.map((c) => {
    if (typeof c !== 'object' || c === null || !isMemoCard(c) || c.sessionId !== undefined) return c;
    const id = find(c.techniqueId, c.memoDate);
    if (id === undefined) return c;
    changed = true;
    return { ...c, sessionId: id };
  });
  const notes = Object.fromEntries(
    Object.entries(state.notes).map(([techniqueId, list]) => [
      techniqueId,
      Array.isArray(list)
        ? list.map((n) => {
            if (typeof n !== 'object' || n === null || n.sessionId !== undefined) return n;
            const id = find(techniqueId, n.date);
            if (id === undefined) return n;
            changed = true;
            return { ...n, sessionId: id };
          })
        : list,
    ]),
  );
  return changed ? { ...state, cards, notes } : state;
}

/** 고칠 메모 하나. `notes`의 한 줄을 가리킨다 */
export interface MemoRef {
  techniqueId: string;
  date: DateString;
  memo: string;
  sessionId?: string;
}

/**
 * 적은 말 고치기(스펙 8-5). 그 메모 줄과, 그 메모로 만든 「내 메모」 카드의 뒷면을 함께 바꾼다.
 * 카드의 간격(step·dueDate)은 그대로다. 카드는 같은 기술·같은 날·같은 글(기록이 있으면 같은 기록)인 것만.
 * 빈 글로는 고치지 않는다.
 */
export function editMemoState(state: AppState, ref: MemoRef, next: string): AppState {
  const memo = next.trim();
  if (memo === '' || memo === ref.memo) return state;
  const same = (sessionId: string | undefined) => ref.sessionId === undefined || sessionId === ref.sessionId;
  const list = state.notes[ref.techniqueId] ?? [];
  let hit = false;
  const notes = list.map((n) => {
    if (hit || n.date !== ref.date || n.memo !== ref.memo || !same(n.sessionId)) return n;
    hit = true;
    return { ...n, memo };
  });
  if (!hit) return state;
  return {
    ...state,
    notes: { ...state.notes, [ref.techniqueId]: notes },
    cards: state.cards.map((c) =>
      isMemoCard(c) && c.techniqueId === ref.techniqueId && c.memoDate === ref.date && c.back === ref.memo && same(c.sessionId)
        ? { ...c, back: memo }
        : c,
    ),
  };
}
