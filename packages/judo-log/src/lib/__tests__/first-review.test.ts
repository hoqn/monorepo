import { describe, expect, it } from 'vitest';
import type { AppState, Card, ReviewLogEntry } from '../../types';
import { FIRST_STEP, firstReviewDate, organizeState, undoSkipState } from '../organize';
import { INTERVALS, applyGrade, buildQueue, nextReviewDate, type QueueOptions } from '../scheduler';
import { addDays, diffDays } from '../date';
import { reconcile } from '../migrate';
import { createInitialState } from '../storage';

/** 처음 나오는 날까지 며칠(`firstReviewDate`를 날 수로) */
function daysUntilFirstReview(...args: Parameters<typeof firstReviewDate>): number | null {
  const date = firstReviewDate(...args);
  return date === null ? null : diffDays(args[2].today, date);
}

const FRI = '2026-12-11';
const SAT = '2026-12-12';
const SUN = '2026-12-13';
const MON = '2026-12-14';
const WED = '2026-12-16';
const TUE_THU = [2, 4];

const stateOf = (techniqueIds: string[], date: string, cards: Card[] = []): AppState => ({
  ...createInitialState(date),
  cards,
  sessions: [{ id: 's1', date, techniqueIds, unknownNotes: [] }],
});
/** 정리한 뒤 저장했다 다시 연 상태. 앱을 껐다 켜도 결과가 같아야 한다 */
const organize = (techniqueIds: string[], date: string, { cards = [] as Card[], skipped = [] as string[] } = {}) => {
  let n = 0;
  const { state } = organizeState(
    stateOf(techniqueIds, date, cards),
    's1',
    techniqueIds.map((techniqueId) => ({ techniqueId, memo: skipped.includes(techniqueId) ? null : '깊게' })),
    date,
    () => `new-${(n += 1)}`,
  );
  return reconcile(JSON.parse(JSON.stringify(state)), createInitialState(date)).cards;
};
const options = (today: string, trainingWeekdays: number[], reviewLog: ReviewLogEntry[] = []): QueueOptions => ({
  today,
  trainingWeekdays,
  recentTechniqueIds: ['seoi-nage', 'uki-goshi'],
  reviewLog,
});
const queueIds = (cards: Card[], o: QueueOptions) => buildQueue(cards, o).cards.map((c) => c.id);

describe('정리로 생긴 카드의 첫 복습일', () => {
  // 스펙 6-1: 3일 뒤(step 1) → 다음 날(step 0). 그다음은 3 → 7 → 14 → 30일 그대로
  it('step 0, 그 단계의 간격(1일) 뒤 = 다음 날이다', () => {
    expect(FIRST_STEP).toBe(0);
    expect(organize(['seoi-nage'], FRI)).toMatchObject([
      { type: '내 메모', step: 0, dueDate: addDays(FRI, INTERVALS[0]!) },
      { type: '순서', step: 0, dueDate: SAT },
    ]);
  });

  it('첫 복습에서 「기억나요」면 3일 → 7일 뒤로 지금 간격 그대로 넓어진다', () => {
    const [memo] = organize(['seoi-nage'], FRI);
    const first = applyGrade(memo!, 2, SAT);
    expect(first).toMatchObject({ step: 1, dueDate: addDays(SAT, 3) });
    expect(applyGrade(first, 2, first.dueDate)).toMatchObject({ step: 2, dueDate: addDays(first.dueDate, 7) });
  });

  it('이미 있던 카드의 날짜는 그대로다', () => {
    const old: Card[] = [
      { id: 'old-memo', techniqueId: 'seoi-nage', type: '내 메모', front: '?', back: '예전', step: 1, dueDate: FRI },
      { id: 'old-step', techniqueId: 'seoi-nage', type: '순서', front: '?', step: 2, dueDate: SAT },
    ];
    const cards = organize(['seoi-nage'], FRI, { cards: old });
    expect(cards.slice(0, 2)).toEqual(old);
    expect(cards.slice(2)).toMatchObject([{ type: '내 메모', dueDate: SAT }]);
  });

  it('건너뛴 기술도 내일이다: 정리 결과가 모두 다음 날로 같다', () => {
    const cards = organize(['seoi-nage', 'uki-goshi'], FRI, { skipped: ['uki-goshi'] });
    expect(cards.filter((c) => c.techniqueId === 'uki-goshi')).toMatchObject([{ step: 0, dueDate: SAT }]);
  });
});

describe('정리 끝 화면의 「다음 복습은」', () => {
  const days = (date: string, weekdays: number[], skipped: string[] = []) =>
    daysUntilFirstReview(
      organize(['seoi-nage', 'uki-goshi'], date, { skipped }),
      ['seoi-nage', 'uki-goshi'].filter((id) => !skipped.includes(id)),
      options(date, weekdays),
    );

  it.each([
    ['수련 요일이 없으면 내일', FRI, [], 1],
    ['화·목 수련, 금요일에 정리하면 내일', FRI, TUE_THU, 1],
    ['화·목 수련, 토요일에 정리하면 내일', SAT, TUE_THU, 1],
    ['화·목 수련, 일요일에 정리하면 내일', SUN, TUE_THU, 1],
    ['화·목 수련, 월요일에 정리하면 내일(화요일 수련 날)', MON, TUE_THU, 1],
  ])('%s', (_name, date, weekdays, expected) => {
    expect(days(date, weekdays)).toBe(expected);
  });

  it('건너뛴 카드(내일)는 세지 않고, 모두 건너뛰었으면 비운다', () => {
    expect(days(FRI, [], ['uki-goshi'])).toBe(1);
    expect(days(FRI, [], ['seoi-nage', 'uki-goshi'])).toBeNull();
  });

  it('앞당김이 있어도 없어도 다음 날이다: 그날 정리한 카드는 그날 앞당기지 않는다', () => {
    const cards = organize(['seoi-nage', 'uki-goshi'], SAT);
    const o = { ...options(SAT, TUE_THU), recentTechniqueIds: ['uki-goshi'] };
    expect(daysUntilFirstReview(cards, ['seoi-nage'], o)).toBe(1);
    expect(daysUntilFirstReview(cards, ['seoi-nage', 'uki-goshi'], o)).toBe(1);
  });

  // 문구와 큐가 어긋나지 않는지를 모든 요일에서 맞춰 본다.
  it.each([0, 1, 2, 3, 4, 5, 6].flatMap((d) => [[], [2], TUE_THU, [1, 3, 5], [0, 6]].map((w) => [addDays(FRI, d), w] as const)))(
    '%s 정리, 수련 요일 %j: 큐에 처음 나오는 날과 같다',
    (date, weekdays) => {
      const cards = organize(['seoi-nage'], date);
      const first = [0, 1, 2, 3].find((n) => queueIds(cards, options(addDays(date, n), [...weekdays])).includes('new-1'));
      expect(daysUntilFirstReview(cards, ['seoi-nage'], options(date, [...weekdays]))).toBe(first);
    },
  );
});

describe('수련 전 앞당김', () => {
  it('수련 2일 전에 정리한 직후에는 없고 다음 날 규칙대로 나온다', () => {
    const cards = organize(['seoi-nage'], SUN);
    expect(queueIds(cards, options(SUN, TUE_THU))).toEqual([]);
    expect(queueIds(cards, options(MON, TUE_THU))).toEqual(['new-1', 'new-2']);
  });

  // 스펙 6-1 전에는 첫 복습이 3일 뒤라 수련 날을 건너뛰었다. 지금은 앞당김이 아니라 복습일로 수련 날 나온다
  it('수련 전날 정리한 카드는 그날은 안 나오고, 다음 날(수련 날) 복습일로 나온다', () => {
    const cards = organize(['seoi-nage'], MON);
    expect(queueIds(cards, options(MON, TUE_THU))).toEqual([]);
    expect(buildQueue(cards, options('2026-12-15', TUE_THU))).toMatchObject({ boostedCount: 0 });
    expect(queueIds(cards, options('2026-12-15', TUE_THU))).toEqual(['new-1', 'new-2']);
    expect(queueIds(cards, options(WED, TUE_THU))).toEqual(['new-1', 'new-2']);
  });

  it('새로 만들었든 당겼든, 건너뛴 직후에는 없고 다음 날 나온다', () => {
    const old: Card = { id: 'old', techniqueId: 'uki-goshi', type: '내 메모', front: '?', back: '예전', step: 3, dueDate: '2026-12-30' };
    const cards = organize(['seoi-nage', 'uki-goshi'], SUN, { cards: [old], skipped: ['seoi-nage', 'uki-goshi'] });
    expect(queueIds(cards, options(SUN, TUE_THU))).toEqual([]);
    expect(queueIds(cards, options(MON, TUE_THU)).sort()).toEqual(['new-1', 'old']);
  });

  it('건너뛰기를 되돌리면 표시도 되돌아가 원래 규칙대로 나온다', () => {
    const old: Card = { id: 'old', techniqueId: 'seoi-nage', type: '내 메모', front: '?', back: '예전', step: 3, dueDate: '2026-12-30' };
    const before = stateOf(['seoi-nage'], SUN, [old]);
    const after = organizeState(before, 's1', [{ techniqueId: 'seoi-nage', memo: null }], SUN, () => 'x').state;
    expect(queueIds(after.cards, options(SUN, TUE_THU))).toEqual([]);
    const draft = { sessionId: 's1', techniqueId: 'seoi-nage', memo: '', done: [] };
    expect(queueIds(undoSkipState(after, draft, before).cards, options(SUN, TUE_THU))).toEqual(['old']);
  });

  it('오늘 복습을 끝낸 카드는 오늘 다시 안 나오고, 다음 날은 원래 규칙대로다', () => {
    const cards: Card[] = [
      { id: 'a', techniqueId: 'seoi-nage', type: '내 메모', front: '?', back: 'a', step: 2, dueDate: '2026-12-20' },
      { id: 'b', techniqueId: 'uki-goshi', type: '내 메모', front: '?', back: 'b', step: 1, dueDate: SUN },
    ];
    expect(queueIds(cards, options(SUN, TUE_THU))).toEqual(['a', 'b']);
    const log = cards.map((c): ReviewLogEntry => ({ cardId: c.id, date: SUN, grade: 2 }));
    const graded = cards.map((c) => applyGrade(c, 2, SUN));
    expect(queueIds(graded, options(SUN, TUE_THU, log))).toEqual([]);
    expect(queueIds(graded, options(SUN, TUE_THU, log.slice(0, 1)))).toEqual(['b']);
    expect(queueIds(graded, options(MON, TUE_THU, log)).sort()).toEqual(['a', 'b']);
  });

  it('복습일이 된 카드는 오늘 정리했거나 복습했어도 그대로 나온다', () => {
    const due: Card = { id: 'due', techniqueId: 'seoi-nage', type: '내 메모', front: '?', step: 1, dueDate: SUN, organizedAt: SUN };
    const o = options(SUN, TUE_THU, [{ cardId: 'due', date: SUN, grade: 1 }]);
    expect(queueIds([due], o)).toEqual(['due']);
    expect(nextReviewDate(due, o)).toBe(SUN);
  });

  it('복습 기록에 깨진 줄이 있어도 멈추지 않는다', () => {
    const broken = [null, 3] as unknown as ReviewLogEntry[];
    expect(queueIds(organize(['seoi-nage'], SUN), options(MON, TUE_THU, broken))).toHaveLength(2);
  });
});

describe('다음에 나오는 날 말(복습 흐름 2)', () => {
  it('하루 뒤는 「내일」, 그 뒤는 「12월 23일(수)」', async () => {
    const { formatNextDay } = await import('../date');
    expect(formatNextDay('2026-12-16', '2026-12-17')).toBe('내일');
    expect(formatNextDay('2026-12-16', '2026-12-23')).toBe('12월 23일(수)');
    expect(formatNextDay('2026-12-30', '2027-01-02')).toBe('1월 2일(토)');
  });
});
