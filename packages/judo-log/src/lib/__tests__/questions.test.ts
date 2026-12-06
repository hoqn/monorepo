import { describe, expect, it } from 'vitest';
import { addQuestion, answerQuestion, isQueued, openQuestions, removeQuestion, unanswerQuestion } from '../questions';

let n = 0;
const nextId = () => `q${(n += 1)}`;
const Q = '몇 단계까지 해도 돼요?';

describe('사범님께 물을 것', () => {
  it('담으면 열린 목록에 들어가고, 같은 문장은 두 번 담기지 않는다', () => {
    const once = addQuestion([], 'o-soto-gari', Q, '2026-12-07', nextId);
    const twice = addQuestion(once, 'o-soto-gari', Q, '2026-12-08', nextId);
    expect(twice).toBe(once);
    expect(openQuestions(twice)).toHaveLength(1);
    expect(isQueued(twice, 'o-soto-gari', Q)).toBe(true);
    // 같은 문장이라도 기술이 다르면 다른 줄
    expect(addQuestion(once, 'seoi-nage', Q, '2026-12-07', nextId)).toHaveLength(2);
  });

  it('답 들었어요: 목록에서 빠지지만 기록은 남고, 되돌릴 수 있다', () => {
    const list = addQuestion([], 'o-soto-gari', Q, '2026-12-07', nextId);
    const id = list[0]?.id ?? '';
    const answered = answerQuestion(list, id, '2026-12-10');
    expect(openQuestions(answered)).toHaveLength(0);
    expect(answered[0]?.answeredAt).toBe('2026-12-10');
    expect(isQueued(answered, 'o-soto-gari', Q)).toBe(false);
    expect(openQuestions(unanswerQuestion(answered, id))).toHaveLength(1);
  });

  it('답 들은 질문을 다시 담으면 새로 연다', () => {
    const list = addQuestion([], 'o-soto-gari', Q, '2026-12-07', nextId);
    const answered = answerQuestion(list, list[0]?.id ?? '', '2026-12-10');
    const again = addQuestion(answered, 'o-soto-gari', Q, '2026-12-14', nextId);
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ addedAt: '2026-12-14' });
    expect(again[0]?.answeredAt).toBeUndefined();
  });

  it('빼기는 열린 것만 지운다', () => {
    const list = addQuestion([], 'o-soto-gari', Q, '2026-12-07', nextId);
    expect(removeQuestion(list, 'o-soto-gari', Q)).toEqual([]);
    const answered = answerQuestion(list, list[0]?.id ?? '', '2026-12-10');
    expect(removeQuestion(answered, 'o-soto-gari', Q)).toHaveLength(1);
  });
});
