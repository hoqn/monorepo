import { describe, expect, it } from 'vitest';
import type { AppState, InstructorQuestion, OrganizeDraft, PlanCheck, Session } from '../../types';
import {
  draftFor,
  organizeLead,
  organizeOrder,
  organizeState,
  organizeSubject,
  organizeTargetOf,
  resumeOrganize,
  writeDraftState,
} from '../organize';
import { deleteRecord, lossOf } from '../records';
import { reflectPlanOf } from '../plan-loop';
import { createObservePlan, savedReachLine, savedToast } from '../plan';
import { dockLabelWidthFor, labelWidth, organizeDockLabel, planDock, type PrimaryActionInput } from '../primary-action';
import { answerWithText } from '../questions';
import { answerSavedToast } from '../review-state';
import { reconcile } from '../migrate';
import { createInitialState } from '../storage';
import { dojoDayOf } from '../dojo-day';
import { withCoachAnswer } from '../../screens/Organize';

// 8차 써 보기(2026-12-20 일요일 밤, 수련 요일 월·목) 반영
const TODAY = '2026-12-20';
const OLD = '2026-12-12';
const KATA = 'kata-guruma';
const OUCHI = 'o-uchi-gari';

const session = (id: string, date: string, techniqueIds: string[], over: Partial<Session> = {}): Session => ({
  id,
  date,
  techniqueIds,
  unknownNotes: [],
  ...over,
});

describe('1. 정리 순서: 오늘 기록 먼저, 그다음 밀린 지난 기록', () => {
  const old = session('old', OLD, [OUCHI]);
  const older = session('older', '2026-12-10', ['seoi-nage']);
  const today = session('today', TODAY, [KATA]);

  it('오늘 기록이 맨 앞이고 지난 기록은 원래 순서 그대로', () => {
    expect(organizeOrder([older, old, today], TODAY).map((s) => s.id)).toEqual(['today', 'older', 'old']);
  });

  it('「지금 정리하기」로 고른 기록(지난 날짜로 남긴 것)이 오늘 기록보다도 앞', () => {
    expect(organizeOrder([older, old, today], TODAY, 'old').map((s) => s.id)).toEqual(['old', 'today', 'older']);
  });

  it('오늘 기록이 없으면 전과 같다', () => {
    expect(organizeOrder([older, old], TODAY).map((s) => s.id)).toEqual(['older', 'old']);
  });

  it('홈 정리 버튼에 붙는 말: 「오늘 · 어깨로메치기」, 「12/12 · 안다리후리기」, 어제는 「어제」', () => {
    expect(organizeLead(today, TODAY)).toBe('오늘 · 어깨로메치기');
    expect(organizeLead(old, TODAY)).toBe('12/12 · 안다리후리기');
    expect(organizeLead(session('y', '2026-12-19', [KATA]), TODAY)).toBe('어제 · 어깨로메치기');
  });

  it('기술이 많으면 「외 N개」, 이름 없는 것만이면 「이름 없이 적은 것 N개」', () => {
    expect(organizeSubject(session('a', TODAY, [KATA, OUCHI]))).toBe('어깨로메치기·안다리후리기');
    expect(organizeSubject(session('a', TODAY, [KATA, OUCHI, 'seoi-nage']))).toBe('어깨로메치기 외 2개');
    expect(organizeSubject(session('a', TODAY, [], { unknownNotes: ['발을 걸었음'] }))).toBe('이름 없이 적은 것 1개');
  });

  it('Dock 주 버튼: 「정리하기 · 오늘 · 어깨로메치기」', () => {
    const plan = planDock(dock({ pendingSessions: 2, pendingTechniques: 2, organizeTarget: organizeTargetOf(today, TODAY) }));
    expect(plan.primary.label).toBe('정리하기 · 오늘 · 어깨로메치기');
    expect(planDock(dock({ pendingSessions: 1, pendingTechniques: 2 })).primary.label).toBe('정리하기 · 약 5분');
  });

  it('Dock 버튼은 기술 이름이 여럿이어도 첫 기술 하나, 이름이 없으면 「이름 맞추기」', () => {
    expect(organizeTargetOf(session('a', OLD, [OUCHI, KATA]), TODAY)).toEqual({ day: '12/12', name: '안다리후리기' });
    expect(organizeTargetOf(session('a', TODAY, [], { unknownNotes: ['x'] }), TODAY)).toEqual({ day: '오늘', name: '이름 맞추기' });
  });

  it('Dock 버튼에 안 들어가면 「정리 · …」, 그래도 안 되면 「정리하기 · 날」(말줄임 없이 한 줄)', () => {
    const long = { day: '12/12', name: '오금대떨어뜨리기' };
    expect(organizeDockLabel(long, dockLabelWidthFor(375))).toBe('정리하기 · 12/12 · 오금대떨어뜨리기');
    expect(organizeDockLabel(long, dockLabelWidthFor(320))).toBe('정리하기 · 12/12');
    expect(organizeDockLabel({ day: '오늘', name: '어깨로메치기' }, dockLabelWidthFor(320))).toBe('정리 · 오늘 · 어깨로메치기');
    for (const width of [320, 375, 414]) {
      for (const name of ['업어치기', '어깨로메치기', '옆으로떨어뜨리기']) {
        expect(labelWidth(organizeDockLabel({ day: '12/12', name }, dockLabelWidthFor(width)))).toBeLessThanOrEqual(
          Math.max(dockLabelWidthFor(width), labelWidth('정리하기 · 12/12')),
        );
      }
    }
  });
});

describe('2. 같은 날이나 그 뒤 기록에서 이미 답한 대련 목표는 정리에서 다시 묻지 않는다', () => {
  const plan = createObservePlan('p1', '2026-12-01T00:00:00.000Z');
  const check = (sessionId: string, date: string): PlanCheck => ({
    id: `c-${sessionId}`,
    planId: plan.id,
    sessionId,
    date,
    reach: null,
    blankMoments: [],
    editedIn: 'quick-log',
  });
  const old = session('old', OLD, [OUCHI]);

  it('지난 기록만 있으면 묻는다', () => {
    expect(reflectPlanOf(old, [plan], [])).toBe(plan);
  });

  it('오늘 기록에서 「어디까지 갔어요?」에 답했으면 지난 기록 정리에서 묻지 않는다', () => {
    expect(reflectPlanOf(old, [plan], [check('today', TODAY)])).toBeUndefined();
  });

  it('같은 날 다른 기록에서 답했어도 묻지 않는다', () => {
    expect(reflectPlanOf(old, [plan], [check('other', OLD)])).toBeUndefined();
  });

  it('그보다 앞선 기록의 답은 상관없다', () => {
    expect(reflectPlanOf(old, [plan], [check('before', '2026-12-08')])).toBe(plan);
  });
});

describe('3. 정리에서 사범님 답 옮겨 쓰기', () => {
  it('비었으면 그대로, 적은 게 있으면 다음 줄에', () => {
    expect(withCoachAnswer('', '무릎을 굽혀 낮게')).toBe('무릎을 굽혀 낮게');
    expect(withCoachAnswer('어깨에 걸쳤어요  ', '무릎을 굽혀 낮게')).toBe('어깨에 걸쳤어요\n무릎을 굽혀 낮게');
  });
});

describe('4. 도장 가는 날 카드: 오늘 기록이 있으면 전날 카드도 없다', () => {
  it('일요일에 다녀온 기록을 남기면 「내일 도장 가는 날」이 사라진다', () => {
    const base = { today: TODAY, hour: 23, trainingWeekdays: [1, 4], restWeeks: [] };
    expect(dojoDayOf({ ...base, sessionDates: [OLD] })).toBe('tomorrow');
    expect(dojoDayOf({ ...base, sessionDates: [OLD, TODAY] })).toBeNull();
  });
});

describe('5. 답 저장 알림은 실제로 복습에 나오는 날', () => {
  const question: InstructorQuestion = {
    id: 'q1',
    techniqueId: KATA,
    text: '어깨로메치기에서 몸을 얼마나 낮춰요?',
    origin: 'mine',
    addedAt: TODAY,
  };
  const state = (trainingWeekdays: number[]): AppState => {
    const s = createInitialState('2026-12-01');
    return {
      ...s,
      sessions: [session('today', TODAY, [KATA])],
      questions: [question],
      settings: { ...s.settings, trainingWeekdays },
    };
  };
  const toast = (trainingWeekdays: number[]) =>
    answerSavedToast(answerWithText(state(trainingWeekdays), 'q1', '무릎을 굽혀 낮게', TODAY, () => 'card-x'), 'card-x', TODAY);

  it('내일이 수련일이라 오늘 복습에 앞당겨지면 「복습에 나와요」', () => {
    expect(toast([1, 4])).toBe('답을 적었어요. 복습에 나와요');
  });

  it('앞당김이 없으면 「내일 복습에 나와요」', () => {
    expect(toast([])).toBe('답을 적었어요. 내일 복습에 나와요');
  });

  it('카드를 못 찾으면 「답을 적었어요」만', () => {
    expect(answerSavedToast(state([]), 'none', TODAY)).toBe('답을 적었어요');
  });
});

describe('7. 수련 요일을 정한 날보다 앞선 수련일은 「다녀왔어요?」로 묻지 않는다', () => {
  // 일요일(12-20)에 월·목으로 정했다. 지난 목요일(12-17)은 묻지 않는다
  it('정한 날이 없으면(그 전 저장값) 전처럼 묻는다', () => {
    const plan = planDock(dock({ trainingWeekdays: [1, 4], sessionDates: [OLD] }));
    expect(plan.primary).toMatchObject({ kind: 'checkin', date: '2026-12-17', label: '목요일에 다녀왔어요?' });
  });

  it('그날 정했으면 묻지 않는다', () => {
    const plan = planDock(dock({ trainingWeekdays: [1, 4], sessionDates: [OLD], weekdaysSetOn: TODAY }));
    expect(plan.primary.kind).not.toBe('checkin');
  });

  it('정한 날 뒤 수련일은 묻는다(화요일에 「어제 다녀왔어요?」)', () => {
    const plan = planDock(
      dock({ today: '2026-12-22', trainingWeekdays: [1, 4], sessionDates: [OLD], weekdaysSetOn: TODAY }),
    );
    expect(plan.primary).toMatchObject({ kind: 'checkin', date: '2026-12-21', label: '어제 다녀왔어요?' });
  });

  it('정한 날은 저장·백업을 거쳐도 남고, 깨진 값은 버린다', () => {
    const fallback = createInitialState('2026-12-01');
    const kept = reconcile({ settings: { trainingWeekdays: [1, 4], weekdaysSetOn: TODAY } }, fallback);
    expect(kept.settings.weekdaysSetOn).toBe(TODAY);
    const broken = reconcile({ settings: { trainingWeekdays: [1, 4], weekdaysSetOn: 'yesterday' } }, fallback);
    expect('weekdaysSetOn' in broken.settings).toBe(false);
  });
});

describe('저장 화면 한 줄', () => {
  it('목표대로 해 본 날만 「목표대로 해 봤어요」, 저장 알림 문구는 그대로', () => {
    const plan = { ...createObservePlan('p', '2026-12-01T00:00:00.000Z') };
    expect(savedReachLine(plan, null)).toBeNull();
    expect(savedToast(plan, null, true)).toBe('저장했어요. 정리는 출퇴근길에 몇 분이면 돼요');
  });
});

function dock(overrides: Partial<PrimaryActionInput> = {}): PrimaryActionInput {
  return {
    today: TODAY,
    trainingWeekdays: [],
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
  };
}

describe('지난 기록 초안이 오늘 기록 정리로 덮이지 않는다(8차 후속)', () => {
  const old = session('old', OLD, [OUCHI]);
  const today = session('today', TODAY, [KATA]);
  const oldDraft: OrganizeDraft = { sessionId: 'old', techniqueId: OUCHI, memo: '오른발을 깊게 디뎠어요', done: [] };
  const todayDraft: OrganizeDraft = { sessionId: 'today', techniqueId: KATA, memo: '어깨에 걸쳤어요', done: [] };
  const base = (): AppState => ({ ...createInitialState('2026-12-01'), sessions: [old, today], organizeDraft: oldDraft });

  it('오늘 기록에 글을 쓰면 지난 기록 초안은 밀려나 남고, 다시 열면 그 글부터', () => {
    const s = writeDraftState(base(), todayDraft);
    expect(s.organizeDraft).toEqual(todayDraft);
    expect(s.parkedDrafts).toEqual([oldDraft]);
    expect(draftFor(s, 'old')).toEqual(oldDraft);
    expect(resumeOrganize(old, draftFor(s, 'old')).memo).toBe('오른발을 깊게 디뎠어요');
    // 지난 기록을 다시 쓰면 오늘 초안이 밀려나고 지난 초안은 목록에서 빠진다
    const back = writeDraftState(s, { ...oldDraft, memo: '오른발을 깊게 디뎠어요. 깃을 당겼어요' });
    expect(back.organizeDraft?.sessionId).toBe('old');
    expect(back.parkedDrafts).toEqual([todayDraft]);
  });

  it('글이 없는 초안은 밀어 두지 않는다', () => {
    const s = writeDraftState({ ...base(), organizeDraft: { ...oldDraft, memo: '  ' } }, todayDraft);
    expect(s.parkedDrafts).toBeUndefined();
  });

  it('오늘 기록 정리를 끝내도 밀려난 초안은 남고, 그 기록을 끝내면 사라진다', () => {
    const s = writeDraftState(base(), todayDraft);
    let n = 0;
    const done = organizeState(s, 'today', [{ techniqueId: KATA, memo: '어깨에 걸쳤어요' }], TODAY, () => `c${(n += 1)}`).state;
    expect(draftFor(done, 'old')).toEqual(oldDraft);
    const both = organizeState(done, 'old', [{ techniqueId: OUCHI, memo: '오른발을 깊게 디뎠어요' }], TODAY, () => `d${(n += 1)}`).state;
    expect(both.parkedDrafts).toBeUndefined();
    expect(both.organizeDraft).toBeNull();
  });

  it('저장·백업을 거쳐도 남고, 기록을 지우면 같이 지운다', () => {
    const s = writeDraftState(base(), todayDraft);
    const reloaded = reconcile(JSON.parse(JSON.stringify(s)), createInitialState('2026-12-01'));
    expect(reloaded.parkedDrafts).toEqual([oldDraft]);
    expect(deleteRecord(s, 'old').parkedDrafts).toBeUndefined();
    expect(lossOf(s, old, []).memos).toBe(1);
  });
});
