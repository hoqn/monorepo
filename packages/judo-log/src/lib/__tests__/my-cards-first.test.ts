import { describe, expect, it } from 'vitest';
import type { AppState, Card, Grade } from '../../types';
import { SCHEMA_VERSION } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { addDays } from '../date';
import { upgrade } from '../migrate';
import { organizeState, organizedCopy } from '../organize';
import { planDock, reviewDescription, type PrimaryActionInput } from '../primary-action';
import {
  gradeState,
  ownCardsBackInDays,
  queueOptionsOf,
  reviewDoneCopy,
  reviewNow,
  startReviewState,
} from '../review-state';
import { DAILY_LIMIT, SEED_FILL, buildQueue, isOwnCard, type QueueOptions } from '../scheduler';
import { createInitialState } from '../storage';

// 스펙 6 「첫 주 흐름 1 · 내 카드를 복습에 먼저」
const D0 = '2026-12-07'; // 월
const day = (n: number) => addDays(D0, n);

const seed = (id: string, dueDate: string, step = 0, techniqueId?: string): Card => ({
  id,
  type: '명칭',
  front: '?',
  step,
  dueDate,
  isSeed: true,
  ...(techniqueId !== undefined ? { techniqueId } : {}),
});
const own = (id: string, dueDate: string, step = 0, techniqueId = 'seoi-nage'): Card => ({
  id,
  techniqueId,
  type: '내 메모',
  front: '?',
  back: '내 문장',
  step,
  dueDate,
});
const seeds = (n: number, dueDate: string) => Array.from({ length: n }, (_, i) => seed(`s${i + 1}`, dueDate));
const owns = (n: number, dueDate: string) => Array.from({ length: n }, (_, i) => own(`m${i + 1}`, dueDate));
const opts = (today: string, extra: Partial<QueueOptions> = {}): QueueOptions => ({
  today,
  trainingWeekdays: [],
  recentTechniqueIds: [],
  reviewLog: [],
  ...extra,
});
const ids = (cards: Card[], o: QueueOptions) => buildQueue(cards, o).cards.map((c) => c.id);

describe('내 카드', () => {
  it('기본 카드와 계획 카드가 아닌 것', () => {
    expect(isOwnCard(own('m', D0))).toBe(true);
    expect(isOwnCard(seed('s', D0))).toBe(false);
    expect(isOwnCard({ ...own('p', D0), type: '심상', planId: 'plan-1' })).toBe(false);
  });
});

describe('복습 순서: 계획 카드 → 앞당긴 카드 → 내 카드 → 기본 카드 (스펙 6-2)', () => {
  it('복습일이 더 오래된 기본 카드보다 내 카드가 앞이다. 각 묶음 안은 복습일, 단계 순 그대로', () => {
    const cards = [seed('s-old', day(-3)), seed('s-new', D0), own('m-step2', D0, 2), own('m-old', day(-1)), own('m-step0', D0, 0)];
    expect(ids(cards, opts(D0))).toEqual(['m-old', 'm-step0', 'm-step2', 's-old', 's-new']);
  });

  it('계획 카드와 앞당긴 카드는 여전히 맨 앞이다', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    // 수요일 수련, 월요일이면 이틀 전이라 최근 기술 카드를 앞당긴다
    const boosted = own('boost', day(5), 2, 'uki-goshi');
    const cards = [seed('s1', D0), own('m1', D0), boosted, plan];
    const o = opts(D0, {
      trainingWeekdays: [3],
      recentTechniqueIds: ['uki-goshi'],
      rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 2 },
    });
    expect(ids(cards, o)).toEqual(['plan', 'boost', 'm1', 's1']);
  });

  it('간격은 건드리지 않는다: 큐를 만들어도 카드의 복습일·단계가 그대로다', () => {
    const cards = [...seeds(14, D0), ...owns(4, D0)];
    const before = JSON.stringify(cards);
    buildQueue(cards, opts(D0));
    expect(JSON.stringify(cards)).toBe(before);
  });
});

describe('내 카드가 있는 날, 기본 카드는 합쳐 10장까지 (스펙 6-3)', () => {
  it('내 카드 4장 + 기본 14장 → 10장(내 카드 1~4번째). 미룬 기본 카드는 「밀린 카드」로 세지 않는다', () => {
    const q = buildQueue([...seeds(14, D0), ...owns(4, D0)], opts(D0));
    expect(SEED_FILL).toBe(10);
    expect(q.cards.map((c) => c.id)).toEqual(['m1', 'm2', 'm3', 'm4', 's1', 's2', 's3', 's4', 's5', 's6']);
    expect(q.deferredCount).toBe(0);
  });

  it('미룬 기본 카드는 복습일이 지난 채로 다음 날 나온다', () => {
    const cards = [...seeds(14, D0), ...owns(4, D0)];
    expect(ids(cards, opts(day(1)))).toEqual(ids(cards, opts(D0)));
    const withoutMine = seeds(14, D0);
    expect(ids(withoutMine, opts(day(1)))).toHaveLength(14);
  });

  it('내 카드만으로 10장이 넘으면 20장 상한까지 내 카드만, 넘친 내 카드는 「밀린 카드」다', () => {
    expect(ids([...seeds(10, D0), ...owns(12, D0)], opts(D0))).toEqual(owns(12, D0).map((c) => c.id));
    const q = buildQueue([...seeds(10, D0), ...owns(25, D0)], opts(D0));
    expect(q.cards).toHaveLength(DAILY_LIMIT);
    expect(q.cards.every(isOwnCard)).toBe(true);
    expect(q.deferredCount).toBe(5);
  });

  it('내 카드가 없는 날은 지금 그대로: 기본 카드 20장 상한, 넘친 것은 「밀린 카드」', () => {
    const q = buildQueue(seeds(25, D0), opts(D0));
    expect(q.cards).toHaveLength(20);
    expect(q.deferredCount).toBe(5);
  });

  it('계획 카드만 있는 날(내 카드 없음)도 지금 그대로다', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, { rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 1 } });
    expect(ids([plan, ...seeds(14, D0)], o)).toHaveLength(15);
  });

  it('계획 카드도 합쳐 10장에 든다', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, { rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 1 } });
    expect(ids([plan, ...seeds(14, D0), ...owns(4, D0)], o)).toEqual(['plan', 'm1', 'm2', 'm3', 'm4', 's1', 's2', 's3', 's4', 's5']);
  });

  it('복귀 상한 5장은 그대로다(계획 카드 포함)', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, { rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 1 }, limit: 5 });
    expect(ids([plan, ...seeds(14, D0), ...owns(6, D0)], o)).toEqual(['plan', 'm1', 'm2', 'm3', 'm4']);
  });

  it('앞당긴 기본 카드(기술이 있는 기본 카드)는 몫에 잘리지 않는다: 수련 전 앞당김 그대로', () => {
    // 수요일 수련, 월요일. 내 카드만으로 10장이 넘어도 앞당긴 기본 카드는 남는다
    const boostedSeed = seed('s-boost', day(5), 1, 'uki-goshi');
    const o = opts(D0, { trainingWeekdays: [3], recentTechniqueIds: ['uki-goshi'] });
    const q = buildQueue([...seeds(3, D0), ...owns(12, D0), boostedSeed], o);
    expect(q.cards.map((c) => c.id)).toEqual(['s-boost', ...owns(12, D0).map((c) => c.id)]);
    expect(q.boostedCount).toBe(1);
    expect(q.deferredCount).toBe(0);
  });

  it('쉬는 주에는 계획 카드도 앞당김도 없고, 내 카드가 먼저다', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, {
      trainingWeekdays: [3],
      recentTechniqueIds: ['uki-goshi'],
      rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 2 },
      restWeeks: [D0],
    });
    expect(ids([plan, own('boost', day(5), 2, 'uki-goshi'), seed('s1', D0), own('m1', D0)], o)).toEqual(['m1', 's1']);
  });
});

/** 첫날 업어치기·밭다리후리기를 정리하고 매일 다 「기억나요」. 요일 미설정(스펙 6 시뮬레이션) */
function simulate(days: number) {
  let state: AppState = {
    ...createInitialState(D0),
    sessions: [{ id: 's1', date: D0, techniqueIds: ['seoi-nage', 'o-soto-gari'], unknownNotes: [] }],
  };
  // 첫날 기본 카드 복습 → 정리
  state = reviewAll(state, D0);
  let n = 0;
  state = organizeState(
    state,
    's1',
    [
      { techniqueId: 'seoi-nage', memo: '등을 붙여' },
      { techniqueId: 'o-soto-gari', memo: '뒤꿈치로 후려' },
    ],
    D0,
    () => `mine-${(n += 1)}`,
  ).state;
  const queues: Card[][] = [];
  for (let d = 1; d <= days; d += 1) {
    queues.push(reviewNow(state, day(d)).next);
    state = reviewAll(state, day(d));
  }
  return { state, queues };
}
function reviewAll(prev: AppState, today: string, grade: Grade = 2): AppState {
  let state = startReviewState(prev, today);
  for (;;) {
    const now = reviewNow(state, today);
    const card = now.cards[now.index];
    if (card === undefined) return state;
    state = gradeState(state, card.id, grade, today);
  }
}

describe('시뮬레이션: 첫날 정리한 내 카드 4장 (완료 확인 1)', () => {
  const { queues } = simulate(4);

  it('다음 날 첫 복습의 1~4번째가 내 카드이고 그날 복습은 10장이다', () => {
    expect(queues[0]).toHaveLength(10);
    expect(queues[0]!.slice(0, 4).every(isOwnCard)).toBe(true);
    expect(queues[0]!.slice(4).some(isOwnCard)).toBe(false);
  });

  it('「기억나요」면 3일 뒤(5일째) 다시 1~4번째다', () => {
    expect(queues[1]!.some(isOwnCard)).toBe(false);
    expect(queues[2]!.some(isOwnCard)).toBe(false);
    expect(queues[3]!.slice(0, 4).every(isOwnCard)).toBe(true);
  });
});

describe('이번 주 할 일 줄 (완료 확인 3)', () => {
  const base: PrimaryActionInput = {
    today: day(1),
    trainingWeekdays: [],
    isRestWeek: false,
    sessionDates: [D0],
    checkedDates: [],
    pendingSessions: 0,
    pendingTechniques: 0,
    dueCards: 10,
    resume: null,
    hasActivePlan: true,
    isPlanOffThisWeek: false,
    isReturnMode: false,
  };
  const review = (input: Partial<PrimaryActionInput>) => {
    const action = planDock({ ...base, ...input }).primary;
    if (action.kind !== 'review') throw new Error(action.kind);
    return reviewDescription(action);
  };

  it('내 카드가 있으면 「내 카드 N장부터」, 없으면 지금 그대로', () => {
    expect(review({ ownCards: 4 })).toBe('약 3분 · 내 카드 4장부터');
    expect(review({ ownCards: 0 })).toBe('약 3분 · 한 장씩 떠올려 봐요');
    expect(review({})).toBe('약 3분 · 한 장씩 떠올려 봐요');
  });

  it('계획 카드가 맨 앞이면 계획부터(지금 그대로)', () => {
    expect(review({ ownCards: 4, planCard: 'first' })).toBe('약 3분 · 대련 계획부터 떠올려요');
  });

  it('`reviewNow`가 지금 볼 카드 중 내 카드를 센다', () => {
    expect(reviewNow(simulate(0).state, day(1)).ownCount).toBe(4);
    // 다음 날 다 봤으면 3일 뒤까지 내 카드가 없다
    expect(reviewNow(simulate(1).state, day(2)).ownCount).toBe(0);
  });
});

describe('정리 끝 문구 (완료 확인 2)', () => {
  it('계획 고르기 위 한 줄과 계획 고르기 없는 정리 끝', () => {
    expect(organizedCopy(4, 1)).toEqual({ status: '정리 끝 · 카드 4장은 내일 복습에 나와요', when: '내일 복습에 먼저 나와요' });
  });

  it('모두 건너뛰었으면(건너뛴 카드는 늘 내일) 정리 끝 설명은 비운다', () => {
    expect(organizedCopy(1, null)).toEqual({ status: '정리 끝 · 카드 1장은 내일 복습에 나와요', when: null });
    expect(organizedCopy(0, null)).toEqual({ status: '정리 끝', when: null });
  });
});

describe('복습 끝 (완료 확인 5)', () => {
  it('내 카드를 「기억나요」로 넘기면 「내 카드는 3일 뒤에 다시 나와요」', () => {
    const { state } = simulate(1);
    expect(ownCardsBackInDays(state, day(1))).toBe(3);
    expect(reviewDoneCopy(ownCardsBackInDays(state, day(1)))).toBe('내 카드는 3일 뒤에 다시 나와요');
  });

  it('그중 가장 이른 날, 내일이면 「내일」', () => {
    let state = simulate(0).state;
    state = startReviewState(state, day(1));
    const [first] = reviewNow(state, day(1)).next;
    state = gradeState(state, first!.id, 0, day(1));
    state = reviewAll(state, day(1));
    expect(reviewDoneCopy(ownCardsBackInDays(state, day(1)))).toBe('내 카드는 내일 다시 나와요');
  });

  it('오늘 본 내 카드가 없으면 지금 그대로', () => {
    const { state } = simulate(2);
    expect(ownCardsBackInDays(state, day(2))).toBeNull();
    expect(reviewDoneCopy(null)).toBe('내일 또 몇 장 꺼내 둘게요');
  });
});

describe('기존 사용자 (완료 확인 6)', () => {
  /** 예전 규칙(첫 복습 3일 뒤, step 1)으로 만들어진 저장값 */
  const oldState = (): AppState => ({
    ...createInitialState(D0),
    sessions: [{ id: 's1', date: D0, techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: D0 }],
    cards: [
      ...createInitialState(D0).cards,
      { ...own('old-memo', day(3), 1), organizedAt: D0, sessionId: 's1' },
      { id: 'old-step', techniqueId: 'seoi-nage', type: '순서', front: '?', step: 1, dueDate: day(3), organizedAt: D0 },
    ],
  });

  it('저장값을 다시 읽어도, 오늘 큐를 만들고 복습을 시작해도 이미 있는 카드의 복습일은 그대로다', () => {
    const saved = JSON.parse(JSON.stringify(oldState()));
    const loaded = upgrade(saved, createInitialState(day(1)));
    expect(loaded.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(2);
    expect(loaded.cards).toEqual(oldState().cards);
    const started = startReviewState(loaded, day(1));
    expect(started.cards).toEqual(oldState().cards);
    expect(started.cards.find((c) => c.id === 'old-memo')).toMatchObject({ step: 1, dueDate: day(3) });
  });

  it('백업을 가져와도 그대로다', () => {
    const parsed = parseBackup(JSON.stringify(createBackup(oldState())), createInitialState(day(1)));
    expect(parsed.ok && parsed.state.cards).toEqual(oldState().cards);
  });

  it('순서와 기본 카드 몫은 바로 적용된다: 복습일이 된 날 내 카드가 먼저다', () => {
    const state = oldState();
    const next = reviewNow(state, day(3)).next;
    expect(next.slice(0, 2).map((c) => c.id)).toEqual(['old-memo', 'old-step']);
    expect(queueOptionsOf(state, day(3)).limit).toBeUndefined();
  });
});
