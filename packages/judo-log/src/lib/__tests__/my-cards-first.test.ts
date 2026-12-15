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
  nextReviewDay,
  queueOptionsOf,
  reviewDone,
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

  it('앞당긴 기본 카드도 내 카드 뒤다: 기한이 된 내 카드가 기본 카드보다 먼저(복습 흐름 3)', () => {
    const boostedSeed = seed('s-boost', day(5), 1, 'uki-goshi');
    const o = opts(D0, { trainingWeekdays: [3], recentTechniqueIds: ['uki-goshi'] });
    expect(ids([seed('s1', D0), own('m1', D0), boostedSeed], o)).toEqual(['m1', 's-boost']);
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

describe('내 카드가 있는 날, 기본 카드는 절반 이하·합쳐 10장까지 (스펙 6-3, 복습 흐름 3)', () => {
  it('내 카드 4장 + 기본 14장 → 8장(내 카드 4 + 기본 4). 미룬 기본 카드는 「밀린 카드」로 세지 않는다', () => {
    const q = buildQueue([...seeds(14, D0), ...owns(4, D0)], opts(D0));
    expect(SEED_FILL).toBe(10);
    expect(q.cards.map((c) => c.id)).toEqual(['m1', 'm2', 'm3', 'm4', 's1', 's2', 's3', 's4']);
    expect(q.deferredCount).toBe(0);
  });

  it.each([1, 2, 3, 5, 7, 10, 15])('내 카드 %i장: 기본 카드는 절반을 넘지 않는다', (n) => {
    const q = buildQueue([...seeds(30, D0), ...owns(n, D0)], opts(D0));
    const seedCount = q.cards.filter((c) => c.isSeed === true).length;
    expect(seedCount * 2).toBeLessThanOrEqual(q.cards.length);
    expect(q.cards.slice(0, n).every(isOwnCard)).toBe(true);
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

  it('계획 카드도 합쳐 10장과 절반에 든다', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, { rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 1 } });
    expect(ids([plan, ...seeds(14, D0), ...owns(4, D0)], o)).toEqual(['plan', 'm1', 'm2', 'm3', 'm4', 's1', 's2', 's3', 's4', 's5']);
    expect(ids([plan, ...seeds(14, D0), ...owns(6, D0)], o)).toHaveLength(10);
  });

  it('복귀 상한 5장은 그대로다(계획 카드 포함)', () => {
    const plan: Card = { id: 'plan', type: '심상', front: '?', step: 0, dueDate: D0, planId: 'p1' };
    const o = opts(D0, { rehearsal: { planId: 'p1', madeOn: day(-3), leadDays: 1 }, limit: 5 });
    expect(ids([plan, ...seeds(14, D0), ...owns(6, D0)], o)).toEqual(['plan', 'm1', 'm2', 'm3', 'm4']);
  });

  it('앞당긴 기본 카드(기술이 있는 기본 카드)도 기본 카드 몫에 든다. 기본 카드 중에서는 먼저다(복습 흐름 3)', () => {
    // 수요일 수련, 월요일. 내 카드 3장이면 기본 카드는 3장까지, 앞당긴 것부터
    const boostedSeed = seed('s-boost', day(5), 1, 'uki-goshi');
    const o = opts(D0, { trainingWeekdays: [3], recentTechniqueIds: ['uki-goshi'] });
    const q = buildQueue([...seeds(5, D0), ...owns(3, D0), boostedSeed], o);
    expect(q.cards.map((c) => c.id)).toEqual(['m1', 'm2', 'm3', 's-boost', 's1', 's2']);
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

  it('다음 날 첫 복습의 1~4번째가 내 카드이고 그날 복습은 8장이다(기본 카드는 절반까지)', () => {
    expect(queues[0]).toHaveLength(8);
    expect(queues[0]!.slice(0, 4).every(isOwnCard)).toBe(true);
    expect(queues[0]!.slice(4).some(isOwnCard)).toBe(false);
  });

  it('「기억나요」면 3일 뒤(5일째) 다시 1~4번째다', () => {
    expect(queues[1]!.some(isOwnCard)).toBe(false);
    expect(queues[2]!.some(isOwnCard)).toBe(false);
    expect(queues[3]!.slice(0, 4).every(isOwnCard)).toBe(true);
  });
});

const dockBase: PrimaryActionInput = {
  today: D0,
  trainingWeekdays: [],
  isRestWeek: false,
  sessionDates: [day(-3)],
  checkedDates: [],
  pendingSessions: 0,
  pendingTechniques: 0,
  dueCards: 0,
  resume: null,
  hasActivePlan: true,
  isPlanOffThisWeek: false,
  isReturnMode: false,
};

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
    expect(review({ ownCards: 4, planCard: 'first' })).toBe('약 3분 · 대련 목표부터 떠올려요');
  });

  it('`reviewNow`가 지금 볼 카드 중 내 카드를 센다', () => {
    expect(reviewNow(simulate(0).state, day(1)).ownCount).toBe(4);
    // 다음 날 다 봤으면 3일 뒤까지 내 카드가 없다
    expect(reviewNow(simulate(1).state, day(2)).ownCount).toBe(0);
  });
});

describe('정리 끝 문구 (완료 확인 2, 복습 흐름 2: 실제 날짜)', () => {
  it('정리 끝 설명', () => {
    expect(organizedCopy(day(1), D0)).toBe('내일 복습에 먼저 나와요');
    // D0은 월요일, 3일 뒤는 12월 10일 목요일
    expect(organizedCopy(day(3), D0)).toBe('12월 10일(목) 복습에 먼저 나와요');
  });

  it('모두 건너뛰었으면(건너뛴 카드는 늘 내일) 정리 끝 설명은 비운다', () => {
    expect(organizedCopy(null, D0)).toBeNull();
  });
});

describe('복습 끝 (완료 확인 5, 복습 흐름 2, 6차 써 보기: 가장 가까운 다음 복습)', () => {
  it('내 카드는 3일 뒤라도 내일 기본 카드가 나오면 「내일 복습 N장이 기다려요」', () => {
    const { state } = simulate(1);
    expect(nextReviewDay(state, day(1))).toEqual({ date: day(2), count: 16 });
    expect(reviewDone(state, day(1)).description).toBe('내일 복습 16장이 기다려요');
  });

  it('내 카드만 있으면 그 카드가 나오는 실제 날짜로 「12월 11일(금) 복습 N장이 기다려요」', () => {
    const { state } = simulate(1);
    const own: AppState = { ...state, cards: state.cards.filter((c) => c.isSeed !== true) };
    expect(nextReviewDay(own, day(1))?.date).toBe(day(4));
    expect(reviewDone(own, day(1)).description).toMatch(/^12월 11일\(금\) 복습 \d+장이 기다려요$/);
  });

  it('방금 정리로 만든 카드가 내일이면 오늘 본 카드가 23일이어도 「내일」(S씨 6차)', () => {
    const { state } = simulate(1);
    const own = state.cards.filter((c) => c.isSeed !== true);
    const fresh = { ...own[0]!, id: 'fresh', dueDate: day(2), step: 0 };
    const withFresh: AppState = { ...state, cards: [...own, fresh] };
    expect(nextReviewDay(withFresh, day(1))?.date).toBe(day(2));
    expect(reviewDone(withFresh, day(1)).description).toMatch(/^내일 복습 \d+장이 기다려요$/);
  });

  it('복습할 카드가 하나도 없으면 지금 그대로', () => {
    const empty: AppState = { ...simulate(2).state, cards: [] };
    expect(nextReviewDay(empty, day(2))).toBeNull();
    expect(reviewDone(empty, day(2))).toEqual({ description: '내일 또 몇 장 꺼내 둘게요', more: 0 });
  });
});

describe('오늘 몫을 끝내면 「이번 주」도 오늘은 끝 (복습 흐름 1)', () => {
  /** 기록은 있고(기본 카드가 나온다) 기본 카드 43장이 오늘 복습일인 사람 */
  const backlog = (): AppState => ({
    ...createInitialState(day(-3)),
    sessions: [{ id: 's1', date: day(-3), techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: day(-3) }],
    cards: seeds(43, D0),
  });

  it('20장을 다 보면 「이번 주」의 복습 장수가 0이고 밀린 23장은 내일로 넘어간다', () => {
    const before = reviewNow(backlog(), D0);
    expect(before.next).toHaveLength(DAILY_LIMIT);
    expect(before.queue.deferredCount).toBe(23);
    const state = reviewAll(backlog(), D0);
    const after = reviewNow(state, D0);
    expect(after.next).toHaveLength(0);
    expect(after.queue.deferredCount).toBe(23);
    expect(planDock({ ...dockBase, dueCards: after.next.length }).primary.kind).not.toBe('review');
  });

  it('끝 화면과 「이번 주」가 같은 계산: 오늘은 더 없고, 밀린 장수를 끝 화면이 말한다', () => {
    const state = reviewAll(backlog(), D0);
    expect(reviewDone(state, D0)).toEqual({ description: '나머지 23장은 내일 이어서 봐요', more: 0 });
  });

  it('다음 날에는 남은 23장 중 20장이 다시 나온다', () => {
    const state = reviewAll(backlog(), D0);
    expect(reviewNow(state, day(1)).next).toHaveLength(DAILY_LIMIT);
  });

  it('중간에 그만두면 이어서 하기가 남는다(오늘 몫이 끝나지 않았다)', () => {
    let state = startReviewState(backlog(), D0);
    const [first] = reviewNow(state, D0).next;
    state = gradeState(state, first!.id, 2, D0);
    const now = reviewNow(state, D0);
    expect(now.isResumable).toBe(true);
    expect(now.next).toHaveLength(DAILY_LIMIT - 1);
  });

  it('정말 더 볼 카드가 있으면(오늘 몫을 다 못 채웠던 날 새로 복습일이 된 카드) 끝 화면도 그 장수를 말한다', () => {
    // 기본 카드 5장을 다 보고, 그 뒤 기한이 된 내 카드 2장이 생겼다(예: 예전에 만든 카드를 백업에서 가져옴)
    let state: AppState = { ...backlog(), cards: seeds(5, D0) };
    state = reviewAll(state, D0);
    expect(reviewNow(state, D0).next).toHaveLength(0);
    state = { ...state, cards: [...state.cards, own('m1', D0), own('m2', D0)] };
    const done = reviewDone(state, D0);
    expect(done.more).toBe(reviewNow(state, D0).next.length);
    expect(done.more).toBeGreaterThan(0);
    expect(done.description).toBe(`아직 ${done.more}장 더 볼 수 있어요`);
  });

  it('내 카드가 있던 날: 내 카드를 다 보고 나도 기본 카드가 새로 차오르지 않는다', () => {
    let state: AppState = { ...backlog(), cards: [...seeds(14, D0), ...owns(4, D0)] };
    expect(reviewNow(state, D0).next).toHaveLength(8);
    state = reviewAll(state, D0);
    expect(reviewNow(state, D0).next).toHaveLength(0);
  });

  it('복귀 상한 5장도 그날 본 장수와 합쳐 센다', () => {
    const away: AppState = {
      ...backlog(),
      sessions: [{ id: 'old', date: day(-40), techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: day(-40) }],
    };
    expect(reviewNow(away, D0).next).toHaveLength(5);
    expect(reviewNow(reviewAll(away, D0), D0).next).toHaveLength(0);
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
