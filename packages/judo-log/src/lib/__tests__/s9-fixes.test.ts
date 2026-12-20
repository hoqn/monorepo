import { describe, expect, it } from 'vitest';
import type { AppState, Card, InstructorQuestion, Session } from '../../types';
import { createInitialState } from '../storage';
import { answerWithText } from '../questions';
import { answerSavedToast, reviewNow } from '../review-state';
import { addDays, formatNextDay } from '../date';
import { planDock, type PrimaryActionInput } from '../primary-action';
import { savedReachLine } from '../plan';
import { previewEndTitle } from '../organize';
import { queueOptionsOf } from '../review-state';

// 9차 써 보기(2026-12-21 월요일 0시, 수련 요일 월·목) 반영
const MON = '2026-12-21';
const SUN = '2026-12-20';
const SUMI = 'sumi-gaeshi';

const session = (id: string, date: string, techniqueIds: string[]): Session => ({ id, date, techniqueIds, unknownNotes: [] });
const question: InstructorQuestion = {
  id: 'q1',
  techniqueId: SUMI,
  text: '안오금띄기에서 뒤로 누울 때 머리를 안 찧으려면 어떻게 해요?',
  origin: 'mine',
  addedAt: '2026-12-19',
};
const base = (sessions: Session[], extraCards: Card[] = []): AppState => {
  const s = createInitialState('2026-12-01');
  return {
    ...s,
    sessions,
    questions: [question],
    cards: [...s.cards, ...extraCards],
    settings: { ...s.settings, trainingWeekdays: [1, 4] },
  };
};

/** 그 카드가 복습 큐에 처음 드는 날. 날마다 그날 큐를 다 본다(본 카드는 멀리 미룬다) */
function firstQueueDay(state: AppState, cardId: string, from: string): string | null {
  let s = state;
  for (let i = 0; i < 30; i += 1) {
    const day = addDays(from, i);
    const queued = reviewNow(s, day).queue.cards;
    if (queued.some((c) => c.id === cardId)) return day;
    const seen = new Set(queued.map((c) => c.id));
    s = { ...s, cards: s.cards.map((c) => (seen.has(c.id) ? { ...c, dueDate: addDays(day, 60) } : c)) };
  }
  return null;
}
/** 알림 문구가 말하는 날 */
function toastDay(toast: string, today: string): string | null {
  if (toast.endsWith('. 복습에 나와요')) return today;
  for (let i = 1; i < 30; i += 1) {
    const day = addDays(today, i);
    if (toast.endsWith(`. ${formatNextDay(today, day)} 복습에 나와요`)) return day;
  }
  return null;
}

describe('9. 답 저장 알림 「내일 복습에 나와요」가 실제 복습 일정과 맞는다', () => {
  const cases: Array<[string, string, Session[], Card[]]> = [
    ['S씨: 월요일 0시, 기록 전에 답(수련일 당일)', MON, [session('old', '2026-12-12', ['o-uchi-gari'])], []],
    ['일요일 밤, 다음 날 수련이고 그 기술을 최근에 배움(앞당김)', SUN, [session('thu', '2026-12-17', [SUMI])], []],
    ['일요일 밤, 최근에 안 배운 기술', SUN, [session('thu', '2026-12-17', ['seoi-nage'])], []],
    [
      '내일 복습이 상한을 넘게 밀려 있음',
      MON,
      [session('old', '2026-12-12', ['o-uchi-gari'])],
      Array.from({ length: 40 }, (_, i): Card => ({
        id: `due-${i}`,
        techniqueId: 'o-uchi-gari',
        type: '내 메모',
        front: `카드 ${i}`,
        back: '뒤',
        step: 2,
        dueDate: '2026-12-15',
      })),
    ],
  ];
  it.each(cases)('%s', (_name, today, sessions, extra) => {
    const after = answerWithText(base(sessions, extra), 'q1', '엉덩이부터 닿게 하라고 하심', today, () => 'answer-card');
    const toast = answerSavedToast(after, 'answer-card', today);
    const actual = firstQueueDay(after, 'answer-card', today);
    // 날짜를 말하면 그날 실제로 나온다. 상한에 걸려 날짜를 모르면 「밀린 복습 다음에」(그날보다 늦게 나온다)
    if (toast === '답을 적었어요. 밀린 복습 다음에 나와요') {
      expect(actual).not.toBeNull();
      expect(actual! > addDays(today, 1)).toBe(true);
    } else {
      expect(toastDay(toast, today)).toBe(actual);
    }
  });
  it('밀린 카드가 상한을 넘으면 날짜 대신 「밀린 복습 다음에 나와요」', () => {
    const [, today, sessions, extra] = cases[3]!;
    const after = answerWithText(base(sessions, extra), 'q1', '엉덩이부터 닿게 하기', today, () => 'answer-card');
    expect(answerSavedToast(after, 'answer-card', today)).toBe('답을 적었어요. 밀린 복습 다음에 나와요');
  });
  it('S씨: 월요일 답 → 「내일 복습에 나와요」, 그날 기록·정리를 해도 화요일 큐에 든다', () => {
    const after = answerWithText(base([session('old', '2026-12-12', ['o-uchi-gari'])]), 'q1', '엉덩이부터 닿게 하기', MON, () => 'answer-card');
    expect(answerSavedToast(after, 'answer-card', MON)).toBe('답을 적었어요. 내일 복습에 나와요');
    const memo: Card = { id: 'memo', techniqueId: SUMI, type: '내 메모', front: '안오금띄기', back: '엉덩이부터', step: 0, dueDate: '2026-12-22', organizedAt: MON };
    const logged = { ...after, sessions: [...after.sessions, session('mon', MON, [SUMI, 'seoi-nage'])], cards: [...after.cards, memo] };
    expect(firstQueueDay(logged, 'answer-card', MON)).toBe('2026-12-22');
  });
});

describe('2. 오늘 정리를 끝냈으면 밀린 지난 기록을 큰 버튼으로 권하지 않는다', () => {
  const dock = (over: Partial<PrimaryActionInput> = {}): PrimaryActionInput => ({
    today: MON,
    trainingWeekdays: [1, 4],
    isRestWeek: false,
    sessionDates: ['2026-12-12', MON],
    todaySessionId: 'mon',
    checkedDates: [],
    pendingSessions: 1,
    pendingToday: 0,
    pendingTechniques: 1,
    dueCards: 0,
    resume: null,
    hasActivePlan: true,
    isPlanOffThisWeek: false,
    isReturnMode: false,
    ...over,
  });
  it('오늘 것을 다 정리했고 밀린 기록만 남음 → 정리는 큰 버튼이 아니고 작은 줄(laterOrganize)', () => {
    const plan = planDock(dock());
    expect(plan.primary.kind).toBe('edit');
    expect(plan.laterOrganize).toEqual({ count: 1 });
  });
  it('복습할 카드가 있으면 그게 큰 버튼, 밀린 기록은 작은 줄', () => {
    const plan = planDock(dock({ dueCards: 3 }));
    expect(plan.primary.kind).toBe('review');
    expect(plan.laterOrganize).toEqual({ count: 1 });
  });
  it('오늘 기록이 아직 정리 전이면 전처럼 정리가 큰 버튼', () => {
    const plan = planDock(dock({ pendingSessions: 2, pendingToday: 1 }));
    expect(plan.primary.kind).toBe('organize');
    expect(plan.laterOrganize).toBeUndefined();
  });
  it('오늘 기록이 없는 날은 밀린 기록 정리가 전처럼 큰 버튼', () => {
    const plan = planDock(dock({ sessionDates: ['2026-12-12', MON], todaySessionId: null, today: '2026-12-23' }));
    expect(plan.primary.kind).toBe('organize');
    expect(plan.laterOrganize).toBeUndefined();
  });
});

describe('5. 저장 문구는 고른 결과에 맞게', () => {
  const plan = {
    id: 'p',
    kind: 'moment',
    moment: 'grip',
    shape: 'full',
    grip: { text: '소매 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-sleeve' } },
    sentence: '소매 먼저 잡기',
    isEdited: false,
    createdAt: '2026-12-10T09:00:00.000Z',
    origin: 'builder',
    status: 'active',
    windowStart: '2026-12-10',
    questionIds: [],
  } as const;
  it('「먼저 잡으려고 해 봤어요」를 골랐을 때만 「목표대로 해 봤어요」', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(savedReachLine(plan as any, { reach: 'tried', blankMoments: [] })).toBe('목표대로 해 봤어요');
  });
  it('「잡았는데 금방 끊겼어요」면 그 말 그대로', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(savedReachLine(plan as any, { reach: 'tried-blocked', blankMoments: [] })).toBe('잡았는데 금방 끊겼어요');
  });
  it('막힌 칩은 덧붙이지 않는다', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(savedReachLine(plan as any, { reach: 'missed', blankMoments: [] })).toBeNull();
  });
});

describe('3. 오늘 만든 카드 보기 끝 제목은 그 카드가 처음 나오는 날', () => {
  const memo: Card = { id: 'memo', techniqueId: SUMI, type: '내 메모', front: '안오금띄기', back: '엉덩이부터', step: 0, dueDate: '2026-12-22', organizedAt: MON };
  it('월요일에 정리한 카드 → 「내일 복습에 나와요」', () => {
    const s = base([session('mon', MON, [SUMI])], [memo]);
    expect(previewEndTitle([memo], queueOptionsOf(s, MON))).toBe('내일 복습에 나와요');
  });
  it('카드가 없으면 「다 봤어요」', () => {
    const s = base([]);
    expect(previewEndTitle([], queueOptionsOf(s, MON))).toBe('다 봤어요');
  });
});
