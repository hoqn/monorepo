import { describe, expect, it } from 'vitest';
import type { AppState, Card, PlanCheck, PlanContent, PlanOrigin, SparringPlan } from '../../types';
import { commitPlan, editSentence, setPlanOffThisWeek } from '../plan';
import { applyPlans, planCardId, rehearsalOf, syncPlanCards } from '../plan-cards';
import {
  dueAfterPlanChange,
  gradeState,
  planSavedToast,
  queueOptionsOf,
  rehearseState,
  reviewNow,
  startReviewState,
} from '../review-state';
import { DAILY_LIMIT, nextReviewDate } from '../scheduler';
import { createBackup, parseBackup } from '../backup';
import { reconcile } from '../migrate';
import { planDock, type PrimaryActionInput } from '../primary-action';
import { createInitialState } from '../storage';
import { addDays } from '../date';

const SUN = '2026-12-06';
const MON = '2026-12-07';
const TUE = '2026-12-08';
const WED = '2026-12-09';
const THU = '2026-12-10';
const FRI = '2026-12-11';
const SAT = '2026-12-12';
const TUE_THU = [2, 4];

const at = (date: string) => new Date(`${date}T09:00:00`).toISOString();
const GRIP: PlanContent = {
  kind: 'moment',
  moment: 'grip',
  shape: 'full',
  grip: { text: '깃 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-collar' } },
};
const MOVE: PlanContent = { kind: 'moment', moment: 'move', shape: 'simple', techniqueId: 'seoi-nage' };

const card = (id: string, dueDate: string): Card => ({ id, type: '명칭', front: id, step: 1, dueDate });
const base = (weekdays = TUE_THU, cards: Card[] = []): AppState => ({
  ...createInitialState('2026-11-01'),
  cards,
  settings: { trainingWeekdays: weekdays, autoplayVideo: true },
});
/** 계획을 정한다. 앱과 같은 길(commitPlan → applyPlans) */
const commit = (state: AppState, content: PlanContent, date: string, origin: PlanOrigin = 'builder', id = `p-${date}`) =>
  applyPlans(state, commitPlan(state.plans, content, { id, now: at(date), origin }).plans, date);
const withPlan = (weekdays = TUE_THU, cards: Card[] = []) => commit(base(weekdays, cards), GRIP, '2026-12-01', 'builder', 'p');
const trained = (state: AppState, date: string): AppState => ({
  ...state,
  sessions: [...state.sessions, { id: `s-${date}`, date, techniqueIds: [], unknownNotes: [], organizedAt: date }],
});
/** 앱을 껐다 켠다 */
const reopen = (state: AppState): AppState =>
  reconcile(JSON.parse(JSON.stringify(state)), createInitialState('2026-12-31'));
const ids = (state: AppState, today: string) => reviewNow(state, today).next.map((c) => c.id);
const isShown = (state: AppState, today: string) => ids(state, today).includes('card-plan-p');
const planCards = (state: AppState) => state.cards.filter((c) => c.planId !== undefined);

describe('계획 카드가 나오는 날', () => {
  it('수련 전날과 당일에 맨 앞, 그 밖의 날에는 안 나온다', () => {
    const state = withPlan(TUE_THU, [card('a', '2026-12-01')]);
    expect(ids(state, SUN)).toEqual(['a']);
    expect(ids(state, MON)).toEqual(['card-plan-p', 'a']);
    expect(ids(state, TUE)).toEqual(['card-plan-p', 'a']);
    expect(ids(state, FRI)).toEqual(['a']);
    expect(ids(state, SAT)).toEqual(['a']);
  });

  it('밀린 카드가 많아도 맨 앞이고, 하루 상한 20장에 들어간다', () => {
    const many = Array.from({ length: 30 }, (_, i) => card(`c${i}`, '2026-12-01'));
    const { queue, next } = reviewNow(withPlan(TUE_THU, many), MON);
    expect(next).toHaveLength(DAILY_LIMIT);
    expect(next[0]?.id).toBe('card-plan-p');
    expect(queue.deferredCount).toBe(11);
  });

  it('앞당긴 최근 기술 카드보다도 앞이고, 그 규칙과 다음 복습일은 그대로다', () => {
    const boosted: Card = { ...card('b', '2026-12-20'), techniqueId: 'seoi-nage' };
    const state: AppState = {
      ...withPlan(TUE_THU, [boosted]),
      sessions: [{ id: 's', date: '2026-12-03', techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: '2026-12-03' }],
    };
    expect(ids(state, MON)).toEqual(['card-plan-p', 'b']);
    expect(reviewNow(state, MON).queue.boostedCount).toBe(1);
    expect(nextReviewDate(boosted, queueOptionsOf(state, FRI))).toBe('2026-12-13');
  });

  it('오늘 다녀온 기록이 있으면 안 나온다. 다음 수련이 내일이면 전날로 나온다', () => {
    expect(isShown(trained(withPlan(), TUE), TUE)).toBe(false);
    expect(isShown(trained(withPlan([2, 3]), TUE), TUE)).toBe(true);
  });

  it('오늘 정한 계획은 내일부터다. 오늘 다녀왔고 내일이 수련이어도 같다', () => {
    const eve = commit(base(), GRIP, MON, 'builder', 'p');
    expect(isShown(eve, MON)).toBe(false);
    expect(isShown(eve, TUE)).toBe(true);
    const onDay = trained(commit(base([2, 3]), GRIP, TUE, 'builder', 'p'), TUE);
    expect(isShown(onDay, TUE)).toBe(false);
    expect(isShown(onDay, WED)).toBe(true);
  });

  it('요일이 매번 다르면 다음 날부터 2일마다', () => {
    const state = commit(base([]), GRIP, MON, 'builder', 'p');
    expect(isShown(state, MON)).toBe(false);
    expect(isShown(state, TUE)).toBe(true);
    const seen = rehearseState(state, 'card-plan-p', TUE);
    expect([TUE, WED, THU].map((d) => isShown(seen, d))).toEqual([false, false, true]);
    expect(isShown(trained(state, TUE), TUE)).toBe(false);
  });

  it('관찰 계획과 계획 없는 주에는 카드가 없다', () => {
    expect(planCards(base())).toEqual([]);
    expect(rehearsalOf(base(), MON)).toBeNull();
    expect(planCards(commit(base(), { kind: 'observe' }, MON))).toEqual([]);
    const { plans } = setPlanOffThisWeek(withPlan().plans, [], MON);
    expect(isShown(applyPlans(withPlan(), plans, MON), TUE)).toBe(false);
  });

  it('계획을 잊어 쉽게 하자고 했는데 문장이 그대로면 이틀 전부터', () => {
    const forgot = (date: string): PlanCheck => ({
      id: date,
      planId: 'p',
      sessionId: date,
      date,
      reach: 'forgot',
      blankMoments: [],
      editedIn: 'quick-log',
    });
    const state = { ...withPlan(), planChecks: [forgot('2026-12-01'), forgot('2026-12-03')] };
    expect(isShown(withPlan(), SUN)).toBe(false);
    expect(isShown(state, SUN)).toBe(true);
    // 제안을 받아 같은 문장으로 다시 정해도 이어진다. 문장을 바꿨으면 보통대로
    const same = commit(state, GRIP, '2026-12-04', 'easier', 'p2');
    expect(ids(same, SUN)).toEqual(['card-plan-p2']);
    expect(ids(commit(state, MOVE, '2026-12-04', 'easier', 'p2'), SUN)).toEqual([]);
  });
});

describe('「다 그렸어요」와 「다음」', () => {
  it('「다음」을 누르면 앱을 다시 열어도 그날은 안 나온다', () => {
    const seen = reopen(rehearseState(startReviewState(withPlan(), MON), 'card-plan-p', MON));
    expect(reviewNow(seen, MON).next).toEqual([]);
    expect(ids(startReviewState(seen, MON), MON)).toEqual([]);
  });

  it('「다 그렸어요」까지만 누르고 나가면(저장되는 것이 없다) 그대로 맨 앞에 있다', () => {
    const started = reopen(startReviewState(withPlan(TUE_THU, [card('a', '2026-12-01')]), MON));
    expect(ids(started, MON)).toEqual(['card-plan-p', 'a']);
    expect(reviewNow(started, MON)).toMatchObject({ index: 0, planCard: 'first' });
  });

  it('간격(step·dueDate)과 복습 기록은 바뀌지 않는다', () => {
    const before = withPlan();
    const after = rehearseState(before, 'card-plan-p', MON);
    expect(after.reviewLog).toEqual(before.reviewLog);
    expect(planCards(after)).toEqual([{ ...planCards(before)[0], rehearsedAt: MON }]);
  });

  it('전날 봤어도 당일에는 다시 나온다', () => {
    const seen = reopen(rehearseState(startReviewState(withPlan(), MON), 'card-plan-p', MON));
    expect(isShown(seen, TUE)).toBe(true);
  });

  it('하던 복습의 자리가 맞는다: 계획 카드 다음 카드부터 이어진다', () => {
    const cards = [card('a', '2026-12-01'), card('b', '2026-12-02')];
    let state = startReviewState(withPlan(TUE_THU, cards), MON);
    expect(state.reviewProgress).toEqual({ queue: ['card-plan-p', 'a', 'b'], index: 0, date: MON });
    state = reopen(rehearseState(state, 'card-plan-p', MON));
    expect(reviewNow(state, MON)).toMatchObject({ index: 1, isResumable: true, planCard: null });
    expect(ids(state, MON)).toEqual(['a', 'b']);
    state = reopen(gradeState(state, 'a', 2, MON));
    expect(ids(state, MON)).toEqual(['b']);
    expect(state.reviewLog.map((e) => e.cardId)).toEqual(['a']);
  });
});

describe('하던 복습 도중에 계획이 바뀌거나 다녀오면', () => {
  const cards = [card('a', '2026-12-01'), card('b', '2026-12-02')];

  it('다녀온 기록이 생기면 남은 큐에서 빠지고 장수와 자리가 맞는다', () => {
    const state = trained(startReviewState(withPlan(TUE_THU, cards), TUE), TUE);
    expect(reviewNow(state, TUE)).toMatchObject({ index: 0, isResumable: true });
    expect(ids(state, TUE)).toEqual(['a', 'b']);
    const next = gradeState(state, 'a', 2, TUE);
    expect(next.reviewProgress).toEqual({ queue: ['a', 'b'], index: 1, date: TUE });
    expect(reviewNow(next, TUE).cards[1]?.id).toBe('b');
  });

  it('다음 계획에서 바꾸면 「이어서 복습 N장」이 실제 장수와 같다', () => {
    const state = withPlan(TUE_THU, cards);
    expect(reviewNow(state, MON).next).toHaveLength(3);
    const label = dueAfterPlanChange(state, MON);
    (['next', 'easier'] as const).forEach((origin) => {
      const after = startReviewState(commit(state, MOVE, MON, origin, 'p2'), MON);
      expect(ids(after, MON)).toEqual(['a', 'b']);
      expect(reviewNow(after, MON).next).toHaveLength(label);
    });
  });

  it('이미 본 계획 카드를 바꿔도 본 장수는 그대로다', () => {
    let state = rehearseState(startReviewState(withPlan(TUE_THU, cards), MON), 'card-plan-p', MON);
    state = commit(state, MOVE, MON, 'builder', 'p2');
    expect(reviewNow(state, MON)).toMatchObject({ index: 1 });
    expect(ids(state, MON)).toEqual(['a', 'b']);
  });
});

describe('계획이 끝나면', () => {
  it('졸업한 카드는 다음 날부터 보통 심상 카드로 간격 반복한다', () => {
    const state = commit(withPlan(), MOVE, MON, 'next', 'p2');
    const old = state.cards.find((c) => c.id === 'card-plan-p')!;
    expect(old).toMatchObject({ planId: 'p', step: 0, dueDate: TUE });
    expect(old.archivedAt).toBeUndefined();
    expect(ids(state, TUE)).toEqual(['card-plan-p2', 'card-plan-p']);
    const graded = gradeState(startReviewState(state, TUE), 'card-plan-p', 2, TUE);
    expect(graded.cards.find((c) => c.id === 'card-plan-p')).toMatchObject({ step: 1, dueDate: addDays(TUE, 3) });
    expect(graded.reviewLog).toHaveLength(1);
  });

  it('바뀐 카드는 지우지 않고 보관하며 다시 나오지 않는다', () => {
    const state = commit(withPlan(), MOVE, MON, 'easier', 'p2');
    expect(state.cards.find((c) => c.id === 'card-plan-p')).toMatchObject({ archivedAt: MON });
    [MON, TUE, THU, '2027-03-01'].forEach((d) => expect(isShown(state, d)).toBe(false));
  });

  it('문장을 고치면 카드 앞면도 바뀐다. 새 카드는 생기지 않는다', () => {
    const state = withPlan();
    const edited = applyPlans(state, editSentence(state.plans, 'p', '깃부터'), MON);
    expect(planCards(edited)).toEqual([{ ...planCards(state)[0], front: '깃부터' }]);
  });
});

describe('U5 전부터 있던 계획', () => {
  /** 카드와 cardId가 없는 예전 저장값 */
  const old = (): AppState => {
    const state = withPlan(TUE_THU, [card('a', '2026-12-01')]);
    return {
      ...state,
      cards: state.cards.filter((c) => c.planId === undefined),
      plans: state.plans.map(({ cardId: _cardId, ...p }) => p),
    };
  };

  it('불러오면 카드가 한 장 생기고, 여러 번 열어도 늘지 않는다', () => {
    const once = reopen(old());
    expect(planCards(once)).toEqual([
      { id: planCardId('p'), planId: 'p', type: '심상', front: '깃 먼저 잡기', step: 0, dueDate: '2026-12-01' },
    ]);
    expect(once.plans.find((p) => p.id === 'p')?.cardId).toBe('card-plan-p');
    expect(reopen(reopen(once))).toEqual(once);
    expect(once.schemaVersion).toBe(2);
    // 예전 계획이라 업데이트한 날이 전날이어도 나온다
    expect(ids(once, MON)).toEqual(['card-plan-p', 'a']);
  });

  it('백업에서 가져와도 한 장이다', () => {
    const result = parseBackup(JSON.stringify(createBackup(old())), createInitialState(MON));
    expect(result.ok && planCards(result.state)).toHaveLength(1);
    const again = result.ok && parseBackup(JSON.stringify(createBackup(result.state)), createInitialState(MON));
    expect(again && again.ok && planCards(again.state)).toHaveLength(1);
  });

  it('겹친 카드는 한 장으로 모으고 오늘 본 표시는 잃지 않는다', () => {
    const state = withPlan();
    const [first] = planCards(state);
    const doubled = { ...state, cards: [...state.cards, { ...first!, id: 'x', rehearsedAt: MON }] };
    expect(planCards(reopen(doubled))).toEqual([{ ...first, rehearsedAt: MON }]);
    expect(isShown(reopen(doubled), MON)).toBe(false);
  });

  it('손으로 고친 백업에 활성 계획이 둘이면 카드는 늦게 만든 쪽 하나만 나온다', () => {
    const state = withPlan();
    const second = { ...state.plans.at(-1)!, id: 'q', createdAt: at('2026-12-03') } as SparringPlan;
    const loaded = reopen({ ...state, plans: [...state.plans, second] });
    expect(ids(loaded, MON)).toEqual(['card-plan-q']);
    expect(loaded.cards.find((c) => c.id === 'card-plan-p')?.archivedAt).toBeDefined();
  });

  it('깨진 카드가 섞여 있어도 넘어간다', () => {
    const state = { ...old(), cards: [null, 3] as unknown as Card[] };
    expect(() => syncPlanCards(state)).not.toThrow();
  });
});

describe('문구', () => {
  const dock = (over: Partial<PrimaryActionInput>) =>
    planDock({
      today: MON,
      trainingWeekdays: TUE_THU,
      isRestWeek: false,
      sessionDates: ['2026-12-03'],
      checkedDates: [],
      pendingSessions: 0,
      pendingTechniques: 0,
      dueCards: 0,
      resume: null,
      hasActivePlan: true,
      isPlanOffThisWeek: false,
      isReturnMode: false,
      ...over,
    });

  it('계획 카드 한 장뿐이면 Dock은 「계획 떠올리기 · 30초」', () => {
    const only = reviewNow(withPlan(), MON);
    expect(only.planCard).toBe('only');
    expect(dock({ dueCards: only.next.length, planCard: only.planCard })).toMatchObject({
      rank: 5,
      primary: { label: '계획 떠올리기 · 30초' },
    });
    expect(dock({ dueCards: 3, planCard: 'first' }).primary.label).toBe('복습 3장 · 약 1분');
  });

  it('계획을 정한 뒤 알림은 카드가 실제로 나오는 날이다', () => {
    expect(planSavedToast({ trainingWeekdays: TUE_THU }, FRI)).toContain('수련 전날');
    expect(planSavedToast({ trainingWeekdays: TUE_THU }, SUN)).toContain('내일');
    expect(planSavedToast({ trainingWeekdays: TUE_THU }, MON)).toContain('내일');
    expect(planSavedToast({ trainingWeekdays: [] }, FRI)).toContain('내일');
  });
});
