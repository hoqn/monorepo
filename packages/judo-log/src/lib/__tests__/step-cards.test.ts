import { describe, expect, it } from 'vitest';
import type { AppState, Card } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { migrateV1, reconcile, upgrade } from '../migrate';
import { organizeState } from '../organize';
import { dedupeStepCards } from '../step-cards';
import { createInitialState } from '../storage';
import { v1Fixture } from './fixtures';

const TODAY = '2026-12-06';
const fallback = () => createInitialState(TODAY);

const step = (id: string, over: Partial<Card> = {}): Card => ({
  id,
  techniqueId: 'kesa-gatame',
  type: '순서',
  front: '곁누르기를 4단계로 떠올려 보세요',
  step: 1,
  dueDate: '2026-12-05',
  ...over,
});
const memo = (id: string): Card => ({ ...step(id), type: '내 메모', front: '내가 적어둔 포인트는?', back: '다리 크게' });
const withCards = (cards: Card[], over: Partial<AppState> = {}): AppState => ({ ...fallback(), cards, ...over });
const ids = (state: AppState) => state.cards.map((c) => c.id);

describe('정리할 때 카드 만들기', () => {
  const counter = () => {
    let n = 0;
    return () => `new-${(n += 1)}`;
  };
  const organize = (state: AppState, techniqueIds: string[]) =>
    organizeState(
      { ...state, sessions: [{ id: 's1', date: TODAY, techniqueIds, unknownNotes: [] }] },
      's1',
      techniqueIds.map((techniqueId) => ({ techniqueId, memo: '다리 크게' })),
      TODAY,
      counter(),
    );

  it('처음이면 내 메모와 순서를 한 장씩 만든다', () => {
    const { state, made } = organize(withCards([]), ['kesa-gatame']);
    expect(state.cards.map((c) => c.type)).toEqual(['내 메모', '순서']);
    expect(made).toBe(2);
    expect(state.sessions[0]?.organizedAt).toBe(TODAY);
    expect(state.notes['kesa-gatame']).toEqual([{ memo: '다리 크게', date: TODAY, sessionId: 's1' }]);
  });

  it('이미 순서 카드가 있으면 내 메모만 만들고, 있던 카드의 간격은 그대로다', () => {
    const existing = step('old', { step: 3, dueDate: '2026-12-20' });
    const { state, made } = organize(withCards([existing]), ['kesa-gatame']);
    expect(state.cards.filter((c) => c.type === '순서')).toEqual([existing]);
    expect(state.cards.filter((c) => c.type === '내 메모')).toHaveLength(1);
    expect(made).toBe(1);
  });

  it('두 번 정리해도 순서는 한 장, 내 메모는 두 장', () => {
    const once = organize(withCards([]), ['kesa-gatame']).state;
    const twice = organize(once, ['kesa-gatame']).state;
    expect(twice.cards.filter((c) => c.type === '순서')).toHaveLength(1);
    expect(twice.cards.filter((c) => c.type === '내 메모')).toHaveLength(2);
  });

  it('만든 수는 늘어난 카드 수와 같다: 표준 단계가 없거나 모르는 기술이 섞여도', () => {
    const before = withCards([step('old')]);
    const { state, made } = organize(before, ['kesa-gatame', 'de-ashi-harai', 'not-a-technique', 'o-soto-gari']);
    expect(made).toBe(state.cards.length - before.cards.length);
    expect(made).toBe(4);
  });
});

describe('이미 겹친 순서 카드 모으기', () => {
  it('step이 가장 높은 카드를 남기고 내 메모와 다른 기술은 건드리지 않는다', () => {
    const state = withCards([
      step('a'),
      memo('m1'),
      step('b', { step: 3, dueDate: '2026-12-20' }),
      memo('m2'),
      step('c', { step: 2 }),
      step('other', { techniqueId: 'o-soto-gari' }),
    ]);
    const out = dedupeStepCards(state);
    expect(ids(out)).toEqual(['m1', 'b', 'm2', 'other']);
    expect(out.cards[1]).toEqual(step('b', { step: 3, dueDate: '2026-12-20' }));
  });

  it('step이 같으면 복습일이 이른 쪽, 그것도 같으면 먼저 만든 쪽', () => {
    expect(ids(dedupeStepCards(withCards([step('a', { dueDate: '2026-12-09' }), step('b')])))).toEqual(['b']);
    expect(ids(dedupeStepCards(withCards([step('a'), step('b')])))).toEqual(['a']);
  });

  it('복습 기록은 지우지 않고 남은 카드로 옮긴다', () => {
    const reviewLog: AppState['reviewLog'] = [
      { cardId: 'a', date: '2026-12-01', grade: 2 },
      { cardId: 'm1', date: '2026-12-01', grade: 1 },
      { cardId: 'b', date: '2026-12-02', grade: 0 },
    ];
    const out = dedupeStepCards(withCards([step('a'), memo('m1'), step('b', { step: 2 })], { reviewLog }));
    expect(out.reviewLog).toEqual([
      { cardId: 'b', date: '2026-12-01', grade: 2 },
      { cardId: 'm1', date: '2026-12-01', grade: 1 },
      { cardId: 'b', date: '2026-12-02', grade: 0 },
    ]);
  });

  describe('하던 복습 큐', () => {
    const run = (queue: string[], index: number) =>
      dedupeStepCards(
        withCards([step('a'), step('b', { step: 2 }), memo('x'), memo('y')], {
          reviewProgress: { queue, index, date: TODAY },
        }),
      ).reviewProgress;

    it('보던 카드가 없어지는 카드면 남은 카드로 바뀌고 자리는 그대로다', () => {
      expect(run(['x', 'a', 'y', 'b'], 1)).toEqual({ queue: ['x', 'b', 'y'], index: 1, date: TODAY });
    });

    it('이미 본 쪽에서 겹치면 index를 줄여 다음 카드를 가리킨다', () => {
      expect(run(['a', 'b', 'x', 'y'], 2)).toEqual({ queue: ['b', 'x', 'y'], index: 1, date: TODAY });
    });

    it('이미 본 카드의 중복은 남은 쪽에서 빠진다', () => {
      expect(run(['a', 'x', 'b', 'y'], 1)).toEqual({ queue: ['b', 'x', 'y'], index: 1, date: TODAY });
    });

    it('남은 것이 중복뿐이었으면 끝난 큐가 된다', () => {
      expect(run(['x', 'a', 'b'], 2)).toEqual({ queue: ['x', 'b'], index: 2, date: TODAY });
    });
  });

  it('겹친 게 없으면 받은 상태를 그대로 돌려준다', () => {
    const state = withCards([step('a'), memo('m1')], { reviewProgress: { queue: ['a', 'm1'], index: 1, date: TODAY } });
    expect(dedupeStepCards(state)).toBe(state);
  });

  it('깨진 카드·기록·큐가 섞여 있어도 죽지 않는다', () => {
    const broken = withCards([null, step('a'), { ...step('b'), step: 'x', dueDate: 3 }] as unknown as Card[], {
      reviewLog: [null] as unknown as AppState['reviewLog'],
      reviewProgress: { queue: 'oops' } as unknown as AppState['reviewProgress'],
    });
    expect(dedupeStepCards(broken).cards).toEqual([null, step('a')]);
  });
});

describe('불러오는 모든 길에서 모은다', () => {
  const dirty = () =>
    withCards([step('a'), step('b', { step: 2 })], {
      reviewLog: [{ cardId: 'a', date: '2026-12-01', grade: 2 }],
      reviewProgress: { queue: ['a', 'b'], index: 0, date: TODAY },
    });

  it('v2 저장값과 백업 가져오기. 다시 돌려도 같다', () => {
    const loaded = reconcile(JSON.parse(JSON.stringify(dirty())), fallback());
    expect(ids(loaded)).toEqual(['b']);
    expect(loaded.reviewLog[0]?.cardId).toBe('b');
    expect(loaded.reviewProgress).toEqual({ queue: ['b'], index: 0, date: TODAY });
    expect(reconcile(JSON.parse(JSON.stringify(loaded)), fallback())).toEqual(loaded);

    const imported = parseBackup(JSON.stringify(createBackup(dirty())), fallback());
    expect(imported).toEqual({ ok: true, state: loaded });
  });

  it('v1 이전: 옛 ID와 새 ID로 나뉜 카드도 같은 기술로 모은 뒤 정리한다', () => {
    const v1 = v1Fixture();
    const raw = { ...v1, cards: [...v1.cards, step('late', { step: 4 })] };
    const out = migrateV1(raw, fallback());
    expect(out.cards.filter((c) => c.type === '순서').map((c) => c.id)).toEqual(['late']);
    expect(out.reviewProgress).toEqual({ queue: ['card-a-1', 'late'], index: 1, date: '2026-12-05' });
    expect(upgrade(JSON.parse(JSON.stringify(out)), fallback())).toEqual(out);
  });
});
