import { describe, expect, it } from 'vitest';
import type { AppState, Card, PlanContent, Session } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { reconcile } from '../migrate';
import { commitPlan } from '../plan';
import { applyPlans, planCardId } from '../plan-cards';
import { logSessionState } from '../plan-loop';
import { planDock, type PrimaryActionInput } from '../primary-action';
import { dueAfterPlanChange, planSavedToast, queueOptionsOf, reviewNow, startReviewState } from '../review-state';
import {
  RETURN_LIMIT,
  isFirstBack,
  isLastWeekOpen,
  isRestWeek,
  isReturnMode,
  isReturnWeek,
  missedWeeks,
  restCandidates,
  rhythmLabel,
  rhythmOf,
  canOpenRhythm,
  toggleRestWeek,
} from '../rhythm';
import { buildQueue, nextReviewDate } from '../scheduler';
import { createInitialState } from '../storage';

// 2026-12-07(월) ~ 12-13(일)이 「이번 주」
const MON = '2026-12-07';
const TUE = '2026-12-08';
const FRI = '2026-12-11';
const SUN = '2026-12-13';
const NEXT_MON = '2026-12-14';
const weeksAgo = (n: number, day = 1) => {
  const d = new Date(`${MON}T12:00:00`);
  d.setDate(d.getDate() - 7 * n + day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const monday = (n: number) => weeksAgo(n, 0);

describe('리듬 세는 법', () => {
  it('처음 기록한 주에는 리듬 줄을 눌러 열 것이 없다(S씨 써 보기 9)', () => {
    const first = rhythmOf([TUE], [], TUE);
    expect(rhythmLabel(first, false)).toBe('도장 간 주 · 지금까지 1주');
    expect(canOpenRhythm(first, false, restCandidates([TUE], [], TUE))).toBe(false);
    const twoWeeks = rhythmOf([weeksAgo(1), TUE], [], TUE);
    expect(canOpenRhythm(twoWeeks, false, restCandidates([weeksAgo(1), TUE], [], TUE))).toBe(true);
    expect(canOpenRhythm(null, true, [])).toBe(true);
    expect(canOpenRhythm(null, false, [])).toBe(false);
  });

  it('기록이 없으면 리듬 줄이 없다', () => {
    expect(rhythmOf([], [], TUE)).toBeNull();
    expect(rhythmLabel(null, false)).toBeNull();
  });

  it('완료 1: 지난주에 갔다면 월요일에 열어도 숫자가 일요일과 같다(이번 주는 다녀온 뒤부터 센다)', () => {
    const dates = Array.from({ length: 10 }, (_, i) => weeksAgo(i + 1)); // 지난주부터 10주 연속
    const sunday = rhythmOf(dates, [], '2026-12-06');
    const monday0 = rhythmOf(dates, [], MON);
    // 일요일(12/6)에는 그 주(11/30 주)가 이번 주이고 다녀왔다 → 8주 중 8주
    expect(rhythmLabel(sunday, false)).toBe('도장 간 주 · 최근 8주 중 8주');
    expect(rhythmLabel(monday0, false)).toBe('도장 간 주 · 최근 8주 중 8주');
    // 이번 주에 다녀오면 이번 주부터 센다
    expect(rhythmOf([...dates, TUE], [], TUE)?.weeks.at(-1)).toEqual({ monday: MON, went: true, isRest: false });
  });

  it('지난주를 빠졌을 때만 숫자가 준다', () => {
    const dates = Array.from({ length: 9 }, (_, i) => weeksAgo(i + 2)); // 지난주만 비었다
    expect(rhythmOf(dates, [], TUE)?.went).toBe(7);
  });

  it('8주 미만이면 「지금까지」, 첫 기록보다 앞 주는 세지 않는다', () => {
    const r = rhythmOf([weeksAgo(3), weeksAgo(1)], [], TUE);
    expect(r).toMatchObject({ went: 2, counted: 3, isFull: false });
    expect(r?.weeks.map((w) => w.monday)).toEqual([monday(3), monday(2), monday(1)]);
    expect(rhythmLabel(r, false)).toBe('도장 간 주 · 지금까지 2주');
  });

  it('쉬는 주는 빼고 그만큼 앞 주를 본다. 그래서 늘 8주다', () => {
    const dates = Array.from({ length: 12 }, (_, i) => weeksAgo(i + 1)).filter((d) => d !== weeksAgo(3));
    const r = rhythmOf(dates, [monday(3)], TUE)!;
    expect(r.counted).toBe(8);
    expect(r.went).toBe(8);
    expect(r.weeks).toHaveLength(9);
    expect(r.weeks.find((w) => w.monday === monday(3))).toEqual({ monday: monday(3), went: false, isRest: true });
  });

  it('쉬는 주에 기록이 있으면 간 주다', () => {
    const r = rhythmOf([weeksAgo(2), weeksAgo(1)], [monday(1)], TUE)!;
    expect(r.weeks.at(-1)).toEqual({ monday: monday(1), went: true, isRest: false });
  });

  it('복귀 중이면 숫자 대신 「쉬는 주 정하기」', () => {
    expect(rhythmLabel(rhythmOf([weeksAgo(4)], [], TUE), true)).toBe('쉬는 주 정하기');
  });
});

describe('쉬는 주', () => {
  it('이번 주와 기록 없는 지난 주만 정할 수 있다. 다음 주와 기록 있는 주는 안 된다', () => {
    const dates = [weeksAgo(3), weeksAgo(1)];
    expect(restCandidates(dates, [], TUE)).toEqual([MON, monday(2)]);
    expect(toggleRestWeek([], NEXT_MON, true, dates, TUE)).toEqual([]);
    expect(toggleRestWeek([], monday(1), true, dates, TUE)).toEqual([]);
    expect(toggleRestWeek([], monday(2), true, dates, TUE)).toEqual([monday(2)]);
    expect(toggleRestWeek([monday(2)], monday(2), false, dates, TUE)).toEqual([]);
  });

  it('이번 주에 기록이 있으면 쉬는 주가 아니다', () => {
    expect(isRestWeek([weeksAgo(1)], [MON], TUE)).toBe(true);
    expect(isRestWeek([weeksAgo(1), TUE], [MON], FRI)).toBe(false);
  });

  it('완료 2: 지난주 하나만 비면 줄이 올라오고, 지난주를 쉬는 주로 두면 내려간다', () => {
    const dates = [weeksAgo(3), weeksAgo(2)];
    expect(isLastWeekOpen(dates, [], TUE)).toBe(true);
    expect(isLastWeekOpen(dates, [monday(1)], TUE)).toBe(false);
    // 이번 주에 다녀왔으면 올라오지 않는다
    expect(isLastWeekOpen([...dates, TUE], [], FRI)).toBe(false);
    // 첫 기록이 지난주보다 앞에 없으면 올라오지 않는다
    expect(isLastWeekOpen([TUE], [], FRI)).toBe(false);
  });

  it('쉬는 주 다음에 한 주가 비면 올라오지 않고 복귀가 먼저다', () => {
    const dates = [weeksAgo(3)];
    expect(isReturnMode(dates, [monday(2)], TUE)).toBe(true);
    expect(isLastWeekOpen(dates, [monday(2)], TUE)).toBe(false);
  });
});

describe('복귀 판정과 주 경계', () => {
  // 스펙의 예: 11월 17일(화)이 마지막이면 11/23 주와 11/30 주가 비었으므로 12월 7일(월)부터 복귀
  const LAST = '2026-11-17';

  it('기록 없는 주가 2주 이상이면 월요일부터 복귀', () => {
    expect(missedWeeks([LAST], MON)).toBe(2);
    expect(isReturnMode([LAST], [], MON)).toBe(true);
    expect(isReturnMode([LAST], [], SUN)).toBe(true);
    // 그 전 주 일요일에는 아직 한 주만 비었다
    expect(isReturnMode([LAST], [], '2026-12-06')).toBe(false);
  });

  it('첫 기록 전에는 복귀가 아니다', () => {
    expect(missedWeeks([], MON)).toBeNull();
    expect(isReturnMode([], [], MON)).toBe(false);
  });

  it('두 주를 모두 쉬는 주로 두어도 복귀다(정한 것: 쉬는 주도 기록 없는 주로 센다)', () => {
    expect(isReturnMode([LAST], ['2026-11-23', '2026-11-30'], MON)).toBe(true);
  });

  it('이번 주를 쉬는 주로 두면 복귀 대신 쉬는 주, 다음 주 월요일에 다시 복귀', () => {
    expect(isReturnMode([LAST], [MON], TUE)).toBe(false);
    expect(isRestWeek([LAST], [MON], TUE)).toBe(true);
    expect(isReturnMode([LAST], [MON], NEXT_MON)).toBe(true);
  });

  it('다녀온 기록을 남기면 저절로 끝난다', () => {
    expect(isReturnMode([LAST, TUE], [], FRI)).toBe(false);
  });

  it('새 기록의 복귀 첫 기록 판정은 그보다 앞선 기록만 본다. 이번 주가 쉬는 주여도 복귀 첫 수련', () => {
    expect(isFirstBack([LAST], TUE)).toBe(true);
    expect(isFirstBack([LAST, MON], TUE)).toBe(false);
    expect(isFirstBack([], TUE)).toBe(false);
    expect(isFirstBack(['2026-11-24'], TUE)).toBe(false);
  });
});

// ── 상태를 거치는 판정 ──
const GRIP: PlanContent = {
  kind: 'moment',
  moment: 'grip',
  shape: 'full',
  grip: { text: '깃 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-collar' } },
};
const TUE_THU = [2, 4];
const session = (id: string, date: string, techniqueIds: string[] = ['seoi-nage'], over: Partial<Session> = {}): Session => ({
  id,
  date,
  techniqueIds,
  unknownNotes: [],
  organizedAt: date,
  ...over,
});
const due = (id: string, dueDate = '2026-12-01', techniqueId?: string): Card => ({
  id,
  type: '명칭',
  front: id,
  step: 1,
  dueDate,
  ...(techniqueId !== undefined ? { techniqueId } : {}),
});
const stateWith = (sessions: Session[], cards: Card[], over: Partial<AppState> = {}): AppState => {
  const base: AppState = {
    ...createInitialState('2026-10-01'),
    plans: [],
    cards,
    sessions,
    settings: { trainingWeekdays: TUE_THU, autoplayVideo: true },
    ...over,
  };
  return applyPlans(base, commitPlan([], GRIP, { id: 'p', now: new Date('2026-10-01T09:00:00').toISOString(), origin: 'builder' }).plans, '2026-10-01');
};
const PLAN_CARD = planCardId('p');
const ids = (s: AppState, today: string) => reviewNow(s, today).next.map((c) => c.id);

describe('쉬는 주의 복습 순서(더할 결정)', () => {
  // 매주 다녀온 사람. 다음 수련은 목요일(12/10), 오늘 수요일(12/9)은 전날
  const WED = '2026-12-09';
  const regular = [session('a', weeksAgo(2)), session('b', weeksAgo(1))];

  it('평소에는 수련 전날 계획 카드가 맨 앞이고 최근 기술 카드를 앞당긴다', () => {
    const s = stateWith(regular, [due('old'), { ...due('soon', '2026-12-20'), techniqueId: 'seoi-nage' }]);
    expect(ids(s, WED)[0]).toBe(PLAN_CARD);
    expect(ids(s, WED)).toContain('soon');
  });

  it('이번 주가 쉬는 주면 계획 심상 카드를 앞당기지 않고 수련일 기준으로 앞당기지도 않는다', () => {
    const s = stateWith(regular, [due('old'), { ...due('soon', '2026-12-20'), techniqueId: 'seoi-nage' }], { restWeeks: [MON] });
    expect(ids(s, WED)).toEqual(['old']);
    // 정리 끝 「다음 복습은 N일 뒤」도 같은 판정: 쉬는 주에는 앞당겨 나오지 않는다
    const soon = s.cards.find((c) => c.id === 'soon')!;
    expect(nextReviewDate(soon, queueOptionsOf(s, WED))).toBe('2026-12-14');
  });

  it('계획 저장 알림도 같은 판정이다', () => {
    const s = stateWith(regular, [], { restWeeks: [MON] });
    expect(planSavedToast(queueOptionsOf(s, TUE), TUE)).toContain('수련 전날');
    expect(planSavedToast(queueOptionsOf(stateWith(regular, []), TUE), TUE)).toContain('내일');
  });

  it('그날 정리하거나 복습한 카드는 그날 다시 앞당기지 않는 규칙은 그대로', () => {
    const s = stateWith(regular, [{ ...due('fresh', '2026-12-20', 'seoi-nage'), organizedAt: WED }]);
    expect(ids(s, WED)).not.toContain('fresh');
  });
});

describe('복귀 중의 복습(더할 결정)', () => {
  const LAST = '2026-11-17';
  const many = Array.from({ length: 12 }, (_, i) => due(`c${i}`));

  it('복귀 중에는 쉬기 전 계획의 심상 카드를 맨 앞에 올리지 않고, 5장까지', () => {
    const s = stateWith([session('a', LAST)], many);
    const WED = '2026-12-09';
    expect(ids(s, WED)).not.toContain(PLAN_CARD);
    expect(ids(s, WED)).toHaveLength(RETURN_LIMIT);
    // 「이어서 복습 N장」(계획을 바꾼 뒤)도 같은 상한
    expect(dueAfterPlanChange(s, WED)).toBe(RETURN_LIMIT);
  });

  it('복귀한 주의 5장 상한은 심상 카드까지 포함한다', () => {
    const WED = '2026-12-09';
    const back = logSessionState(stateWith([session('a', LAST)], many), session('b', TUE, ['seoi-nage'], { organizedAt: TUE }), null, 'c1', TUE);
    expect(back.sessions.at(-1)?.isReturn).toBe(true);
    expect(isReturnWeek(back.sessions, WED)).toBe(true);
    const next = ids(back, WED);
    expect(next[0]).toBe(PLAN_CARD);
    expect(next).toHaveLength(RETURN_LIMIT);
    // 다음 주에는 평소대로
    expect(buildQueue(back.cards, queueOptionsOf(back, '2026-12-16')).cards.length).toBeGreaterThan(RETURN_LIMIT);
  });

  it('오늘 5장을 끝내면 그날은 더 권하지 않는다', () => {
    const WED = '2026-12-09';
    let s = startReviewState(stateWith([session('a', LAST)], many), WED);
    const queue = s.reviewProgress!.queue;
    s = {
      ...s,
      reviewLog: queue.map((cardId) => ({ cardId, date: WED, grade: 2 as const })),
      cards: s.cards.map((c) => (queue.includes(c.id) ? { ...c, dueDate: '2026-12-20' } : c)),
      reviewProgress: { queue, index: queue.length, date: WED },
    };
    expect(reviewNow(s, WED).next).toHaveLength(0);
  });

  it('관찰 계획은 심상 카드를 만들지 않는 것도 그대로', () => {
    const s = applyPlans(
      { ...createInitialState('2026-10-01'), sessions: [session('a', LAST)] },
      createInitialState('2026-10-01').plans,
      '2026-10-01',
    );
    expect(s.cards.some((c) => c.planId !== undefined)).toBe(false);
  });
});

describe('복귀 첫 기록과 쉬는 주 기록', () => {
  const LAST = '2026-11-17';

  it('완료 3: 쉬는 주에 기록하면 restWeeks에서 빠진다(지워도 쉬는 주로 돌아가지 않는다)', () => {
    const s = stateWith([session('a', weeksAgo(1))], [], { restWeeks: [monday(2), MON] });
    const out = logSessionState(s, session('b', TUE), null, 'c1', TUE);
    expect(out.restWeeks).toEqual([monday(2)]);
    expect(out.sessions.at(-1)?.isReturn).toBeUndefined();
  });

  it('완료 4: 이번 주를 쉬는 주로 둔 채 다녀와도 복귀 첫 수련', () => {
    const s = stateWith([session('a', LAST)], [], { restWeeks: [MON] });
    expect(isReturnMode(s.sessions.map((x) => x.date), s.restWeeks, TUE)).toBe(false);
    const out = logSessionState(s, session('b', TUE), null, 'c1', TUE);
    expect(out.sessions.at(-1)?.isReturn).toBe(true);
    expect(out.restWeeks).toEqual([]);
  });
});

describe('Dock(planDock)', () => {
  const input = (over: Partial<PrimaryActionInput> = {}): PrimaryActionInput => ({
    today: TUE,
    trainingWeekdays: TUE_THU,
    isRestWeek: false,
    sessionDates: [weeksAgo(1)],
    checkedDates: [],
    pendingSessions: 0,
    pendingTechniques: 0,
    dueCards: 0,
    resume: null,
    hasActivePlan: false,
    isPlanOffThisWeek: false,
    isReturnMode: false,
    ...over,
  });

  it('쉬는 주에는 순위 1·2·4를 건너뛰고 정리·복습은 남는다', () => {
    expect(planDock(input({ isRestWeek: true })).rank).toBe(6);
    expect(planDock(input({ isRestWeek: true, dueCards: 3 })).rank).toBe(5);
    expect(planDock(input({ isRestWeek: true, pendingSessions: 1, pendingTechniques: 1 })).rank).toBe(3);
  });

  it('지난 쉬는 주의 수련일은 「다녀왔어요?」를 묻지 않는다', () => {
    // 오늘 월요일, 지난 수련일은 지난주 목요일
    const base = { today: MON, sessionDates: [weeksAgo(2)], hasActivePlan: true };
    expect(planDock(input(base)).primary.kind).toBe('checkin');
    expect(planDock(input({ ...base, restWeeks: [monday(1)] })).primary.kind).not.toBe('checkin');
  });

  it('복귀 중: 수련일이면 「도장 다녀왔어요」, 아니면 「가볍게 N장」이 정리보다 먼저', () => {
    const r = { isReturnMode: true, sessionDates: ['2026-11-17'], dueCards: 5, pendingSessions: 1, pendingTechniques: 1 };
    expect(planDock(input(r)).primary.kind).toBe('log');
    const off = planDock(input({ ...r, today: '2026-12-09' }));
    expect(off.primary.label).toBe('가볍게 5장 · 약 2분');
    expect(off.others.map((a) => a.kind)).toEqual(['organize']);
    // 5장을 끝냈으면 정리, 그것도 없으면 할 일 없음
    expect(planDock(input({ ...r, today: '2026-12-09', dueCards: 0 })).primary.kind).toBe('organize');
    expect(planDock(input({ ...r, today: '2026-12-09', dueCards: 0, pendingSessions: 0 })).rank).toBe(6);
  });
});

describe('저장값', () => {
  it('restWeeks가 없는 예전 저장값은 []로 읽고, 이상한 값은 버린다', () => {
    const raw = JSON.parse(JSON.stringify({ ...createInitialState('2026-12-01'), restWeeks: undefined }));
    expect(reconcile(raw, createInitialState('2026-12-01')).restWeeks).toEqual([]);
    const bad = { ...raw, restWeeks: [MON, 'nope', 3, MON] };
    expect(reconcile(bad, createInitialState('2026-12-01')).restWeeks).toEqual([MON]);
  });

  it('쉬는 주와 복귀 표시는 백업으로 그대로 오간다', () => {
    const s = { ...createInitialState('2026-12-01'), restWeeks: [monday(2)], sessions: [session('a', TUE, [], { isReturn: true })] };
    const parsed = parseBackup(JSON.stringify(createBackup(s)), createInitialState('2026-12-01'));
    expect(parsed.ok && parsed.state.restWeeks).toEqual([monday(2)]);
    expect(parsed.ok && parsed.state.sessions[0]?.isReturn).toBe(true);
  });
});
