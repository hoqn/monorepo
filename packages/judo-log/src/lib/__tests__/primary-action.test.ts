import { describe, expect, it } from 'vitest';
import { checkinLabel, lastTrainingDayBefore, planDock, type PrimaryActionInput } from '../primary-action';
import { weekdayOf } from '../date';

// 2026-12-08 화 · 12-09 수 · 12-10 목 · 12-11 금 · 12-12 토
const TUE = '2026-12-08';
const WED = '2026-12-09';
const THU = '2026-12-10';
const FRI = '2026-12-11';
const SAT = '2026-12-12';

function input(overrides: Partial<PrimaryActionInput> = {}): PrimaryActionInput {
  return {
    today: WED,
    trainingWeekdays: [2, 4],
    isRestWeek: false,
    sessionDates: [TUE],
    checkedDates: [],
    pendingSessions: 0,
    pendingTechniques: 0,
    dueCards: 0,
    resume: null,
    hasActivePlan: true,
    isPlanOffThisWeek: false,
    isReturnMode: false,
    ...overrides,
  };
}

describe('날짜 전제', () => {
  it('테스트 날짜의 요일이 맞다', () => {
    expect([TUE, WED, THU, FRI, SAT].map(weekdayOf)).toEqual([2, 3, 4, 5, 6]);
  });
});

describe('Dock 주 버튼 규칙', () => {
  it('순위 0: 하다 만 복습이 있으면 이어서 하기가 가장 먼저다(수련일이어도)', () => {
    const plan = planDock(
      input({
        today: THU,
        sessionDates: [TUE],
        resume: { flow: 'review', done: 3, total: 12 },
        dueCards: 9,
        pendingSessions: 1,
        pendingTechniques: 2,
      }),
    );
    expect(plan.rank).toBe(0);
    expect(plan.primary).toMatchObject({ kind: 'resume', label: '이어서 하기 · 복습 4/12' });
    // 가려진 정리는 다음 할 일로, 복습은 이어서 하기와 같은 일이라 빠진다
    expect(plan.others.map((o) => o.kind)).toEqual(['organize']);
  });

  it('순위 0은 한 장도 안 봤거나 다 본 진행 상태에는 켜지지 않는다', () => {
    expect(planDock(input({ resume: { flow: 'review', done: 0, total: 5 }, dueCards: 5 })).rank).toBe(5);
    expect(planDock(input({ resume: { flow: 'review', done: 5, total: 5 } })).rank).toBe(6);
  });

  it('순위 1: 오늘이 수련일이고 오늘 기록이 없으면 도장 다녀왔어요', () => {
    const plan = planDock(input({ today: THU, pendingSessions: 1, pendingTechniques: 2, dueCards: 12 }));
    expect(plan.rank).toBe(1);
    expect(plan.primary).toEqual({ kind: 'log', date: THU, label: '도장 다녀왔어요' });
    expect(plan.variant).toBe('primary');
    expect(plan.others.map((o) => o.label)).toEqual(['정리하기 · 약 5분', '복습 12장 · 약 4분']);
  });

  it('순위 1은 오늘 이미 기록했거나 휴식 주면 꺼진다', () => {
    expect(planDock(input({ today: THU, sessionDates: [TUE, THU] })).rank).toBe(6);
    expect(planDock(input({ today: THU, isRestWeek: true, sessionDates: [TUE] })).rank).toBe(6);
  });

  it('순위 2: 어제가 수련일인데 기록이 없으면 어제 다녀왔어요?', () => {
    const plan = planDock(input({ today: FRI, sessionDates: [TUE] }));
    expect(plan.rank).toBe(2);
    expect(plan.primary).toEqual({ kind: 'checkin', date: THU, label: '어제 다녀왔어요?' });
  });

  it('순위 2: 그제 이상이면 요일로 묻는다', () => {
    const plan = planDock(input({ today: SAT, sessionDates: [TUE] }));
    expect(plan.primary).toEqual({ kind: 'checkin', date: THU, label: '목요일에 다녀왔어요?' });
  });

  it('순위 2는 한 번만 묻는다', () => {
    expect(planDock(input({ today: FRI, sessionDates: [TUE], checkedDates: [THU] })).rank).toBe(6);
  });

  it('순위 2는 그 수련일 뒤에 기록이 하나라도 있으면 묻지 않는다', () => {
    expect(planDock(input({ today: SAT, sessionDates: [FRI] })).rank).toBe(6);
  });

  it('순위 3: 정리 안 된 기록', () => {
    const plan = planDock(input({ pendingSessions: 1, pendingTechniques: 1, dueCards: 3 }));
    expect(plan.rank).toBe(3);
    expect(plan.primary.label).toBe('정리하기 · 약 3분');
    expect(plan.others).toEqual([]);
  });

  it('순위 5: 복습할 카드', () => {
    const plan = planDock(input({ dueCards: 12 }));
    expect(plan.rank).toBe(5);
    expect(plan.primary).toMatchObject({ kind: 'review', label: '복습 12장 · 약 4분', count: 12 });
  });

  it('순위 6: 할 일이 없으면 secondary 도장 다녀왔어요 + 완료 상태', () => {
    const plan = planDock(input());
    expect(plan).toMatchObject({ rank: 6, variant: 'secondary', isAllDone: true });
    expect(plan.primary).toEqual({ kind: 'log', date: WED, label: '도장 다녀왔어요' });
  });

  it('순위 6: 오늘 기록이 이미 있으면 「오늘 기록 고치기」(같은 날 기록이 둘 생기지 않게)', () => {
    const plan = planDock(input({ sessionDates: [WED], todaySessionId: 's-today' }));
    expect(plan).toMatchObject({ rank: 6, variant: 'secondary', isAllDone: true });
    expect(plan.primary).toEqual({ kind: 'edit', sessionId: 's-today', label: '오늘 기록 고치기' });
  });

  it('수련 요일이 없으면(매번 달라요) 순위 1·2가 꺼진다', () => {
    expect(planDock(input({ today: THU, trainingWeekdays: [], sessionDates: [] })).rank).toBe(6);
    expect(planDock(input({ today: THU, trainingWeekdays: [], sessionDates: [], dueCards: 2 })).rank).toBe(5);
  });
});

describe('대련 계획 순위(6라운드, 설계 4-2)', () => {
  const noPlan = { hasActivePlan: false };

  it('계획 없음 + 복습만 → 순위 4 대련 계획 세우기', () => {
    const plan = planDock(input({ ...noPlan, dueCards: 12 }));
    expect(plan.rank).toBe(4);
    expect(plan.primary).toEqual({ kind: 'plan', label: '대련 계획 세우기 · 약 1분', minutes: 1 });
    expect(plan.variant).toBe('primary');
    expect(plan.isAllDone).toBe(false);
  });

  it('계획 없음 + 정리 있음 → 정리(순위 3)가 먼저', () => {
    expect(planDock(input({ ...noPlan, pendingSessions: 1, pendingTechniques: 2 })).rank).toBe(3);
  });

  it('순위 1일 때 계획 없음 → 다음 할 일에 계획을 넣지 않는다(계획 카드에 이미 있다)', () => {
    const plan = planDock(input({ ...noPlan, today: THU, dueCards: 3 }));
    expect(plan.rank).toBe(1);
    expect(plan.others.map((o) => o.kind)).toEqual(['review']);
  });

  it('「이번 주는 계획 없이」를 고른 주 → 복습(순위 5), 할 일 없으면 완료', () => {
    expect(planDock(input({ ...noPlan, isPlanOffThisWeek: true, dueCards: 4 })).rank).toBe(5);
    expect(planDock(input({ ...noPlan, isPlanOffThisWeek: true }))).toMatchObject({ rank: 6, isAllDone: true });
  });

  it('휴식 주·복귀 모드에는 계획을 권하지 않는다', () => {
    expect(planDock(input({ ...noPlan, isRestWeek: true })).rank).toBe(6);
    expect(planDock(input({ ...noPlan, isReturnMode: true, dueCards: 1 })).rank).toBe(5);
  });

  it('활성 계획(관찰 포함)이 있으면 순위 4는 안 뜬다', () => {
    expect(planDock(input({ dueCards: 2 })).rank).toBe(5);
  });
});

describe('보조 함수', () => {
  it('lastTrainingDayBefore는 오늘을 빼고 찾는다', () => {
    expect(lastTrainingDayBefore(THU, [4])).toBe('2026-12-03');
    expect(lastTrainingDayBefore(FRI, [2, 4])).toBe(THU);
    expect(lastTrainingDayBefore(FRI, [])).toBeNull();
  });

  it('checkinLabel', () => {
    expect(checkinLabel(THU, FRI)).toBe('어제 다녀왔어요?');
    expect(checkinLabel(TUE, FRI)).toBe('화요일에 다녀왔어요?');
  });
});
