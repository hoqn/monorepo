import { describe, expect, it } from 'vitest';
import type { AppState, Session } from '../../types';
import { createObservePlan } from '../plan';
import { logSessionState, reflectPlanOf } from '../plan-loop';
import { FIRST_LOG_LABEL, firstWeekStage, seedsAllowed } from '../first-week';
import { planDock, type PrimaryActionInput } from '../primary-action';
import { reviewNow, startReviewState } from '../review-state';
import { createInitialState } from '../storage';
import { reconcile } from '../migrate';
import { organizeState } from '../organize';

/** 스펙 8 「첫 주 흐름」의 순수 함수 */

const TODAY = '2026-12-14';

function emptyState(): AppState {
  return {
    schemaVersion: 2,
    cards: [],
    sessions: [],
    notes: {},
    reps: {},
    reviewLog: [],
    settings: { trainingWeekdays: [], autoplayVideo: true },
    reviewProgress: null,
    checkins: [],
    questions: [],
    plans: [createObservePlan('plan-first-observe', '2026-12-01T00:00:00.000Z')],
    planChecks: [],
    planOffWeeks: [],
    restWeeks: [],
    organizeDraft: null,
  };
}

const session = (extra: Partial<Session> = {}): Session => ({
  id: 's1',
  date: TODAY,
  techniqueIds: ['seoi-nage', 'o-soto-gari'],
  unknownNotes: [],
  ...extra,
});

describe('2. 정리는 정리에서 끝내기: 대련 돌아보기는 답하지 않았을 때만', () => {
  it('빠른 기록에서 답하지 않았으면 돌아보기를 묻는다', () => {
    const state = logSessionState(emptyState(), session(), null, 'c1', TODAY);
    expect(reflectPlanOf(state.sessions[0]!, state.plans, state.planChecks)?.id).toBe('plan-first-observe');
  });

  it('빠른 기록에서 답했으면 묻지 않는다', () => {
    const answer = { planId: 'plan-first-observe', reach: 'tried' as const, blankMoments: [] };
    const state = logSessionState(emptyState(), session(), answer, 'c1', TODAY);
    expect(reflectPlanOf(state.sessions[0]!, state.plans, state.planChecks)).toBeUndefined();
  });

  it('복귀 첫 기록과 계획이 없는 수련은 묻지 않는다', () => {
    const state = emptyState();
    expect(reflectPlanOf(session({ isReturn: true }), state.plans, [])).toBeUndefined();
    expect(reflectPlanOf(session({ date: '2026-11-01' }), state.plans, [])).toBeUndefined();
  });
});

const TOMORROW = '2026-12-15';

describe('4. 첫 사용: 단계 판정(firstWeekStage)', () => {
  it('기록 0개면 first', () => {
    expect(firstWeekStage({ sessions: [] })).toBe('first');
    expect(firstWeekStage({ sessions: [], firstLogDate: TODAY })).toBe('first');
  });

  it('이 흐름으로 첫 기록을 남겼고 정리한 기록이 없으면 logged, 정리하면 regular', () => {
    const state = logSessionState(createInitialState(TODAY), session(), null, 'c1', TODAY);
    expect(state.firstLogDate).toBe(TODAY);
    expect(firstWeekStage(state)).toBe('logged');
    const organized = organizeState(state, 's1', [{ techniqueId: 'seoi-nage', memo: '등' }, { techniqueId: 'o-soto-gari', memo: null }], TODAY, () => `card-${Math.random()}`).state;
    expect(firstWeekStage(organized)).toBe('regular');
  });

  it('기존 사용자(기록 있음, firstLogDate 없음)는 정리 전 기록만 있어도 regular — 화면이 바뀌지 않는다', () => {
    expect(firstWeekStage({ sessions: [session()] })).toBe('regular');
  });

  it('다녀온 것만 남긴 첫 기록은 저장하며 정리한 것으로 두어 곧바로 regular', () => {
    const state = logSessionState(createInitialState(TODAY), session({ techniqueIds: [] }), null, 'c1', TODAY);
    expect(firstWeekStage(state)).toBe('regular');
  });

  it('firstLogDate는 기록이 하나도 없을 때의 기록에만 남는다', () => {
    const first = logSessionState(createInitialState(TODAY), session(), null, 'c1', TODAY);
    const second = logSessionState(first, session({ id: 's2' }), null, 'c2', TOMORROW);
    expect(second.firstLogDate).toBe(TODAY);
  });
});

describe('4. 기본 카드는 첫 기록 다음 날부터(seedsAllowed · 큐)', () => {
  it('기록 0개면 기본 카드가 큐에 없다: 첫 Dock이 「복습 10장」이 아니다', () => {
    const state = createInitialState(TODAY);
    expect(state.cards.filter((c) => c.isSeed && c.dueDate <= TODAY).length).toBeGreaterThan(0);
    expect(seedsAllowed(state, TODAY)).toBe(false);
    expect(reviewNow(state, TODAY).next).toEqual([]);
  });

  it('첫 기록한 날에도 없고, 다음 날부터 나온다', () => {
    const state = logSessionState(createInitialState(TODAY), session(), null, 'c1', TODAY);
    expect(reviewNow(state, TODAY).next.filter((c) => c.isSeed)).toEqual([]);
    expect(reviewNow(state, TOMORROW).next.filter((c) => c.isSeed).length).toBeGreaterThan(0);
  });

  it('다음 날 내 카드가 있으면 내 카드 먼저, 기본 카드는 절반까지(복습 흐름 3)', () => {
    const logged = logSessionState(createInitialState(TODAY), session(), null, 'c1', TODAY);
    let n = 0;
    const organized = organizeState(logged, 's1', [{ techniqueId: 'seoi-nage', memo: '등을 붙여요' }, { techniqueId: 'o-soto-gari', memo: '뒤꿈치' }], TODAY, () => `card-${(n += 1)}`).state;
    const next = reviewNow(organized, TOMORROW).next;
    expect(next.length).toBe(8);
    expect(next.slice(0, 4).every((c) => c.isSeed !== true)).toBe(true);
    expect(next.slice(4).every((c) => c.isSeed === true)).toBe(true);
  });

  it('하다 만 복습에 기본 카드가 남아 있어도 기록이 없으면 이어서 하지 않는다', () => {
    const old = { ...createInitialState(TODAY), sessions: [session({ organizedAt: TODAY })] };
    const started = startReviewState(old, TODAY);
    expect(started.reviewProgress?.queue.length).toBeGreaterThan(0);
    const cleared = { ...started, sessions: [] };
    expect(reviewNow(cleared, TODAY).isResumable).toBe(false);
  });

  it('기존 사용자(firstLogDate 없음)는 기록이 있으면 지금처럼 기본 카드가 나온다', () => {
    const state = { ...createInitialState(TODAY), sessions: [session({ organizedAt: TODAY })] };
    expect(seedsAllowed(state, TODAY)).toBe(true);
    const due = state.cards.filter((c) => c.isSeed && c.dueDate <= TODAY).length;
    expect(due).toBeGreaterThan(0);
    expect(reviewNow(state, TODAY).next.length).toBe(due);
  });
});

describe('4. Dock: 처음 연 사람은 「첫 기록 남기기 · 30초」', () => {
  const input = (overrides: Partial<PrimaryActionInput> = {}): PrimaryActionInput => ({
    today: TODAY,
    trainingWeekdays: [1, 3],
    isRestWeek: false,
    sessionDates: [],
    checkedDates: [],
    pendingSessions: 0,
    pendingTechniques: 0,
    dueCards: 0,
    resume: null,
    hasActivePlan: true,
    isPlanOffThisWeek: false,
    isReturnMode: false,
    ...overrides,
  });

  it('수련일이어도, 요일이 있어도 첫 기록 하나만(할 일 줄 없음)', () => {
    const plan = planDock(input({ isFirstUse: true }));
    expect(plan.primary).toEqual({ kind: 'log', date: TODAY, label: FIRST_LOG_LABEL });
    expect(plan.variant).toBe('primary');
    expect(plan.others).toEqual([]);
    expect(plan.isAllDone).toBe(false);
  });

  it('isFirstUse가 없으면 지금 규칙 그대로(기존 사용자)', () => {
    expect(planDock(input()).primary.label).toBe('도장 다녀왔어요');
    expect(planDock(input({ isFirstUse: false }))).toEqual(planDock(input()));
  });
});

describe('4. 저장값: firstLogDate는 선택 키', () => {
  it('없으면 만들지 않고, 있으면 그대로, 깨졌으면 버린다', () => {
    const fallback = createInitialState(TODAY);
    const base = { schemaVersion: 2, sessions: [session({ organizedAt: TODAY })], cards: [] };
    expect('firstLogDate' in reconcile(base, fallback)).toBe(false);
    expect(reconcile({ ...base, firstLogDate: TODAY }, fallback).firstLogDate).toBe(TODAY);
    expect('firstLogDate' in reconcile({ ...base, firstLogDate: 'yesterday' }, fallback)).toBe(false);
    expect(reconcile(base, fallback).schemaVersion).toBe(2);
  });
});
