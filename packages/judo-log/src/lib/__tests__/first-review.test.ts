import { describe, expect, it } from 'vitest';
import type { AppState, Card } from '../../types';
import { FIRST_REVIEW_DAYS, organizeState } from '../organize';
import { INTERVALS, buildQueue } from '../scheduler';
import { addDays } from '../date';
import { createInitialState } from '../storage';

const TODAY = '2026-12-11'; // 금요일
const THREE_DAYS_LATER = '2026-12-14';

const organize = (techniqueIds: string[], cards: Card[] = [], skipped: string[] = []) => {
  let n = 0;
  const state: AppState = {
    ...createInitialState(TODAY),
    cards,
    sessions: [{ id: 's1', date: TODAY, techniqueIds, unknownNotes: [] }],
  };
  return organizeState(
    state,
    's1',
    techniqueIds.map((techniqueId) => ({ techniqueId, memo: skipped.includes(techniqueId) ? null : '깊게' })),
    TODAY,
    () => `new-${(n += 1)}`,
  ).state.cards;
};
/** 수련 요일을 안 정한 사용자의 그날 큐(수련 전 앞당김 없음) */
const dueOn = (cards: Card[], today: string) =>
  buildQueue(cards, { today, trainingWeekdays: [], recentTechniqueIds: ['seoi-nage', 'uki-goshi'] }).cards.map((c) => c.id);

describe('정리로 생긴 카드의 첫 복습일', () => {
  it('step 1 그대로, 그 단계의 간격(3일) 뒤다', () => {
    expect(FIRST_REVIEW_DAYS).toBe(INTERVALS[1]);
    expect(organize(['seoi-nage'])).toMatchObject([
      { type: '내 메모', step: 1, dueDate: THREE_DAYS_LATER },
      { type: '순서', step: 1, dueDate: THREE_DAYS_LATER },
    ]);
  });

  it('정리한 날과 그 사이에는 복습에 안 나오고 3일 뒤에 나온다', () => {
    const cards = organize(['seoi-nage']);
    expect(dueOn(cards, TODAY)).toEqual([]);
    expect(dueOn(cards, addDays(TODAY, 2))).toEqual([]);
    expect(dueOn(cards, THREE_DAYS_LATER)).toEqual(['new-1', 'new-2']);
  });

  it('이미 있던 카드의 날짜는 그대로다', () => {
    const old: Card[] = [
      { id: 'old-memo', techniqueId: 'seoi-nage', type: '내 메모', front: '?', back: '예전', step: 1, dueDate: TODAY },
      { id: 'old-step', techniqueId: 'seoi-nage', type: '순서', front: '?', step: 2, dueDate: '2026-12-12' },
    ];
    const cards = organize(['seoi-nage'], old);
    expect(cards.slice(0, 2)).toEqual(old);
    expect(cards.slice(2)).toMatchObject([{ type: '내 메모', dueDate: THREE_DAYS_LATER }]);
  });

  it('건너뛴 기술은 3일이 아니라 내일이다', () => {
    const cards = organize(['seoi-nage', 'uki-goshi'], [], ['uki-goshi']);
    expect(cards.filter((c) => c.techniqueId === 'uki-goshi')).toMatchObject([{ step: 0, dueDate: '2026-12-12' }]);
  });
});
