import { describe, expect, it } from 'vitest';
import type { AppState, Session } from '../../types';
import { createObservePlan } from '../plan';
import { logSessionState, reflectPlanOf } from '../plan-loop';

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
