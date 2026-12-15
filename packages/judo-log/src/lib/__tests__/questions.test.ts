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

describe('계획과 함께 담기(설계 5-5)', () => {
  it('새 질문은 계획 ID·순간과 함께 담고, 같은 열린 질문은 다시 담지 않고 잇는다', async () => {
    const { addPlanQuestions } = await import('../questions');
    let n = 0;
    const newId = () => `q${(n += 1)}`;
    const first = addPlanQuestions([], [{ text: '잡기?', origin: 'template', moment: 'grip' }], 'p1', '2026-12-10', newId);
    expect(first.list).toEqual([{ id: 'q1', text: '잡기?', origin: 'template', planId: 'p1', moment: 'grip', addedAt: '2026-12-10' }]);
    const again = addPlanQuestions(first.list, [{ text: '잡기?', origin: 'template' }], 'p2', '2026-12-11', newId);
    expect(again.list).toHaveLength(1);
    expect(again.ids).toEqual(['q1']);
  });

  it('답 들었던 질문이면 다시 연다', async () => {
    const { addPlanQuestions } = await import('../questions');
    const list = [{ id: 'q1', text: 'a', origin: 'guide' as const, techniqueId: 'seoi-nage', addedAt: '2026-12-01', answeredAt: '2026-12-02' }];
    const out = addPlanQuestions(list, [{ text: 'a', origin: 'guide', techniqueId: 'seoi-nage' }], 'p1', '2026-12-10', () => 'x');
    expect(out.list[0]).toEqual({ id: 'q1', text: 'a', origin: 'guide', techniqueId: 'seoi-nage', addedAt: '2026-12-10' });
  });
});

describe('내 말로 적은 질문(스펙 12)', () => {
  const ids = () => {
    let k = 0;
    return () => `m${(k += 1)}`;
  };

  it('담기: 문장을 다듬어 mine으로 담고, 같은 기술의 같은 열린 문장은 다시 담지 않는다', async () => {
    const { addOwnQuestion } = await import('../questions');
    const newId = ids();
    const first = addOwnQuestion([], '  맞잡기 전에\n발은   어디에 둬요? ', undefined, '2026-12-16', newId);
    expect(first.isAdded).toBe(true);
    expect(first.list).toEqual([{ id: 'm1', text: '맞잡기 전에 발은 어디에 둬요?', origin: 'mine', addedAt: '2026-12-16' }]);
    const dup = addOwnQuestion(first.list, '맞잡기 전에 발은 어디에 둬요?', undefined, '2026-12-17', newId);
    expect(dup.isAdded).toBe(false);
    expect(dup.list).toBe(first.list);
    // 기술이 다르면 다른 줄, 기술 있는 것은 techniqueId가 붙는다
    const tech = addOwnQuestion(first.list, '맞잡기 전에 발은 어디에 둬요?', 'o-soto-gari', '2026-12-16', newId);
    expect(tech.isAdded).toBe(true);
    expect(tech.list[1]).toMatchObject({ techniqueId: 'o-soto-gari', origin: 'mine' });
    expect(tech.list[1]).not.toHaveProperty('planId');
    // 빈 문장은 안 담는다, 200자에서 자른다
    expect(addOwnQuestion([], '   \n ', undefined, '2026-12-16', newId).isAdded).toBe(false);
    expect(addOwnQuestion([], 'ㄱ'.repeat(250), undefined, '2026-12-16', newId).list[0]?.text).toHaveLength(200);
  });

  it('답 들었던 같은 문장은 새 줄로 다시 담긴다(답 들은 기록은 남는다)', async () => {
    const { addOwnQuestion } = await import('../questions');
    const list = [{ id: 'a', text: '왜요?', origin: 'mine' as const, addedAt: '2026-12-01', answeredAt: '2026-12-02' }];
    const out = addOwnQuestion(list, '왜요?', undefined, '2026-12-16', ids());
    expect(out.isAdded).toBe(true);
    expect(out.list).toHaveLength(2);
  });

  it('고치기: 내 열린 질문만, 빈 문장은 무시', async () => {
    const { editOwnQuestion } = await import('../questions');
    const list = [
      { id: 'a', text: '원래', origin: 'mine' as const, addedAt: '2026-12-16' },
      { id: 'g', text: '가이드', origin: 'guide' as const, techniqueId: 'o-soto-gari', addedAt: '2026-12-16' },
      { id: 'd', text: '답 들음', origin: 'mine' as const, addedAt: '2026-12-16', answeredAt: '2026-12-16' },
    ];
    expect(editOwnQuestion(list, 'a', ' 고친  문장 ')[0]?.text).toBe('고친 문장');
    expect(editOwnQuestion(list, 'a', '  ')).toBe(list);
    expect(editOwnQuestion(list, 'g', '바꿈')).toBe(list);
    expect(editOwnQuestion(list, 'd', '바꿈')).toBe(list);
    expect(editOwnQuestion(list, 'none', '바꿈')).toBe(list);
  });

  it('지우기: 내 열린 질문만 지우고, 되돌리면 같은 자리·같은 id로 돌아온다', async () => {
    const { deleteOwnQuestion, restoreQuestion } = await import('../questions');
    const list = [
      { id: 'x', text: '1', origin: 'guide' as const, techniqueId: 't', addedAt: '2026-12-10' },
      { id: 'a', text: '2', origin: 'mine' as const, addedAt: '2026-12-11' },
      { id: 'y', text: '3', origin: 'template' as const, addedAt: '2026-12-12' },
      { id: 'd', text: '4', origin: 'mine' as const, addedAt: '2026-12-12', answeredAt: '2026-12-13' },
    ];
    const out = deleteOwnQuestion(list, 'a');
    expect(out.list.map((q) => q.id)).toEqual(['x', 'y', 'd']);
    expect(out.removed).toEqual({ question: list[1], index: 1 });
    expect(restoreQuestion(out.list, out.removed!)).toEqual(list);
    // 두 번 되돌려도 하나
    expect(restoreQuestion(list, out.removed!)).toBe(list);
    // 남의 질문·답 들은 질문은 그대로
    expect(deleteOwnQuestion(list, 'x')).toEqual({ list, removed: null });
    expect(deleteOwnQuestion(list, 'd')).toEqual({ list, removed: null });
  });

  it('보이는 순서: 새로 담은 것이 위, 같은 날이면 목록 뒤쪽 것이 위', async () => {
    const { newestFirst } = await import('../questions');
    const q = (id: string, addedAt: string) => ({ id, text: id, origin: 'mine' as const, addedAt });
    const list = [q('a', '2026-12-10'), q('b', '2026-12-16'), q('c', '2026-12-12'), q('d', '2026-12-16')];
    expect(newestFirst(list).map((x) => x.id)).toEqual(['d', 'b', 'c', 'a']);
  });
});
