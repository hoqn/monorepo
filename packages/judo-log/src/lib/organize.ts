import type { AppState, Card, CardType, OrganizeDraft, OrganizeEntry, Session, Technique } from '../types';
import { byId } from '../data/techniques';
import { addDays, formatNextDay, type DateString } from './date';
import { applyGrade, intervalDays, nextReviewDate, type QueueOptions } from './scheduler';
import { hasStepCard } from './step-cards';
import { withJosa } from './josa';

/**
 * 정리로 새로 만든 카드의 첫 단계. 0이라 첫 복습은 다음 날, 그다음은 3 → 7 → 14 → 30일(스펙 6-1).
 * 전에는 「정리가 1회차 복습」이라 1(3일 뒤)이었지만, 입문자에게는 「내가 쓴 문장이 다음 날 돌아온다」는 확인이
 * 복습을 이어 가게 한다(사용자 리서치 S씨). 오늘 정리한 카드를 오늘 다시 묻지는 않는다(`boostRule`).
 * 이미 있던 카드의 날짜는 옮기지 않는다.
 */
export const FIRST_STEP = 0;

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
  /** 이름 맞추기를 이미 넘겼는지 */
  isMatchSkipped: boolean;
}

/**
 * 이 기록에서 지금 정리할 기술. 이미 정리한 기록이면 「기억 안 나요」로 넘긴 기술만, 정리 전이면 아직 정리하지 않은 기술
 * (정리한 뒤 기술을 더해 「정리 전」으로 돌아간 기록은 더한 기술만).
 */
export function techniquesToOrganize(session: Session): string[] {
  if (session.organizedAt !== undefined) return [...new Set(session.skippedTechniqueIds ?? [])];
  const done = session.organizedTechniqueIds ?? [];
  return [...new Set(session.techniqueIds)].filter((id) => !done.includes(id));
}

/**
 * 이 기록에서 정리할 것(할 일 줄과 Dock 시간 어림이 센다, 스펙 8-5). 한 번 정리한 기록이면 이름 맞추기는 이미 물었으니
 * 이름 없이 적은 것은 세지 않는다.
 */
export function organizeWork(session: Session): { techniqueIds: string[]; unknownNotes: number } {
  const wasOrganized = session.organizedAt !== undefined || session.organizedTechniqueIds !== undefined;
  return { techniqueIds: techniquesToOrganize(session), unknownNotes: wasOrganized ? 0 : session.unknownNotes.length };
}

/**
 * 이번 정리에서 묻지 않는 이 기록의 기술을 알리는 줄(복습 흐름 5, PO 결정 2026-12-16). 보조 글자 한 줄씩.
 * 개수 제한이 있는 것이 아니다: 정리한(또는 건너뛴) 기록에 기록 고치기로 기술을 더하면 더한 기술만 묻는다(스펙 8-5, `editRecord`).
 * 그래서 「업어치기·안다리후리기」 기록인데 안다리후리기만 물으면 왜인지 몰랐다.
 * - 이미 정리한 기술: 「업어치기는 전에 정리했어요」
 * - 건너뛴 기술: 「업어치기는 건너뛰었어요 · 기록 고치기에서 적을 수 있어요」(「건너뛴 기술 적기」로 돌아온다)
 * 기술이 여럿이면 「업어치기·밭다리후리기는 …」으로 묶는다. 「건너뛴 기술 적기」로 들어온 정리(`organizedAt`이 있음)에는 없다.
 */
export function notAskedLines(session: Session): string[] {
  if (session.organizedAt !== undefined || session.organizedTechniqueIds === undefined) return [];
  const asking = new Set(techniquesToOrganize(session));
  const skipped = new Set(session.skippedTechniqueIds ?? []);
  const others = [...new Set(session.techniqueIds)].filter((id) => !asking.has(id));
  const names = (ids: string[]) => withJosa(ids.map((id) => byId(id)?.ko ?? id).join('·'), '는');
  const done = others.filter((id) => !skipped.has(id));
  const left = others.filter((id) => skipped.has(id));
  return [
    ...(done.length > 0 ? [`${names(done)} 전에 정리했어요`] : []),
    ...(left.length > 0 ? [`${names(left)} 건너뛰었어요 · 기록 고치기에서 적을 수 있어요`] : []),
  ];
}

/**
 * 정리 순서(8차 써 보기 1, PO 결정). 방금 고른 기록(`leadId`, 저장 화면의 「지금 정리하기」) → 오늘 기록 → 밀린 지난 기록(원래 순서).
 * 전에는 늘 가장 오래된 기록부터라, 오늘 막 남기고 정리하러 가면 지난 기록부터 나왔다.
 */
export function organizeOrder(pending: Session[], today: DateString, leadId?: string | null): Session[] {
  const rank = (s: Session) => (s.id === leadId ? 0 : s.date === today ? 1 : 2);
  return pending
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map(({ s }) => s);
}

/** 정리할 기술 이름 한 줄. 둘까지는 「·」로, 셋부터는 「외 N개」. 이름 없는 것만 있으면 「이름 없이 적은 것 N개」 */
export function organizeSubject(session: Session): string {
  const { techniqueIds, unknownNotes } = organizeWork(session);
  const names = techniqueIds.map((id) => byId(id)?.ko ?? id);
  if (names.length === 0) return unknownNotes > 0 ? `이름 없이 적은 것 ${unknownNotes}개` : '';
  const shown = names.length <= 2 ? names.join('·') : `${names[0]} 외 ${names.length - 1}개`;
  return unknownNotes > 0 && names.length <= 2 ? `${shown} 외 ${unknownNotes}개` : shown;
}

/** 어느 날 기록인지 짧게: 「오늘」 / 「어제」 / 「12/12」 */
export function organizeDay(date: DateString, today: DateString): string {
  if (date === today) return '오늘';
  if (addDays(date, 1) === today) return '어제';
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

/** 홈 「정리하기」 버튼·할 일 줄에 붙는 대상(8차 써 보기 1): 「오늘 · 어깨로메치기」, 「12/12 · 안다리후리기」 */
export function organizeLead(session: Session, today: DateString): string {
  const subject = organizeSubject(session);
  const day = organizeDay(session.date, today);
  return subject === '' ? day : `${day} · ${subject}`;
}

/** Dock에 붙일 대상: 어느 날과 첫 기술 이름 하나(이름이 없으면 「이름 맞추기」) */
export function organizeTargetOf(session: Session, today: DateString): { day: string; name: string } {
  const { techniqueIds } = organizeWork(session);
  const first = techniqueIds[0];
  return { day: organizeDay(session.date, today), name: first !== undefined ? (byId(first)?.ko ?? first) : '이름 맞추기' };
}

/** 이 기록 하나를 정리하는 데 드는 기술 수(시간 어림용, 이름 맞추기도 하나로 센다) */
export function organizeCount(session: Session): number {
  const work = organizeWork(session);
  return work.techniqueIds.length + work.unknownNotes;
}

/** 정리할 것이 남은 기록인가. 정리 전이거나, 정리했어도 건너뛴 기술이 남았다 */
export function hasLeftToOrganize(session: Session): boolean {
  return session.organizedAt === undefined || (session.skippedTechniqueIds ?? []).length > 0;
}

/**
 * 기록과 초안에서 지금 쓸 기술을 정한다. 다른 기록의 초안은 무시하고, 초안이 가리키는 기술이 기록에서 빠졌으면
 * 아직 안 쓴 첫 기술부터 시작한다.
 */
export function resumeOrganize(session: Session, draft: OrganizeDraft | null): OrganizeStep {
  const ids = techniquesToOrganize(session);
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
  if (memo === '' && mine?.held !== undefined && mine.held.techniqueId === techniqueId) memo = mine.held.memo;
  // 「이 기술은 건너뛰기」로 넘기며 남겨 둔 글(스펙 8-5)
  if (memo === '' && techniqueId !== undefined) memo = mine?.kept?.[techniqueId] ?? '';

  return {
    techniqueId,
    memo,
    done,
    position: done.length + 1,
    total: ids.length,
    isLast: done.length + 1 >= ids.length,
    isMatchSkipped: mine?.isMatchSkipped === true,
  };
}

/** 지금 기술을 쓰고 있는 초안. 이 기록의 초안에 딸린 것(이름 맞추기를 넘긴 것, 맡아 둔 글)은 그대로 들고 간다. */
export function writingDraft(
  session: Session,
  draft: OrganizeDraft | null,
  now: Pick<OrganizeDraft, 'techniqueId' | 'memo' | 'done'>,
): OrganizeDraft {
  const mine = draft !== null && draft.sessionId === session.id ? draft : null;
  const next: OrganizeDraft = { sessionId: session.id, techniqueId: now.techniqueId, memo: now.memo, done: now.done };
  if (mine?.isMatchSkipped === true) next.isMatchSkipped = true;
  // 맡아 둔 글의 기술을 쓰기 시작했거나 이미 넘겼으면 더 들고 있지 않는다.
  if (
    mine?.held !== undefined &&
    mine.held.techniqueId !== now.techniqueId &&
    !now.done.some((e) => e.techniqueId === mine.held?.techniqueId)
  ) {
    next.held = mine.held;
  }
  // 건너뛰며 남긴 글. 그 기술을 다시 쓰기 시작했거나(글은 이제 `memo`에 있다) 메모로 답했으면 더 들고 있지 않는다
  const kept = Object.entries(mine?.kept ?? {}).filter(
    ([id]) => id !== now.techniqueId && !now.done.some((e) => e.techniqueId === id && e.memo !== null),
  );
  if (kept.length > 0) next.kept = Object.fromEntries(kept);
  return next;
}

/**
 * 「이 기술은 건너뛰기」를 누를 때의 초안. 적던 글이 있으면 `kept`에 남겨 「건너뛴 기술 적기」로 돌아오면 그대로 있게 한다(스펙 8-5).
 */
export function keepTyped(draft: OrganizeDraft): OrganizeDraft {
  if (draft.techniqueId === '' || draft.memo.trim() === '') return draft;
  return { ...draft, kept: { ...draft.kept, [draft.techniqueId]: draft.memo } };
}

/** 기술을 넘긴 뒤의 초안. 다음 기술은 ID로 다시 고른다(아직 안 넘긴 첫 기술). */
export function advanceDraft(session: Session, draft: OrganizeDraft | null, done: OrganizeEntry[]): OrganizeDraft {
  const base = writingDraft(session, draft, { techniqueId: '', memo: '', done });
  const next = resumeOrganize(session, base);
  return writingDraft(session, base, { techniqueId: next.techniqueId ?? '', memo: next.memo, done });
}

/** 이 초안에 쓰던 글이 있는가(쓰는 중·넘긴 기술의 글·맡아 둔 글·건너뛰며 남긴 글) */
export function hasDraftWriting(draft: OrganizeDraft): boolean {
  return (
    draft.memo.trim() !== '' ||
    draft.done.some((e) => e.memo !== null && e.memo.trim() !== '') ||
    (draft.held !== undefined && draft.held.memo.trim() !== '') ||
    Object.values(draft.kept ?? {}).some((m) => m.trim() !== '')
  );
}

/** 이 기록의 초안: 지금 쓰는 초안이 이 기록 것이면 그것, 아니면 밀려나 있던 것 */
export function draftFor(
  state: Pick<AppState, 'organizeDraft' | 'parkedDrafts'>,
  sessionId: string,
): OrganizeDraft | null {
  if (state.organizeDraft?.sessionId === sessionId) return state.organizeDraft;
  return state.parkedDrafts?.find((d) => d.sessionId === sessionId) ?? null;
}

/**
 * 초안 쓰기. 다른 기록의 초안을 쓰고 있었고 거기 글이 있으면 덮지 않고 `parkedDrafts`로 밀어 둔다(8차 써 보기 후속:
 * 지난 기록을 쓰다 나가 오늘 기록을 먼저 정리하면 지난 기록 글이 사라졌다). 이 기록의 밀려난 초안은 이제 지금 초안이 된다.
 */
export function writeDraftState<S extends Pick<AppState, 'organizeDraft' | 'parkedDrafts'>>(prev: S, next: OrganizeDraft): S {
  const now = prev.organizeDraft;
  const parked = (prev.parkedDrafts ?? []).filter((d) => d.sessionId !== next.sessionId && d.sessionId !== now?.sessionId);
  if (now !== null && now.sessionId !== next.sessionId && hasDraftWriting(now)) parked.push(now);
  const { parkedDrafts: _old, ...rest } = prev;
  return { ...(rest as S), organizeDraft: next, ...(parked.length > 0 ? { parkedDrafts: parked } : {}) };
}

/** 밀려난 초안 목록을 고쳐 쓴다. 비면 키를 지운다 */
export function withParked<S extends Pick<AppState, 'parkedDrafts'>>(state: S, parked: OrganizeDraft[]): S {
  const { parkedDrafts: _old, ...rest } = state;
  return { ...(rest as S), ...(parked.length > 0 ? { parkedDrafts: parked } : {}) };
}

/** 되돌릴 때 건너뛰기 전 값으로 돌리는 키. 정리가 끝난 뒤의 되돌리기에만 쓴다. */
export type OrganizeSlice = Pick<AppState, 'cards' | 'notes' | 'sessions'>;

/**
 * 「되돌리기」. 건너뛴 기술의 초안을 되살린다. 정리가 끝나 카드까지 생겼으면 `before`로 세 키만 되돌린다.
 * 그사이 다음 기술에 쓴 글은 버리지 않고 맡아 둔다.
 */
export function undoSkipState(prev: AppState, draft: OrganizeDraft, before: OrganizeSlice | null): AppState {
  const now = prev.organizeDraft;
  const typed =
    now !== null && now.sessionId === draft.sessionId && now.techniqueId !== draft.techniqueId && now.memo.trim() !== ''
      ? { held: { techniqueId: now.techniqueId, memo: now.memo } }
      : {};
  // 다른 기록의 초안을 쓰던 중이면 덮지 않고 밀어 둔다
  return writeDraftState(
    { ...prev, ...(before === null ? {} : { cards: before.cards, notes: before.notes, sessions: before.sessions }) },
    { ...draft, ...typed },
  );
}

/** 저장된 초안 확인. 없어졌거나 이미 정리한 기록의 초안, 형태가 깨진 초안은 버리고 살릴 수 있는 메모는 살린다. */
export function sanitizeOrganizeDraft(value: unknown, sessions: Session[]): OrganizeDraft | null {
  if (!isRecord(value) || typeof value.sessionId !== 'string') return null;
  const { sessionId } = value;
  if (!sessions.some((s) => isRecord(s) && s.id === sessionId && hasLeftToOrganize(s))) return null;
  const draft: OrganizeDraft = {
    sessionId,
    techniqueId: typeof value.techniqueId === 'string' ? value.techniqueId : '',
    memo: typeof value.memo === 'string' ? value.memo : '',
    done: (Array.isArray(value.done) ? value.done : []).flatMap((e: unknown): OrganizeEntry[] =>
      isRecord(e) && typeof e.techniqueId === 'string' && (typeof e.memo === 'string' || e.memo === null)
        ? [{ techniqueId: e.techniqueId, memo: e.memo }]
        : [],
    ),
  };
  if (value.isMatchSkipped === true) draft.isMatchSkipped = true;
  const { held } = value;
  if (isRecord(held) && typeof held.techniqueId === 'string' && typeof held.memo === 'string') {
    draft.held = { techniqueId: held.techniqueId, memo: held.memo };
  }
  const { kept } = value;
  if (isRecord(kept)) {
    const entries = Object.entries(kept).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1].trim() !== '');
    if (entries.length > 0) draft.kept = Object.fromEntries(entries);
  }
  return draft;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stepCardFront(tech: Technique): string {
  return `${tech.ko}를 ${tech.steps.length}단계로 떠올려 보세요`;
}

/** 건너뛴 기술의 기본 카드. 앱이 이미 가진 글만 쓴다(표준 설명은 지어내지 않는다). */
function defaultCardContent(tech: Technique): Pick<Card, 'type' | 'front' | 'back'> {
  if (tech.steps.length > 0) return { type: '순서', front: stepCardFront(tech) };
  if (tech.description !== undefined) {
    return { type: '명칭', front: `${tech.ko}, 어떤 기술이었어요?`, back: tech.description };
  }
  return { type: '명칭', front: `도장에서 「${tech.jp}」라고 하면 어떤 기술이에요?`, back: `${tech.ko} · ${tech.kanji}` };
}

/**
 * 건너뛴 기술에서 다시 볼, 이미 있는 카드 하나: 가장 최근 「내 메모」 → 「순서」 → 예전에 건너뛰며 만든 「명칭」.
 * 기본 제공 카드(`isSeed`)는 세지 않는다.
 */
function cardToPull(cards: Card[], tech: Technique): Card | undefined {
  const own = cards.filter((c) => c.techniqueId === tech.id && c.isSeed !== true);
  return (
    own.filter((c) => c.type === '내 메모').at(-1) ??
    own.find((c) => c.type === '순서') ??
    own.find((c) => c.front === defaultCardContent(tech).front)
  );
}

/**
 * 정리 끝 → 카드 생성. 사용자가 쓴 문장이 그대로 '내 메모' 카드의 뒷면이 된다.
 * 이게 없으면 정리할 이유가 없어서 루프가 안 닫힌다.
 * '순서' 카드는 표준 단계가 있고 아직 그 기술의 '순서' 카드가 없을 때만 함께 만든다.
 * 이미 있으면 그 카드의 간격(step·dueDate)은 건드리지 않는다.
 *
 * 건너뛴 기술(memo가 null)은 카드 하나만 내일 다시 보게 한다. 이미 있는 카드가 있으면 새로 만들지 않고 그것을 당긴다.
 * 복습도 메모도 아니라서 `reviewLog`와 `notes`에는 남기지 않는다.
 *
 * 이 기록의 초안은 여기서 지운다.
 *
 * `made`는 실제로 만든 카드 수(당긴 카드는 빼고). 화면의 「카드 N장이 생겼어요」가 이 값을, 그 아래 종류 한 줄(`madeKindsLine`)이
 * `madeCards`를 쓴다.
 */
export function organizeState(
  prev: AppState,
  sessionId: string,
  entries: OrganizeEntry[],
  today: DateString,
  createCardId: () => string,
): { state: AppState; made: number; madeCards: Card[] } {
  const cards: Card[] = [...prev.cards];
  const notes = { ...prev.notes };
  const skippedTechniqueIds: string[] = [];
  const alreadySkipped = new Set(prev.sessions.find((s) => s.id === sessionId)?.skippedTechniqueIds ?? []);
  const firstReviewDate = addDays(today, intervalDays(FIRST_STEP));

  entries.forEach((entry) => {
    const tech = byId(entry.techniqueId);
    if (tech === undefined) return;

    if (entry.memo === null) {
      skippedTechniqueIds.push(tech.id);
      // 나중에 적으려다 또 「기억 안 나요」: 이미 한 번 당겼으니 카드는 그대로 둔다(스펙 2)
      if (alreadySkipped.has(tech.id)) return;
      const existing = cardToPull(cards, tech);
      // 「다시 볼래요」와 같은 자리(step 0, 내일). 방금 모른다고 한 것을 바로 다시 묻지 않는다.
      if (existing !== undefined) {
        cards[cards.indexOf(existing)] = { ...applyGrade(existing, 0, today), organizedAt: today };
      } else {
        const fresh = { id: createCardId(), techniqueId: tech.id, ...defaultCardContent(tech), step: 0, dueDate: today };
        cards.push({ ...applyGrade(fresh, 0, today), organizedAt: today });
      }
      return;
    }

    cards.push({
      id: createCardId(),
      techniqueId: tech.id,
      type: '내 메모',
      front: `${tech.ko} — 내가 적어둔 포인트는?`,
      back: entry.memo,
      memoDate: today,
      step: FIRST_STEP,
      dueDate: firstReviewDate,
      organizedAt: today,
      sessionId,
    });

    if (tech.steps.length > 0 && !hasStepCard(cards, tech.id)) {
      cards.push({
        id: createCardId(),
        techniqueId: tech.id,
        type: '순서',
        front: stepCardFront(tech),
        step: FIRST_STEP,
        dueDate: firstReviewDate,
        organizedAt: today,
      });
    }

    notes[tech.id] = [{ memo: entry.memo, date: today, sessionId }, ...(notes[tech.id] ?? [])];
  });

  const sessions = prev.sessions.map((s) =>
    s.id === sessionId ? organizedSession(s, entries, skippedTechniqueIds, today) : s,
  );
  const left = sessions.find((s) => s.id === sessionId)?.skippedTechniqueIds ?? [];
  // 이 기록의 초안은 지금 것이든 밀려나 있던 것이든 건너뛴 기술의 글만 남긴다
  const parkedMine = prev.parkedDrafts?.find((d) => d.sessionId === sessionId);
  const parkedKept = parkedMine !== undefined ? keptDraft(parkedMine, left) : null;
  const parked = [
    ...(prev.parkedDrafts ?? []).filter((d) => d.sessionId !== sessionId),
    ...(parkedKept !== null ? [parkedKept] : []),
  ];
  return {
    state: withParked(
      {
        ...prev,
        cards,
        notes,
        sessions,
        organizeDraft: prev.organizeDraft?.sessionId === sessionId ? keptDraft(prev.organizeDraft, left) : prev.organizeDraft,
      },
      parked,
    ),
    made: cards.length - prev.cards.length,
    madeCards: cards.slice(prev.cards.length),
  };
}

/**
 * 정리가 끝난 뒤 이 기록에 남길 초안. 건너뛴 기술에 적다 만 글이 있으면(마지막 기술을 적다 건너뛴 것 포함) 그것만 남긴다(스펙 8-5).
 */
function keptDraft(draft: OrganizeDraft, skipped: string[]): OrganizeDraft | null {
  const kept = Object.entries(keepTyped(draft).kept ?? {}).filter(([id, memo]) => skipped.includes(id) && memo.trim() !== '');
  if (kept.length === 0) return null;
  return { sessionId: draft.sessionId, techniqueId: '', memo: '', done: [], kept: Object.fromEntries(kept) };
}

/**
 * 정리를 끝낸 기록. 처음 정리한 날(`organizedAt`)은 그대로 두고(건너뛴 기술을 나중에 적어도 그날 정리한 것은 사실이다),
 * 건너뛴 목록은 이번에 답한 기술을 빼고 이번에 건너뛴 것을 더한다. 「정리 전」으로 돌아갔던 표시는 지운다.
 */
function organizedSession(session: Session, entries: OrganizeEntry[], skipped: string[], today: DateString): Session {
  const { organizedTechniqueIds: _done, skippedTechniqueIds: before = [], ...rest } = session;
  const answered = new Set(entries.map((e) => e.techniqueId));
  const left = [...new Set([...before.filter((id) => !answered.has(id)), ...skipped])].filter((id) =>
    session.techniqueIds.includes(id),
  );
  return { ...rest, organizedAt: session.organizedAt ?? today, ...(left.length > 0 ? { skippedTechniqueIds: left } : {}) };
}

/**
 * 방금 메모를 쓴 기술의 새 카드가 처음 나오는 날. 날이 다르면 가장 이른 날.
 * 건너뛴 기술은 세지 않으므로 모두 건너뛰었으면 null이다.
 */
export function firstReviewDate(cards: Card[], memoTechniqueIds: string[], options: QueueOptions): DateString | null {
  const dates = cards
    .filter(
      (c) =>
        c.type === '내 메모' &&
        c.organizedAt === options.today &&
        c.techniqueId !== undefined &&
        memoTechniqueIds.includes(c.techniqueId),
    )
    .map((c) => nextReviewDate(c, options))
    .sort();
  return dates[0] ?? null;
}

/**
 * 정리 끝 문구(스펙 6-4, 복습 흐름 2). `date`는 `firstReviewDate` 값. 복습 끝과 같은 날짜 말(`formatNextDay`)로
 * 「내일 복습에 먼저 나와요」 / 「12월 23일(수) 복습에 먼저 나와요」. 메모를 쓴 카드가 없으면(모두 건너뜀) null
 */
export function organizedCopy(date: DateString | null, today: DateString): string | null {
  return date === null ? null : `${formatNextDay(today, date)} 복습에 먼저 나와요`;
}

/** 생긴 카드 종류의 화면 이름(정리 끝 「내 문장 1장 · 단계 1장」, 복습 흐름 6) */
const MADE_KIND_LABEL: Record<CardType, string> = {
  '내 메모': '내 문장',
  순서: '단계',
  명칭: '이름',
  상황: '상황',
  심상: '떠올리기',
  // 정리 흐름에서는 안 만든다(스펙 14). 타입상 둔다
  '사범님 답': '사범님 답',
};

/** 정리로 새로 생긴 카드를 종류별로 한 줄(「내 문장 1장 · 단계 1장」). 생긴 카드가 없으면 null */
export function madeKindsLine(made: Card[]): string | null {
  const order: CardType[] = ['내 메모', '순서', '명칭', '상황', '심상'];
  const parts = order
    .map((type) => ({ type, n: made.filter((c) => c.type === type).length }))
    .filter(({ n }) => n > 0)
    .map(({ type, n }) => `${MADE_KIND_LABEL[type]} ${n}장`);
  return parts.length === 0 ? null : parts.join(' · ');
}

/**
 * 「오늘 만든 카드 보기」 끝 제목(9차 써 보기 3). 그 카드들이 실제로 처음 나오는 날(`nextReviewDate`, 큐와 같은 판정)로
 * 「내일 복습에 나와요」 / 「12월 23일(수) 복습에 나와요」. 오늘 큐에 이미 들어 있으면 「오늘 복습에 나와요」
 */
export function previewEndTitle(cards: Card[], options: QueueOptions): string {
  const first = cards.map((c) => nextReviewDate(c, options)).sort()[0];
  if (first === undefined) return '다 봤어요';
  return first <= options.today ? '오늘 복습에 나와요' : `${formatNextDay(options.today, first)} 복습에 나와요`;
}
