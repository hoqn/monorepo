import { describe, expect, it } from 'vitest';
import type { AppState, Card } from '../../types';
import { addDays } from '../date';
import { reconcile } from '../migrate';
import { gradeState, nextReviewDay, queueOptionsOf, repeatInReview, reviewNow, seenAgainState, startReviewState } from '../review-state';
import { createInitialState } from '../storage';

// 스펙 8-6 「다시 볼래요」는 이 복습 끝에 한 번 더, 다음은 1일 후
const D0 = '2026-12-07';
const today = addDays(D0, 1);

const own = (id: string): Card => ({ id, techniqueId: 'seoi-nage', type: '내 메모', front: '?', back: '내 문장', step: 1, dueDate: today });
const base = (): AppState => ({ ...createInitialState(D0), cards: [own('a'), own('b'), own('c')] });

/** 지금 볼 카드를 차례로 평가한다. 본 순서를 돌려준다 */
function run(state: AppState, grades: Record<string, number[]>) {
  const seen: string[] = [];
  const counts: Record<string, number> = {};
  for (let i = 0; i < 20; i++) {
    const [card] = reviewNow(state, today).next;
    if (card === undefined) break;
    seen.push(card.id);
    const n = (counts[card.id] = (counts[card.id] ?? 0) + 1);
    const grade = (grades[card.id]?.[n - 1] ?? 2) as 0 | 1 | 2;
    state = gradeState(state, card.id, grade, today);
  }
  return { state, seen };
}

describe('「다시 볼래요」 한 번 더 (완료 확인 8)', () => {
  it('누른 카드가 그 복습 끝에 한 번 더 나온다', () => {
    const { seen } = run(startReviewState(base(), today), { a: [0] });
    expect(seen).toEqual(['a', 'b', 'c', 'a']);
  });

  it('두 번째에 또 눌러도 다시 넣지 않는다', () => {
    const { seen } = run(startReviewState(base(), today), { a: [0, 0] });
    expect(seen).toEqual(['a', 'b', 'c', 'a']);
  });

  it('전체 장수(「복습 N/M」)에 다시 나온 장을 더한다', () => {
    let state = startReviewState(base(), today);
    expect(reviewNow(state, today).cards).toHaveLength(3);
    state = gradeState(state, 'a', 0, today);
    const now = reviewNow(state, today);
    expect(now.cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'a']);
    expect(now.index).toBe(1);
    expect(now.isResumable).toBe(true);
  });

  it('다음은 1일 후: 다시 나온 장은 「봤어요」로 넘기고 간격을 옮기지 않는다', () => {
    let state = startReviewState(base(), today);
    state = gradeState(state, 'a', 0, today);
    const afterFirst = state.cards.find((c) => c.id === 'a')!;
    state = gradeState(state, 'b', 2, today);
    state = gradeState(state, 'c', 2, today);
    expect(reviewNow(state, today).next.map((c) => c.id)).toEqual(['a']);
    state = seenAgainState(state, 'a', today);
    expect(state.cards.find((c) => c.id === 'a')).toEqual(afterFirst);
    expect(afterFirst.dueDate).toBe(addDays(today, 1));
    expect(reviewNow(state, today).next).toEqual([]);
  });

  it('「다시 봄」은 평가 기록(reviewLog)이 아니라 reviewSeen에 한 번만 남는다. 첫 「다시 볼래요」 평가 기록은 그대로', () => {
    const { state } = run(startReviewState(base(), today), { a: [0, 2] });
    expect(state.reviewLog.filter((e) => e.cardId === 'a')).toEqual([{ cardId: 'a', date: today, grade: 0 }]);
    expect(state.reviewSeen).toEqual([{ cardId: 'a', date: today }]);
  });

  it('다시 나온 장에 평가가 들어와도(예전 화면) 「봤어요」로 넘긴다', () => {
    let state = startReviewState(base(), today);
    state = gradeState(state, 'a', 0, today);
    const before = state.cards.find((c) => c.id === 'a');
    const viaGrade = gradeState({ ...state, reviewProgress: { ...state.reviewProgress!, index: 3 } }, 'a', 2, today);
    expect(viaGrade.cards.find((c) => c.id === 'a')).toEqual(before);
    expect(viaGrade.reviewLog).toHaveLength(1);
    expect(viaGrade.reviewSeen).toHaveLength(1);
  });

  it('「다시 봄」은 오늘 본 장수·복습 끝 「내일 복습 N장」·앞당김 판정에 평가로 세지 않는다', () => {
    const graded = run(startReviewState(base(), today), { a: [0] }).state;
    const withoutSeen: AppState = { ...graded, reviewSeen: undefined };
    // 같은 평가 기록이면 다시 봄이 있든 없든 판정이 같다
    expect(nextReviewDay(graded, today)).toEqual(nextReviewDay(withoutSeen, today));
    expect(nextReviewDay(graded, today)?.date).toBe(addDays(today, 1));
    expect(queueOptionsOf(graded, today)).toEqual(queueOptionsOf(withoutSeen, today));
    expect(graded.reviewLog).toHaveLength(3);
  });

  it('복귀 주 5장 한도(오늘 본 장수)도 「다시 봄」을 한 장 더로 세지 않는다', () => {
    const away: AppState = { ...base(), sessions: [{ id: 'old', date: addDays(today, -40), techniqueIds: [], unknownNotes: [] }] };
    const { state } = run(startReviewState(away, today), { a: [0] });
    const limit = queueOptionsOf(state, today).limit;
    expect(limit).toBeDefined();
    expect(limit).toBe(queueOptionsOf({ ...state, reviewSeen: undefined }, today).limit);
    expect(reviewNow(state, today).queue).toEqual(reviewNow({ ...state, reviewSeen: undefined }, today).queue);
    expect(state.reviewSeen).toHaveLength(1);
  });

  it('처음 장에서는 다시 넣지 않은 저장값이면 reviewSeen 키를 만들지 않는다', () => {
    const { state } = run(startReviewState(base(), today), {});
    expect('reviewSeen' in state).toBe(false);
  });

  it('밑 글 자리: 처음은 can, 다시 나온 장은 again, 하던 복습이 없으면 null', () => {
    let state = startReviewState(base(), today);
    expect(repeatInReview(state, 'a', today)).toBe('can');
    state = gradeState(state, 'a', 0, today);
    expect(repeatInReview(state, 'a', today)).toBe('again');
    expect(repeatInReview(state, 'b', today)).toBe('can');
    expect(repeatInReview(base(), 'a', today)).toBeNull();
  });

  it('「애매해요」는 다시 넣지 않는다', () => {
    const { seen } = run(startReviewState(base(), today), { a: [1] });
    expect(seen).toEqual(['a', 'b', 'c']);
  });

  it('날짜가 바뀌면 다시 넣은 자리도 새로 시작한다', () => {
    let state = startReviewState(base(), today);
    state = gradeState(state, 'a', 0, today);
    const next = addDays(today, 1);
    expect(repeatInReview(state, 'a', next)).toBeNull();
    expect(repeatInReview(startReviewState(state, next), 'a', next)).toBe('can');
  });
});

describe('저장값 복구: 선택 키 `reviewSeen`', () => {
  it('모양이 맞는 것만 남긴다', () => {
    const raw = { ...base(), reviewSeen: [{ cardId: 'a', date: today }, { cardId: 1, date: today }, { cardId: 'b', date: 'x' }, null] };
    expect(reconcile(raw, base()).reviewSeen).toEqual([{ cardId: 'a', date: today }]);
  });

  it('없거나 비었으면 키를 만들지 않는다(예전 저장값 그대로)', () => {
    for (const bad of [undefined, [], 'a', [{}]]) {
      expect('reviewSeen' in reconcile({ ...base(), reviewSeen: bad }, base())).toBe(false);
    }
  });
});

describe('저장값 복구: 선택 키 `reviewProgress.repeated`', () => {
  const raw = (repeated: unknown) => ({ ...base(), reviewProgress: { queue: ['a', 'b'], index: 1, date: today, repeated } });

  it('문자열 배열이면 남긴다', () => {
    expect(reconcile(raw(['a']), base()).reviewProgress?.repeated).toEqual(['a']);
  });

  it('없거나 모양이 틀리면 키 없이 읽는다(예전 저장값 그대로)', () => {
    for (const bad of [undefined, 'a', [1], {}, []]) {
      const progress = reconcile(raw(bad), base()).reviewProgress;
      expect(progress).toEqual({ queue: ['a', 'b'], index: 1, date: today });
    }
  });
});
