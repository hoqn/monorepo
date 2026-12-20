import { describe, expect, it } from 'vitest';
import type { AppState, PlanContent, Session } from '../../types';
import {
  commitPlan,
  createObservePlan,
  dismissSuggestion,
  evaluatePlan,
  isSuggestionVisible,
  lastCheckLine,
  loopClosedCount,
  nextPlanChoices,
  planForSession,
  savedToast,
  selectActivePlan,
  suggestContext,
  thrownByOrder,
  verdictCopy,
  verdictLine,
  type PlanAnswer,
} from '../plan';
import { logSessionState, reflectState } from '../plan-loop';
import { defendTechniqueOrder, settlePlan, triggerParts } from '../plan-materials';

/**
 * 회고 연결(U4) 끝에서 끝까지: 계획을 세우고 → 빠른 기록(S4)·정리(RP)에서 칩을 고르면 → 판정이 바뀌고 →
 * 이번 주 카드와 R4에 제안이 뜨고 → 받아들이면 다음 계획이 된다. 화면이 부르는 함수를 같은 순서로 부른다.
 */

const START = '2026-11-02';
const day = (n: number) => {
  const d = new Date(`${START}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function emptyState(): AppState {
  return {
    schemaVersion: 2,
    cards: [],
    sessions: [],
    notes: {},
    reps: {},
    reviewLog: [],
    settings: { trainingWeekdays: [2, 4], autoplayVideo: true },
    reviewProgress: null,
    checkins: [],
    questions: [],
    plans: [],
    planChecks: [],
    planOffWeeks: [],
    restWeeks: [],
    organizeDraft: null,
  };
}

const MOVE_OUCHI: PlanContent = settlePlan({
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'o-uchi-gari',
});

function withPlan(content: PlanContent, id = 'p1'): AppState {
  const s = emptyState();
  return { ...s, plans: commitPlan(s.plans, content, { id, now: `${START}T08:00:00`, origin: 'builder' }).plans };
}

let seq = 0;
/** 탈의실 빠른 기록: 기술 칩 + (계획이 있으면) 계획 칩 하나 + 저장. App이 하는 일과 같다 */
function quickLog(state: AppState, date: string, answer: PlanAnswer | null): AppState {
  seq += 1;
  const session: Session = { id: `s${seq}`, date, techniqueIds: ['o-uchi-gari'], unknownNotes: [] };
  const plan = planForSession(date, state.plans);
  return logSessionState(state, session, plan !== undefined && answer !== null ? { planId: plan.id, ...answer } : null, `c${seq}`);
}

const reach = (r: PlanAnswer['reach']): PlanAnswer => ({ reach: r, blankMoments: [] });

/** 이번 주 카드와 R4가 보는 것 */
function view(state: AppState, today: string) {
  const plan = selectActivePlan(state.plans)!;
  const verdict = evaluatePlan(plan, state.planChecks, today);
  const visible = isSuggestionVisible(plan, verdict, state.planChecks);
  const ctx = { ...suggestContext(state.plans, state.planChecks, state.sessions, today), triggersOf: triggerParts };
  return {
    plan,
    verdict,
    banner: visible ? verdictCopy(plan, verdict) : null,
    line: verdictLine(plan, verdict),
    choices: nextPlanChoices(plan, visible ? verdict : { kind: 'keep', counted: 0 }, ctx, settlePlan),
  };
}

describe('회고가 쌓이면 사다리 제안이 뜬다(끝에서 끝까지)', () => {
  it('3일 중 2일 걸어 봤으면 → 다음 순간 제안 → R4 한 탭으로 다음 계획', () => {
    let s = withPlan(MOVE_OUCHI);
    expect(s.plans[0]?.sentence).toBe('다리 넓게 벌어지면 안다리');

    s = quickLog(s, day(1), reach('tried'));
    expect(view(s, day(1)).banner).toBeNull(); // 아직 한 번
    expect(view(s, day(1)).line).toBe('아직 한 번이에요');
    expect(view(s, day(1)).choices[0]?.kind).toBe('keep');

    s = quickLog(s, day(4), reach('froze'));
    expect(view(s, day(4)).banner).toBeNull();

    // 「걸었는데 막혔어요」도 걸어 본 것으로 센다
    s = quickLog(s, day(8), reach('tried-blocked'));
    const v = view(s, day(8));
    expect(v.verdict).toEqual({ kind: 'next', successes: 2 });
    expect(v.banner).toMatchObject({ title: '두 번 걸어 봤어요', action: '다음 순간으로' });
    expect(lastCheckLine(v.plan, s.planChecks)).toBe('지난 대련에서 걸었는데 막혔어요');

    const [first, ...rest] = v.choices;
    expect(first).toMatchObject({ kind: 'next', title: '안다리 막히면 밭다리로', origin: 'next' });
    expect(rest.map((c) => c.kind)).toEqual(['keep', 'redo']);

    // R4 기본 선택을 그대로 확정(1탭) → 앞 계획 졸업, 새 창
    const committed = commitPlan(s.plans, first!.content!, { id: 'p2', now: `${day(9)}T07:30:00`, origin: 'next' });
    s = { ...s, plans: committed.plans };
    expect(s.plans.find((p) => p.id === 'p1')?.status).toBe('graduated');
    expect(selectActivePlan(s.plans)?.moment).toBe('chain');
    expect(view(s, day(9)).verdict.kind).toBe('too-early');
  });

  it('최근 2일 연속 못 했으면 → 쉽게 제안(첫 후보·둘째 후보·그대로)', () => {
    let s = withPlan(MOVE_OUCHI);
    s = quickLog(s, day(1), reach('tried'));
    s = quickLog(s, day(4), reach('froze'));
    expect(view(s, day(4)).banner).toBeNull();
    s = quickLog(s, day(8), reach('froze'));
    const v = view(s, day(8));
    expect(v.verdict).toEqual({ kind: 'easier', reason: 'froze' });
    expect(v.banner).toMatchObject({ title: '두 번 연속 못 들어갔어요', action: '한 단계 쉽게' });
    expect(v.choices.map((c) => [c.kind, c.title, c.note])).toEqual([
      ['easier', '한 판에 한 번 안다리 걸어 보기', '신호 빼고 걸어 보기만'],
      ['easier', '한 손이라도 먼저 잡기', '앞 순간으로'],
      ['keep', '다리 넓게 벌어지면 안다리', null],
    ]);
  });

  it('신호를 못 봤으면 같은 기술의 다른 신호부터(가이드에 둘째 신호가 있을 때)', () => {
    const seoi = settlePlan({
      kind: 'moment',
      moment: 'move',
      shape: 'full',
      techniqueId: 'seoi-nage',
      trigger: triggerParts('seoi-nage')[0],
    });
    let s = withPlan(seoi);
    expect(s.plans[0]?.sentence).toBe('앞으로 끌려 나오면 업어치기');
    s = quickLog(s, day(1), reach('missed'));
    s = quickLog(s, day(4), reach('missed'));
    const v = view(s, day(4));
    expect(v.verdict).toEqual({ kind: 'easier', reason: 'missed' });
    expect(v.choices.slice(0, 2).map((c) => [c.title, c.note])).toEqual([
      ['왼발로 체중 옮길 때 업어치기', '같은 기술, 다른 신호'],
      ['한 판에 한 번 업어치기 걸어 보기', '신호 빼고 걸어 보기만'],
    ]);
    // 다른 신호 후보는 출처 꼬리표가 가이드 그대로다(지어내지 않는다)
    expect(v.choices[0]?.content?.trigger?.origin).toMatchObject({ kind: 'guide', techniqueId: 'seoi-nage', index: 1 });
    // 신호가 하나뿐인 기술은 바로 「신호 없이」
    expect(triggerParts('o-uchi-gari')).toHaveLength(1);
  });

  it('탈의실을 건너뛰어도 정리 RP에서 받은 회고로 판정이 움직인다', () => {
    let s = withPlan(MOVE_OUCHI);
    s = quickLog(s, day(1), reach('tried'));
    s = quickLog(s, day(4), null); // 탈의실에서 칩을 안 고름
    expect(s.planChecks).toHaveLength(1);
    const skipped = s.sessions[1]!;
    s = reflectState(s, { planId: 'p1', sessionId: skipped.id, date: skipped.date }, reach('tried'), 'rp1');
    expect(s.planChecks.find((c) => c.sessionId === skipped.id)?.editedIn).toBe('reflection');
    expect(view(s, day(4)).verdict.kind).toBe('next');
    // RP에서 탈의실 답을 고치면 그 수련의 회고 하나만 바뀐다
    s = reflectState(s, { planId: 'p1', sessionId: skipped.id, date: skipped.date }, reach('froze'), 'rp2');
    expect(s.planChecks.filter((c) => c.sessionId === skipped.id)).toHaveLength(1);
    expect(view(s, day(4)).verdict.kind).toBe('keep');
    // 칩을 다 풀면 회고가 없어진다
    s = reflectState(s, { planId: 'p1', sessionId: skipped.id, date: skipped.date }, null, 'rp3');
    expect(s.planChecks).toHaveLength(1);
  });

  it('「한 번 더」로 넘기면 R4도 그대로가 기본이고, 다음 회고가 생기면 다시 뜬다', () => {
    let s = withPlan(MOVE_OUCHI);
    s = quickLog(s, day(1), reach('tried'));
    s = quickLog(s, day(4), reach('tried'));
    expect(view(s, day(4)).choices[0]?.kind).toBe('next');
    s = { ...s, plans: dismissSuggestion(s.plans, 'p1', day(5)) };
    expect(view(s, day(5)).banner).toBeNull();
    expect(view(s, day(5)).choices[0]?.kind).toBe('keep');
    s = quickLog(s, day(8), reach('tried'));
    expect(view(s, day(8)).banner).not.toBeNull();
  });

  it('관찰 계획: 하얘진 순간 칩 → R4가 그 순간을 추천', () => {
    const s0 = emptyState();
    let s: AppState = { ...s0, plans: [createObservePlan('o1', `${START}T08:00:00`)] };
    s = quickLog(s, day(1), { reach: null, blankMoments: ['defend', 'grip'] });
    const v = view(s, day(1));
    expect(v.verdict).toMatchObject({ kind: 'pick', moment: 'grip' });
    expect(v.choices[0]).toMatchObject({ kind: 'pick', title: '잡기 싸움', route: { moment: 'grip' } });
  });
});

describe('루프 닫힘 지표(설계 8장)', () => {
  it('계획이 있는 수련에서 칩 하나만 골라도 센다. 칩 없는 수련·계획 없는 수련은 안 센다', () => {
    let s = emptyState();
    s = quickLog(s, day(0), reach('tried')); // 계획 없음
    s = { ...s, plans: commitPlan(s.plans, MOVE_OUCHI, { id: 'p1', now: `${day(0)}T23:00:00`, origin: 'builder' }).plans };
    s = quickLog(s, day(1), reach('froze'));
    s = quickLog(s, day(4), null);
    s = quickLog(s, day(8), reach('no-chance'));
    expect(loopClosedCount(s.sessions, s.plans, s.planChecks)).toBe(2);
  });

  it('저장 토스트: 걸어 본 칩만 「목표대로」, 걸었는데 막혔으면 그 말 그대로(9차 써 보기 4), 막힘 칩에는 아무 말도 붙이지 않는다', () => {
    const p = withPlan(MOVE_OUCHI).plans[0]!;
    expect(savedToast(p, reach('tried'))).toBe('저장했어요 · 목표대로 한 번 걸어 봤어요');
    expect(savedToast(p, reach('tried-blocked'))).toBe('저장했어요 · 걸었는데 막혔어요');
    expect(savedToast(p, reach('froze'))).toBe('저장했어요. 정리는 출퇴근길에 몇 분이면 돼요');
    expect(savedToast(p, null)).toBe('저장했어요. 정리는 출퇴근길에 몇 분이면 돼요');
  });
});

describe('막기 칸 기록순', () => {
  it('공격받을 때 회고에서 넘어간 기술이 많은 순으로 앞에 온다', () => {
    let s = withPlan({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' }, 'd1');
    s = quickLog(s, day(1), reach('tried-blocked'));
    s = quickLog(s, day(4), reach('no-chance')); // 안 왔으면 세지 않는다
    s = { ...s, plans: commitPlan(s.plans, { kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'o-soto-gari' }, { id: 'd2', now: `${day(5)}T08:00:00`, origin: 'builder' }).plans };
    s = quickLog(s, day(8), reach('missed'));
    s = quickLog(s, day(11), reach('froze'));
    expect(thrownByOrder(s.plans, s.planChecks, day(11))).toEqual(['o-soto-gari', 'uchi-mata']);
    const order = defendTechniqueOrder(s.plans, s.planChecks, day(11));
    expect(order.slice(0, 2)).toEqual(['o-soto-gari', 'uchi-mata']);
    expect(new Set(order).size).toBe(order.length);
    // 8주 지난 기록은 안 센다
    expect(thrownByOrder(s.plans, s.planChecks, day(11 + 60))).toEqual([]);
    // 다음 순간(defend → 다시 move)과 chain → defend 후보도 이 기록을 쓴다
    expect(suggestContext(s.plans, s.planChecks, s.sessions, day(11)).topThrownBy).toBe('o-soto-gari');
  });
});
