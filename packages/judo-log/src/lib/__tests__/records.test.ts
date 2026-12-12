import { describe, expect, it } from 'vitest';
import type { AppState, Card, OrganizeDraft, PlanCheck, Session } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { reconcile, upgrade } from '../migrate';
import { organizeState, resumeOrganize, sanitizeOrganizeDraft, techniquesToOrganize } from '../organize';
import {
  deleteRecord,
  editRecord,
  linkMemos,
  lossOf,
  matchUnknownNoteState,
  restoreRecords,
  snapshotRecords,
} from '../records';
import { createInitialState } from '../storage';
import { v1Fixture } from './fixtures';

const TODAY = '2026-12-11';
const A = 'seoi-nage'; // 표준 단계가 있는 기술
const B = 'o-soto-gari';
const C = 'uki-goshi';

const session = (id: string, techniqueIds: string[], over: Partial<Session> = {}): Session => ({
  id,
  date: '2026-12-05',
  techniqueIds,
  unknownNotes: [],
  ...over,
});
const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${(n += 1)}`;
};
const base = (sessions: Session[], over: Partial<AppState> = {}): AppState => ({
  ...createInitialState(TODAY),
  cards: [],
  sessions,
  reps: Object.fromEntries([...new Set(sessions.flatMap((s) => s.techniqueIds))].map((id) => [id, sessions.filter((s) => s.techniqueIds.includes(id)).length])),
  ...over,
});
/** 정리를 끝낸 상태. memo가 null이면 건너뜀 */
const organize = (state: AppState, sessionId: string, answers: [string, string | null][], day = TODAY) =>
  organizeState(
    state,
    sessionId,
    answers.map(([techniqueId, memo]) => ({ techniqueId, memo })),
    day,
    counter(`${sessionId}-${day}`),
  ).state;
const stepCards = (s: AppState, id: string) => s.cards.filter((c) => c.techniqueId === id && c.type === '순서');
const memoCards = (s: AppState) => s.cards.filter((c) => c.type === '내 메모');
const keep = { kind: 'keep' } as const;

describe('기록 지우기', () => {
  it('완료 1: A를 지우면 A의 메모·카드만, B까지 지우면 「순서」 카드도 없어진다', () => {
    let s = base([session('a', [A]), session('b', [A], { date: '2026-12-08' })]);
    s = organize(s, 'a', [[A, '깃 잡기']], '2026-12-05');
    s = organize(s, 'b', [[A, '허리 넣기']], '2026-12-08');
    const step = stepCards(s, A);
    expect(step).toHaveLength(1);

    const afterA = deleteRecord(s, 'a');
    expect(afterA.sessions.map((x) => x.id)).toEqual(['b']);
    expect(memoCards(afterA).map((c) => c.back)).toEqual(['허리 넣기']);
    expect(afterA.notes[A]?.map((n) => n.memo)).toEqual(['허리 넣기']);
    expect(stepCards(afterA, A)).toEqual(step); // 간격 그대로
    expect(afterA.reps[A]).toBe(1);

    const afterB = deleteRecord(afterA, 'b');
    expect(stepCards(afterB, A)).toHaveLength(0);
    expect(memoCards(afterB)).toHaveLength(0);
    expect(afterB.notes[A]).toBeUndefined();
    expect(afterB.reps[A]).toBeUndefined();
  });

  it('다른 기록이 정리 전이어도 「순서」 카드는 남고, 그 기록을 정리할 때 새로 만들지 않는다', () => {
    let s = base([session('a', [A]), session('b', [A], { date: '2026-12-08' })]);
    s = organize(s, 'a', [[A, '깃 잡기']]);
    s = deleteRecord(s, 'a');
    expect(stepCards(s, A)).toHaveLength(1);
    s = organize(s, 'b', [[A, '다시']]);
    expect(stepCards(s, A)).toHaveLength(1);
  });

  it('기본 제공 카드와 계획 카드, 복습 기록·물어볼 것·계획·checkins는 건드리지 않는다', () => {
    const seed: Card = { id: 'seed', techniqueId: A, type: '명칭', front: '?', step: 1, dueDate: TODAY, isSeed: true };
    let s = base([session('a', [A])], {
      reviewLog: [{ cardId: 'seed', date: TODAY, grade: 2 }] as AppState['reviewLog'],
      checkins: { '2026-12-05': 'went' } as unknown as AppState['checkins'],
    });
    s = { ...s, cards: [seed, ...s.cards] };
    s = organize(s, 'a', [[A, '메모']]);
    const out = deleteRecord(s, 'a');
    expect(out.cards.find((c) => c.id === 'seed')).toEqual(seed);
    expect(out.reviewLog).toBe(s.reviewLog);
    expect(out.checkins).toBe(s.checkins);
    expect(out.plans).toBe(s.plans);
    expect(out.questions).toBe(s.questions);
    expect(out.cards.filter((c) => c.planId !== undefined)).toEqual(s.cards.filter((c) => c.planId !== undefined));
  });

  it('그 기록의 PlanCheck만 지운다', () => {
    const check = (id: string, sessionId: string): PlanCheck => ({
      id,
      planId: 'p',
      sessionId,
      date: '2026-12-05',
      reach: null,
      blankMoments: [],
      updatedAt: '2026-12-05',
    }) as unknown as PlanCheck;
    const s = base([session('a', [A]), session('b', [B])], { planChecks: [check('c1', 'a'), check('c2', 'b')] });
    expect(deleteRecord(s, 'a').planChecks.map((c) => c.id)).toEqual(['c2']);
  });

  it('완료 4: 복습 3번째에서 나온 뒤 이미 본 카드의 기록을 지우면 같은 카드에서 이어진다', () => {
    let s = base([session('a', [A]), session('b', [B, C])]);
    s = organize(s, 'a', [[A, '메모 A']]);
    s = organize(s, 'b', [[B, '메모 B'], [C, '메모 C']]);
    const aCards = s.cards.filter((c) => c.techniqueId === A).map((c) => c.id);
    const bCards = s.cards.filter((c) => c.techniqueId !== A).map((c) => c.id);
    // 앞 두 장(본 것)이 A, 세 번째부터 B
    const queue = [...aCards, ...bCards];
    s = { ...s, reviewProgress: { queue, index: 2, date: TODAY } };
    const out = deleteRecord(s, 'a');
    expect(out.reviewProgress?.queue).toEqual(bCards);
    expect(out.reviewProgress?.queue[out.reviewProgress.index]).toBe(queue[2]);
  });

  it('큐의 카드가 모두 사라지면 하던 복습은 null', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '메모']]);
    s = { ...s, reviewProgress: { queue: s.cards.map((c) => c.id), index: 1, date: TODAY } };
    expect(deleteRecord(s, 'a').reviewProgress).toBeNull();
  });

  it('완료 6: 정리 도중 나온 기록을 지우면 초안도 바로 없어진다', () => {
    const draft: OrganizeDraft = { sessionId: 'a', techniqueId: A, memo: '쓰던 글', done: [] };
    const s = base([session('a', [A]), session('b', [B])], { organizeDraft: draft });
    expect(deleteRecord(s, 'a').organizeDraft).toBeNull();
    // 다른 기록의 초안은 그대로
    expect(deleteRecord(s, 'b').organizeDraft).toEqual(draft);
  });

  it('완료 5: 지우고 되돌리면 저장값이 지우기 전과 같다', () => {
    let s = base([session('a', [A, B]), session('b', [A])]);
    s = organize(s, 'a', [[A, '메모'], [B, null]]);
    s = {
      ...s,
      reviewProgress: { queue: s.cards.map((c) => c.id), index: 1, date: TODAY },
      organizeDraft: { sessionId: 'b', techniqueId: A, memo: '쓰는 중', done: [] },
    };
    const before = JSON.stringify(s);
    const snap = snapshotRecords(s);
    const deleted = deleteRecord(s, 'a');
    expect(JSON.stringify(deleted)).not.toBe(before);
    expect(JSON.stringify(restoreRecords(deleted, snap))).toBe(before);
  });

  it('되돌리기는 정한 키만 바꾼다(그사이 바뀐 설정·복습 기록은 그대로)', () => {
    const s = base([session('a', [A])]);
    const snap = snapshotRecords(s);
    const later = { ...deleteRecord(s, 'a'), settings: { ...s.settings, autoplayVideo: false }, planOffWeeks: ['2026-12-07'] };
    const out = restoreRecords(later, snap);
    expect(out.sessions).toBe(s.sessions);
    expect(out.settings.autoplayVideo).toBe(false);
    expect(out.planOffWeeks).toEqual(['2026-12-07']);
  });
});

describe('확인 시트의 숫자', () => {
  it('이 기록에서 쓴 메모와 함께 사라질 카드를 센다. 초안에 쓴 글도 세고 빈 글은 세지 않는다', () => {
    let s = base([session('a', [A, B, C]), session('b', [B])]);
    s = organize(s, 'a', [[A, '메모 A']]);
    // 정리를 다시 열어 B를 쓰는 중, C는 빈 글
    s = {
      ...s,
      sessions: s.sessions.map((x) => (x.id === 'a' ? { ...x, organizedAt: undefined, organizedTechniqueIds: [A] } : x)),
      organizeDraft: { sessionId: 'a', techniqueId: C, memo: '   ', done: [{ techniqueId: B, memo: '초안 B' }] },
    };
    const a = s.sessions.find((x) => x.id === 'a')!;
    // A: 메모 1 + 내 메모 카드 + 순서 카드, B: 초안 글 1(카드는 b가 가진 기술이라 없음)
    expect(lossOf(s, a, [])).toEqual({ memos: 2, cards: 2 });
    expect(lossOf(s, a, [A, C])).toEqual({ memos: 1, cards: 0 });
    expect(lossOf(s, a, [A, B, C])).toEqual({ memos: 0, cards: 0 });
  });
});

describe('기록 고치기', () => {
  it('완료 2: 건너뛴 기술 둘 중 하나를 빼면 하나만 남고, 나머지를 적으면 키가 없어지고 「순서」 카드는 한 장', () => {
    let s = base([session('a', [A, B])]);
    s = organize(s, 'a', [[A, null], [B, null]]);
    expect(s.sessions[0]?.skippedTechniqueIds).toEqual([A, B]);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]?.skippedTechniqueIds).toEqual([A]);
    expect(s.sessions[0]?.organizedAt).toBe(TODAY);
    expect(techniquesToOrganize(s.sessions[0]!)).toEqual([A]);
    const stepBefore = stepCards(s, A);
    s = organize(s, 'a', [[A, '이제 기억나요']], '2026-12-12');
    expect(s.sessions[0]?.skippedTechniqueIds).toBeUndefined();
    expect(s.sessions[0]?.organizedAt).toBe(TODAY); // 처음 정리한 날 그대로
    expect(stepCards(s, A)).toHaveLength(1);
    expect(stepCards(s, A)).toEqual(stepBefore); // 간격도 그대로
  });

  it('건너뛴 기술을 다시 「기억 안 나요」 하면 목록에 남고 카드는 늘지도 바뀌지도 않는다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, null]]);
    const cards = s.cards;
    s = organize(s, 'a', [[A, null]], '2026-12-13');
    expect(s.sessions[0]?.skippedTechniqueIds).toEqual([A]);
    expect(s.cards).toEqual(cards);
  });

  it('완료 3: 정리한 기록에 기술 하나를 더하면 「정리 전」, 그 기술만 1 / 1로 묻는다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '메모']]);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    const a = s.sessions[0]!;
    expect(a.organizedAt).toBeUndefined();
    expect(a.organizedTechniqueIds).toEqual([A]);
    expect(s.reps[B]).toBe(1);
    expect(techniquesToOrganize(a)).toEqual([B]);
    expect(resumeOrganize(a, null)).toMatchObject({ techniqueId: B, position: 1, total: 1 });
    s = organize(s, 'a', [[B, '새 메모']], '2026-12-12');
    expect(s.sessions[0]?.organizedAt).toBe('2026-12-12');
    expect(s.sessions[0]?.organizedTechniqueIds).toBeUndefined();
  });

  it('정리한 기록에서 빼기만 하거나 날짜만 바꾸면 organizedAt 그대로, 메모 날짜도 그대로', () => {
    let s = base([session('a', [A, B])]);
    s = organize(s, 'a', [[A, '메모'], [B, '메모 B']], '2026-12-06');
    const moved = editRecord(s, 'a', { date: '2026-12-04', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    expect(moved.sessions[0]).toMatchObject({ date: '2026-12-04', organizedAt: '2026-12-06' });
    expect(memoCards(moved).map((c) => c.memoDate)).toEqual(['2026-12-06', '2026-12-06']);
    expect(moved.notes[A]?.[0]?.date).toBe('2026-12-06');
    const fewer = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    expect(fewer.sessions[0]?.organizedAt).toBe('2026-12-06');
    expect(fewer.reps[B]).toBeUndefined();
    expect(memoCards(fewer).map((c) => c.techniqueId)).toEqual([A]);
  });

  it('뺐다가 다시 더한 기술은 건너뛴 적 없는 새 기술이다', () => {
    let s = base([session('a', [A, B])]);
    s = organize(s, 'a', [[A, '메모'], [B, null]]);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]?.skippedTechniqueIds).toBeUndefined();
    expect(techniquesToOrganize(s.sessions[0]!)).toEqual([B]);
  });

  it('정리 전 기록에서 아직 묻지 않은 기술을 모두 빼면 정리한 것으로 돌아간다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '메모']], '2026-12-06');
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]?.organizedAt).toBe(TODAY);
    expect(s.sessions[0]?.organizedTechniqueIds).toBeUndefined();
  });

  it('기술을 모두 빼면 「다녀온 것만」 기록: 정리할 것이 없다', () => {
    const s = editRecord(base([session('a', [A])]), 'a', { date: '2026-12-05', techniqueIds: [], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]).toMatchObject({ techniqueIds: [], organizedAt: TODAY });
    expect(s.reps[A]).toBeUndefined();
  });

  it('기술을 빼면 초안에서 그 기술만 빠지고 남은 초안은 이어진다', () => {
    const draft: OrganizeDraft = {
      sessionId: 'a',
      techniqueId: B,
      memo: '쓰던 B',
      done: [{ techniqueId: A, memo: 'A 글' }, { techniqueId: C, memo: null }],
      held: { techniqueId: C, memo: '되돌린 글' },
    };
    const s = base([session('a', [A, B, C])], { organizeDraft: draft });
    const out = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    expect(out.organizeDraft).toEqual({ sessionId: 'a', techniqueId: B, memo: '쓰던 B', done: [{ techniqueId: A, memo: 'A 글' }] });
    expect(resumeOrganize(out.sessions[0]!, out.organizeDraft)).toMatchObject({ techniqueId: B, memo: '쓰던 B', position: 2, total: 2 });
  });

  it('계획 답: keep은 날짜만 옮기고, set은 바꾸고, clear는 지운다', () => {
    const check = { id: 'c1', planId: 'p', sessionId: 'a', date: '2026-12-05', reach: null, blankMoments: [] } as unknown as PlanCheck;
    const s = base([session('a', [A])], { planChecks: [check] });
    const edit = { date: '2026-12-04', techniqueIds: [A], unknownNotes: [] };
    expect(editRecord(s, 'a', edit, keep, TODAY).planChecks).toEqual([{ ...check, date: '2026-12-04' }]);
    const other = { ...check, id: 'c2', planId: 'q', date: '2026-12-04' };
    expect(editRecord(s, 'a', edit, { kind: 'set', check: other }, TODAY).planChecks).toEqual([other]);
    expect(editRecord(s, 'a', edit, { kind: 'clear' }, TODAY).planChecks).toEqual([]);
  });
});

describe('이름 맞추기', () => {
  it('이미 그 기록에 있는 기술로 맞추면 연습 횟수를 올리지 않는다', () => {
    const s = base([session('a', [A], { unknownNotes: ['그거', '저거'] })]);
    const same = matchUnknownNoteState(s, 'a', 0, A);
    expect(same.reps[A]).toBe(1);
    expect(same.sessions[0]).toMatchObject({ techniqueIds: [A], unknownNotes: ['저거'] });
    const fresh = matchUnknownNoteState(s, 'a', 1, B);
    expect(fresh.reps[B]).toBe(1);
    expect(fresh.sessions[0]).toMatchObject({ techniqueIds: [A, B], unknownNotes: ['그거'] });
  });
});

describe('예전 메모 잇기', () => {
  const legacy = (): AppState => {
    const memo = (id: string, techniqueId: string, date: string): Card => ({
      id,
      techniqueId,
      type: '내 메모',
      front: '?',
      back: id,
      memoDate: date,
      step: 1,
      dueDate: TODAY,
    });
    return base(
      [
        session('a', [A], { organizedAt: '2026-12-06' }),
        session('b', [B], { organizedAt: '2026-12-08' }),
        session('c', [B], { organizedAt: '2026-12-08' }),
      ],
      {
        cards: [memo('ma', A, '2026-12-06'), memo('mb', B, '2026-12-08'), memo('mx', A, '2026-12-01')],
        notes: {
          [A]: [{ memo: 'ma', date: '2026-12-06' }],
          [B]: [{ memo: 'mb', date: '2026-12-08' }],
        },
      },
    );
  };

  it('날짜와 기술이 맞는 기록이 하나뿐일 때만 잇는다', () => {
    const out = linkMemos(legacy());
    expect(out.cards.map((c) => c.sessionId)).toEqual(['a', undefined, undefined]);
    expect(out.notes[A]?.[0]?.sessionId).toBe('a');
    expect(out.notes[B]?.[0]?.sessionId).toBeUndefined();
  });

  it('몇 번 돌려도 같고, 바꿀 것이 없으면 같은 객체를 돌려준다', () => {
    const once = linkMemos(legacy());
    expect(linkMemos(once)).toBe(once);
  });

  it('잇지 못한 메모는 기록을 지워도 남는다', () => {
    const out = deleteRecord(linkMemos(legacy()), 'b');
    expect(out.cards.map((c) => c.id)).toContain('mb');
    expect(out.notes[B]).toHaveLength(1);
  });
});

describe('예전 저장값과 백업', () => {
  it('새 키가 없는 v2 저장값을 잃는 것 없이 읽는다(메모만 기록에 이어진다)', () => {
    const saved = {
      ...base([session('a', [A], { organizedAt: '2026-12-06', skippedTechniqueIds: [] })]),
      cards: [{ id: 'm', techniqueId: A, type: '내 메모', front: '?', back: '글', memoDate: '2026-12-06', step: 1, dueDate: TODAY }],
      notes: { [A]: [{ memo: '글', date: '2026-12-06' }] },
    };
    const raw = JSON.parse(JSON.stringify(saved));
    const out = reconcile(raw, createInitialState(TODAY));
    expect(out.schemaVersion).toBe(2);
    expect(out.sessions).toEqual(raw.sessions);
    expect(out.cards.find((c) => c.id === 'm')).toEqual({ ...raw.cards[0], sessionId: 'a' });
    expect(out.notes[A]).toEqual([{ memo: '글', date: '2026-12-06', sessionId: 'a' }]);
    expect(out.reps).toEqual(raw.reps);
  });

  it('새 키가 있는 저장값은 백업으로 내보내고 다시 읽어도 같다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '메모']]);
    s = editRecord(s, 'a', { date: '2026-12-05', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    const parsed = parseBackup(JSON.stringify(createBackup(s)), createInitialState(TODAY));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.state.sessions).toEqual(s.sessions);
    expect(parsed.state.cards.filter((c) => c.planId === undefined)).toEqual(s.cards.filter((c) => c.planId === undefined));
    expect(parsed.state.notes).toEqual(s.notes);
  });

  it('v1 저장값도 그대로 올라오고 옮긴 기술 ID로 메모가 이어진다', () => {
    const out = upgrade(v1Fixture(), createInitialState('2026-12-06'));
    expect(out.sessions).toHaveLength(v1Fixture().sessions.length);
    expect(out.cards).toHaveLength(upgrade(v1Fixture(), createInitialState('2026-12-06')).cards.length);
    // 몇 번 읽어도 같다
    expect(JSON.stringify(reconcile(JSON.parse(JSON.stringify(out)), createInitialState('2026-12-06')))).toBe(JSON.stringify(out));
  });

  it('정리한 기록에 건너뛴 기술이 남았으면 초안을 살린다', () => {
    const s = session('a', [A, B], { organizedAt: '2026-12-06', skippedTechniqueIds: [B] });
    const draft = { sessionId: 'a', techniqueId: B, memo: '이어 쓰기', done: [] };
    expect(sanitizeOrganizeDraft(draft, [s])).toEqual(draft);
    expect(sanitizeOrganizeDraft(draft, [{ ...s, skippedTechniqueIds: undefined }])).toBeNull();
  });
});
