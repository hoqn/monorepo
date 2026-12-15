import { describe, expect, it } from 'vitest';
import type { AppState, Card, OrganizeDraft, Session } from '../../types';
import { TECHNIQUES } from '../../data/techniques';
import { createBackup, parseBackup } from '../backup';
import { reconcile } from '../migrate';
import { advanceDraft, madeKindsLine, notAskedLines, organizeState, resumeOrganize, techniquesToOrganize, undoSkipState, writingDraft } from '../organize';
import { createInitialState } from '../storage';

const TODAY = '2026-12-11';
const TOMORROW = '2026-12-12';
const STEPS = 'seoi-nage'; // 표준 단계가 있는 기술
const DESCRIBED = TECHNIQUES.find((t) => t.steps.length === 0 && t.description !== undefined)!;
const NAME_ONLY = TECHNIQUES.find((t) => t.steps.length === 0 && t.description === undefined)!;

const session = (techniqueIds: string[], over: Partial<Session> = {}): Session => ({
  id: 's1',
  date: '2026-12-05',
  techniqueIds,
  unknownNotes: [],
  ...over,
});
const stateWith = (s: Session, cards: Card[] = []): AppState => ({
  ...createInitialState(TODAY),
  cards,
  sessions: [s],
  reps: { [STEPS]: 2 },
});
const counter = () => {
  let n = 0;
  return () => `new-${(n += 1)}`;
};
const skipAll = (state: AppState, techniqueIds: string[]) =>
  organizeState(
    state,
    's1',
    techniqueIds.map((techniqueId) => ({ techniqueId, memo: null })),
    TODAY,
    counter(),
  );
const card = (id: string, over: Partial<Card> = {}): Card => ({
  id,
  techniqueId: STEPS,
  type: '내 메모',
  front: '업어치기 — 내가 적어둔 포인트는?',
  back: '깊게 들어가기',
  step: 3,
  dueDate: '2026-12-25',
  ...over,
});

describe('건너뛴 기술의 카드', () => {
  it('① 내 메모가 있으면 가장 최근 것을 내일로 당기고 새로 만들지 않는다', () => {
    const cards = [card('m1'), card('step', { type: '순서' }), card('m2')];
    const { state, made } = skipAll(stateWith(session([STEPS]), cards), [STEPS]);
    expect(made).toBe(0);
    expect(state.cards).toEqual([cards[0], cards[1], { ...cards[2], step: 0, dueDate: TOMORROW, organizedAt: TODAY }]);
  });

  it('② 내 메모가 없고 순서가 있으면 그것을 당긴다', () => {
    const { state, made } = skipAll(stateWith(session([STEPS]), [card('step', { type: '순서' })]), [STEPS]);
    expect(made).toBe(0);
    expect(state.cards).toEqual([card('step', { type: '순서', step: 0, dueDate: TOMORROW, organizedAt: TODAY })]);
  });

  it('③ 카드가 없고 표준 단계가 있으면 순서 카드를 내일로 만든다', () => {
    const { state, made } = skipAll(stateWith(session([STEPS])), [STEPS]);
    expect(made).toBe(1);
    expect(state.cards).toEqual([
      {
        id: 'new-1',
        techniqueId: STEPS,
        type: '순서',
        front: expect.stringMatching(/^업어치기를 \d단계로 떠올려 보세요$/),
        step: 0,
        dueDate: TOMORROW,
        organizedAt: TODAY,
      },
    ]);
  });

  it('④ 설명만 있으면 그 설명이 뒷면인 명칭 카드', () => {
    const { state } = skipAll(stateWith(session([DESCRIBED.id])), [DESCRIBED.id]);
    expect(state.cards).toEqual([
      {
        id: 'new-1',
        techniqueId: DESCRIBED.id,
        type: '명칭',
        front: `${DESCRIBED.ko}, 어떤 기술이었어요?`,
        back: DESCRIBED.description,
        step: 0,
        dueDate: TOMORROW,
        organizedAt: TODAY,
      },
    ]);
  });

  it('⑤ 둘 다 없으면 이름을 묻는 명칭 카드', () => {
    const { state } = skipAll(stateWith(session([NAME_ONLY.id])), [NAME_ONLY.id]);
    expect(state.cards[0]).toMatchObject({
      type: '명칭',
      front: `도장에서 「${NAME_ONLY.jp}」라고 하면 어떤 기술이에요?`,
      back: `${NAME_ONLY.ko} · ${NAME_ONLY.kanji}`,
      step: 0,
      dueDate: TOMORROW,
    });
  });

  it('기본 제공 카드는 당기지 않는다', () => {
    const seed = card('seed', { type: '명칭', isSeed: true });
    const { state, made } = skipAll(stateWith(session([STEPS]), [seed]), [STEPS]);
    expect(made).toBe(1);
    expect(state.cards[0]).toEqual(seed);
  });

  it.each(TECHNIQUES.map((t) => [t.ko, t.id]))('두 번 건너뛰어도 카드가 늘지 않는다: %s', (_ko, id) => {
    const once = skipAll(stateWith(session([id])), [id]);
    const again = skipAll({ ...once.state, sessions: [session([id])] }, [id]);
    expect(once.made).toBe(1);
    expect(again.made).toBe(0);
    expect(again.state.cards).toEqual(once.state.cards);
  });

  it('건너뛰며 생긴 순서 카드가 있으면 나중에 메모를 써도 순서는 한 장이다', () => {
    const { state } = skipAll(stateWith(session([STEPS])), [STEPS]);
    const later = organizeState(state, 's1', [{ techniqueId: STEPS, memo: '기억났다' }], TODAY, () => 'memo');
    expect(later.made).toBe(1);
    expect(later.state.cards.map((c) => c.type)).toEqual(['순서', '내 메모']);
    expect(later.state.cards[0]).toEqual(state.cards[0]);
  });

  it('메모·연습 횟수·복습 기록은 그대로, 건너뛴 기술은 기록에 남는다', () => {
    const before = stateWith(session([STEPS, DESCRIBED.id]));
    const entries = [
      { techniqueId: STEPS, memo: null },
      { techniqueId: DESCRIBED.id, memo: '메모' },
    ];
    const { state } = organizeState(before, 's1', entries, TODAY, counter());
    expect(Object.keys(state.notes)).toEqual([DESCRIBED.id]);
    expect(state.reps).toEqual(before.reps);
    expect(state.reviewLog).toEqual([]);
    expect(state.sessions[0]).toMatchObject({ organizedAt: TODAY, skippedTechniqueIds: [STEPS] });
  });

  it('안 건너뛰었으면 skippedTechniqueIds 키가 없다', () => {
    const { state } = organizeState(stateWith(session([STEPS])), 's1', [{ techniqueId: STEPS, memo: 'x' }], TODAY, counter());
    expect(state.sessions[0]).not.toHaveProperty('skippedTechniqueIds');
  });

  it('모르는 이름만 있던 기록도 정리가 끝나고 적어 둔 글은 남는다', () => {
    const { state, made } = skipAll(stateWith(session([], { unknownNotes: ['발로 걸었음'] })), []);
    expect(made).toBe(0);
    expect(state.sessions[0]).toMatchObject({ organizedAt: TODAY, unknownNotes: ['발로 걸었음'] });
  });
});

describe('되돌리기', () => {
  const s = session([STEPS, DESCRIBED.id]);
  const first: OrganizeDraft = { sessionId: 's1', techniqueId: STEPS, memo: '', done: [] };

  it('정리 도중이면 건너뛴 기술로 돌아온다', () => {
    const skipped = advanceDraft(s, first, [{ techniqueId: STEPS, memo: null }]);
    expect(resumeOrganize(s, skipped)).toMatchObject({ techniqueId: DESCRIBED.id, position: 2, isLast: true });
    const back = undoSkipState({ ...stateWith(s), organizeDraft: skipped }, first, null);
    expect(resumeOrganize(s, back.organizeDraft)).toMatchObject({ techniqueId: STEPS, position: 1, done: [] });
  });

  it('그사이 다음 기술에 쓴 글은 맡아 두었다가 다시 갔을 때 이어진다', () => {
    const typing = { ...advanceDraft(s, first, [{ techniqueId: STEPS, memo: null }]), memo: '쓰던 글' };
    const back = undoSkipState({ ...stateWith(s), organizeDraft: typing }, first, null);
    const reloaded = reconcile(JSON.parse(JSON.stringify(back)), createInitialState(TODAY)).organizeDraft;
    const writing = writingDraft(s, reloaded, { techniqueId: STEPS, memo: '생각났다', done: [] });
    const again = advanceDraft(s, writing, [{ techniqueId: STEPS, memo: '생각났다' }]);
    expect(resumeOrganize(s, again)).toMatchObject({ techniqueId: DESCRIBED.id, memo: '쓰던 글' });
    // 이어 쓰다 다 지우면 맡아 둔 글이 되살아나지 않는다
    const cleared = writingDraft(s, again, { techniqueId: DESCRIBED.id, memo: '', done: again.done });
    expect(resumeOrganize(s, cleared).memo).toBe('');
  });

  it('마지막 기술을 건너뛰어 끝난 정리도 카드·메모·기록을 되돌리고 앞 기술의 글을 잃지 않는다', () => {
    const last: OrganizeDraft = {
      sessionId: 's1',
      techniqueId: DESCRIBED.id,
      memo: '',
      done: [{ techniqueId: STEPS, memo: '깊게' }],
      isMatchSkipped: true,
    };
    const before = { ...stateWith(s, [card('m1', { techniqueId: DESCRIBED.id })]), organizeDraft: last };
    const entries = [...last.done, { techniqueId: DESCRIBED.id, memo: null }];
    const after = organizeState(before, 's1', entries, TODAY, counter()).state;
    expect(after.organizeDraft).toBeNull();
    expect(after.cards).not.toEqual(before.cards);
    expect(undoSkipState(after, last, before)).toEqual(before);
  });

  it('세 키와 초안 말고는 건드리지 않는다', () => {
    const before = stateWith(s);
    const after = { ...skipAll(before, s.techniqueIds).state, checkins: [{ date: TODAY, answer: 'went' as const }] };
    const back = undoSkipState(after, first, before);
    expect(back.checkins).toEqual(after.checkins);
    expect(back.sessions).toEqual(before.sessions);
  });
});

describe('건너뛴 초안의 저장과 복구', () => {
  const s = session([STEPS, DESCRIBED.id, NAME_ONLY.id], { unknownNotes: ['발로 걸었음'] });
  const draft: OrganizeDraft = {
    sessionId: 's1',
    techniqueId: DESCRIBED.id,
    memo: '쓰던 ',
    done: [{ techniqueId: STEPS, memo: null }],
    isMatchSkipped: true,
  };
  const base = { ...stateWith(s), organizeDraft: draft };

  it('다시 열어도 건너뛴 기술은 건너뛴 채, 쓰던 글자와 이름 맞추기를 넘긴 것까지 이어진다', () => {
    const reloaded = reconcile(JSON.parse(JSON.stringify(base)), createInitialState(TODAY)).organizeDraft;
    expect(reloaded).toEqual(draft);
    expect(resumeOrganize(s, reloaded)).toMatchObject({
      techniqueId: DESCRIBED.id,
      memo: '쓰던 ',
      done: draft.done,
      position: 2,
      isMatchSkipped: true,
    });
  });

  it('백업으로 옮겨도 그대로다', () => {
    const imported = parseBackup(JSON.stringify(createBackup(base)), createInitialState(TODAY));
    expect(imported.ok && imported.state.organizeDraft).toEqual(draft);
  });

  it('깨진 값은 건너뛴 것으로 읽지 않는다', () => {
    const broken = { ...draft, isMatchSkipped: 'yes', held: { techniqueId: 3 }, done: [{ techniqueId: STEPS }, ...draft.done] };
    const out = reconcile({ ...base, organizeDraft: broken }, createInitialState(TODAY)).organizeDraft;
    const { isMatchSkipped: _omitted, ...rest } = draft;
    expect(out).toEqual(rest);
  });

  it('이름 맞추기를 넘긴 표시는 기술을 넘겨도 남고 다른 기록에는 옮지 않는다', () => {
    expect(advanceDraft(s, draft, draft.done).isMatchSkipped).toBe(true);
    expect(resumeOrganize({ ...s, id: 's2' }, draft).isMatchSkipped).toBe(false);
  });
});

describe('이번 정리에서 묻지 않는 기술 한 줄 (복습 흐름 5)', () => {
  const base = { id: 's', date: '2026-12-16', unknownNotes: [] as string[] };

  it('처음 정리하는 기록은 기술 수와 상관없이 모두 묻고 줄이 없다(개수 제한 없음)', () => {
    const s = { ...base, techniqueIds: ['seoi-nage', 'o-uchi-gari', 'o-soto-gari', 'uki-goshi'] };
    expect(techniquesToOrganize(s)).toEqual(['seoi-nage', 'o-uchi-gari', 'o-soto-gari', 'uki-goshi']);
    expect(notAskedLines(s)).toEqual([]);
  });

  it('정리한 기록에 기술을 더하면 더한 기술만 묻고, 전에 정리한 기술을 한 줄로 알린다', () => {
    const s = { ...base, techniqueIds: ['seoi-nage', 'o-uchi-gari'], organizedTechniqueIds: ['seoi-nage'] };
    expect(techniquesToOrganize(s)).toEqual(['o-uchi-gari']);
    expect(notAskedLines(s)).toEqual(['업어치기는 전에 정리했어요']);
  });

  it('건너뛴 기술은 「기록 고치기에서 적을 수 있어요」, 여럿이면 묶는다', () => {
    const s = {
      ...base,
      techniqueIds: ['seoi-nage', 'o-soto-gari', 'uki-goshi', 'o-uchi-gari'],
      organizedTechniqueIds: ['seoi-nage', 'o-soto-gari', 'uki-goshi'],
      skippedTechniqueIds: ['seoi-nage', 'o-soto-gari'],
    };
    expect(notAskedLines(s)).toEqual([
      '허리띄기는 전에 정리했어요',
      '업어치기·밭다리후리기는 건너뛰었어요 · 기록 고치기에서 적을 수 있어요',
    ]);
  });

  it('「건너뛴 기술 적기」로 들어온 정리(정리한 기록)에는 줄이 없다', () => {
    const s = { ...base, techniqueIds: ['seoi-nage', 'o-uchi-gari'], organizedAt: '2026-12-16', skippedTechniqueIds: ['seoi-nage'] };
    expect(notAskedLines(s)).toEqual([]);
  });
});

describe('정리 끝 생긴 카드 종류 한 줄 (복습 흐름 6)', () => {
  it('내 문장 1장 · 단계 1장: 단계가 있는 기술에 처음 메모를 쓰면', () => {
    const state: AppState = { ...createInitialState(TODAY), sessions: [{ id: 's', date: TODAY, techniqueIds: [STEPS], unknownNotes: [] }] };
    let n = 0;
    const out = organizeState(state, 's', [{ techniqueId: STEPS, memo: '등을 붙여요' }], TODAY, () => `c${(n += 1)}`);
    expect(out.made).toBe(2);
    expect(madeKindsLine(out.madeCards)).toBe('내 문장 1장 · 단계 1장');
  });

  it('건너뛴 기술로 새로 만든 카드도 종류로 센다. 생긴 카드가 없으면 null', () => {
    const state: AppState = {
      ...createInitialState(TODAY),
      sessions: [{ id: 's', date: TODAY, techniqueIds: [DESCRIBED.id], unknownNotes: [] }],
    };
    const out = organizeState(state, 's', [{ techniqueId: DESCRIBED.id, memo: null }], TODAY, () => 'c1');
    expect(madeKindsLine(out.madeCards)).toBe('이름 1장');
    expect(madeKindsLine([])).toBeNull();
  });
});
