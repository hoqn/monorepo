import { describe, expect, it } from 'vitest';
import type { AppState, Card, InstructorQuestion } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { reconcile, upgrade } from '../migrate';
import {
  addPlanQuestions,
  addQuestion,
  answeredQuestions,
  answerQuestion,
  answerWithText,
  deleteAnswer,
  editAnswer,
  editOwnQuestionWithCard,
  openQuestions,
  reopenSkipped,
  restoreAnswer,
  skippedQuestions,
  tidyAnswerText,
  unanswerQuestion,
} from '../questions';
import { buildQueue, isOwnCard } from '../scheduler';
import { createInitialState } from '../storage';
import { CARD_TONE, CARD_TYPE_LABEL } from '../../data/card-tone';
import { deleteRecord } from '../records';

// 스펙 14 「사범님 답 적기」
const TODAY = '2026-12-17';
const fallback = () => createInitialState('2026-12-06');

const guideQ: InstructorQuestion = {
  id: 'q1',
  techniqueId: 'o-soto-gari',
  text: '몇 단계까지 해도 돼요?',
  origin: 'guide',
  addedAt: '2026-12-10',
};
const mineQ: InstructorQuestion = { id: 'q2', text: '맞잡기 전에 발은 어디에 둬요?', origin: 'mine', addedAt: '2026-12-11' };
const base = (questions: InstructorQuestion[] = [guideQ, mineQ], cards: Card[] = []) => ({ questions, cards });
const cardId = () => 'card-answer-1';

describe('답 적기(answerWithText)', () => {
  it('질문이 목록에서 빠지고, 내일 첫 복습인 「사범님 답」 카드 한 장이 생긴다', () => {
    const out = answerWithText(base(), 'q1', '  세 단계까지만요.\n그다음은 사범님과 같이  ', TODAY, cardId);
    expect(openQuestions(out.questions).map((q) => q.id)).toEqual(['q2']);
    expect(out.questions[0]).toEqual({
      ...guideQ,
      answeredAt: TODAY,
      answer: '세 단계까지만요.\n그다음은 사범님과 같이',
      answerCardId: 'card-answer-1',
    });
    expect(out.cards).toEqual([
      {
        id: 'card-answer-1',
        techniqueId: 'o-soto-gari',
        type: '사범님 답',
        front: '몇 단계까지 해도 돼요?',
        back: '세 단계까지만요.\n그다음은 사범님과 같이',
        step: 0,
        dueDate: '2026-12-18',
        questionId: 'q1',
      },
    ]);
  });

  it('기술 없는 질문이면 카드에도 기술이 없다', () => {
    const out = answerWithText(base(), 'q2', '어깨너비로', TODAY, cardId);
    expect(out.cards[0]?.techniqueId).toBeUndefined();
    expect('techniqueId' in (out.cards[0] ?? {})).toBe(false);
  });

  it('이미 답이 있거나, 답 없이 뺐거나, 빈 답이거나, 없는 질문이면 아무것도 안 한다', () => {
    const once = answerWithText(base(), 'q1', '첫 답', TODAY, cardId);
    expect(answerWithText(once, 'q1', '둘째 답', TODAY, () => 'card-2')).toBe(once);
    const skipped = { ...base(), questions: answerQuestion([guideQ], 'q1', TODAY) };
    expect(answerWithText(skipped, 'q1', '답', TODAY, cardId)).toBe(skipped);
    const s = base();
    expect(answerWithText(s, 'q1', ' \n ', TODAY, cardId)).toBe(s);
    expect(answerWithText(s, 'none', '답', TODAY, cardId)).toBe(s);
  });

  it('답 다듬기: 앞뒤 공백만 빼고 줄바꿈은 남기며 500자에서 자른다', () => {
    expect(tidyAnswerText('  가\n\n나  ')).toBe('가\n\n나');
    expect(tidyAnswerText('가'.repeat(600))).toHaveLength(500);
  });

  it('「사범님 답」은 내 카드라 기본 카드보다 먼저 나온다(PR #54 규칙)', () => {
    const out = answerWithText(base(), 'q1', '세 단계', TODAY, cardId);
    const answerCard = out.cards[0]!;
    expect(isOwnCard(answerCard)).toBe(true);
    const seed: Card = { id: 's1', type: '명칭', front: '?', step: 0, dueDate: '2026-12-01', isSeed: true };
    const queue = buildQueue([seed, answerCard], {
      today: '2026-12-18',
      trainingWeekdays: [],
      recentTechniqueIds: [],
      reviewLog: [],
    });
    expect(queue.cards.map((c) => c.id)).toEqual(['card-answer-1', 's1']);
  });

  it('꼬리표는 「사범님 답」, 「내 메모」와 같은 내 것 꼴', () => {
    expect(CARD_TYPE_LABEL['사범님 답']).toBe('사범님 답');
    expect(CARD_TONE['사범님 답']).toBe('mine');
  });
});

describe('답 고치기·지우기', () => {
  const answered = () => answerWithText(base(), 'q1', '세 단계', TODAY, cardId);

  it('고치면 카드 뒷면만 바뀌고 step·dueDate는 그대로', () => {
    const s = answered();
    const graded = { ...s, cards: s.cards.map((c) => ({ ...c, step: 2, dueDate: '2026-12-30' })) };
    const out = editAnswer(graded, 'q1', ' 두 단계 ');
    expect(out.questions[0]?.answer).toBe('두 단계');
    expect(out.cards[0]).toMatchObject({ back: '두 단계', step: 2, dueDate: '2026-12-30', front: guideQ.text });
    // 비거나 같으면 그대로, 답 없는 질문은 그대로
    expect(editAnswer(graded, 'q1', '  ')).toBe(graded);
    expect(editAnswer(graded, 'q1', '세 단계')).toBe(graded);
    expect(editAnswer(graded, 'q2', '답')).toBe(graded);
  });

  it('지우면 답과 카드가 없어지고 질문은 「사범님께 물을 것」(안 물은 상태)으로 돌아간다(7차 써 보기 2). 되돌리면 같은 카드(id·간격·자리)·같은 날', () => {
    const other: Card = { id: 'c0', type: '명칭', front: '?', step: 0, dueDate: TODAY };
    const s0 = answered();
    const s = { ...s0, cards: [s0.cards[0]!, other].map((c) => (c.id === 'card-answer-1' ? { ...c, step: 3, dueDate: '2027-01-01' } : c)) };
    const { state, removed } = deleteAnswer(s, 'q1');
    expect(state.cards.map((c) => c.id)).toEqual(['c0']);
    expect(state.questions[0]).toEqual(guideQ);
    expect(answeredQuestions(state.questions)).toEqual([]);
    expect(skippedQuestions(state.questions)).toEqual([]);
    expect(openQuestions(state.questions).map((q) => q.id)).toEqual(['q1', 'q2']);
    expect(removed).toEqual({ answer: '세 단계', answeredAt: TODAY, card: s.cards[0], index: 0 });
    const back = restoreAnswer(state, 'q1', removed!);
    expect(back).toEqual(s);
    // 두 번 되돌려도 하나
    expect(restoreAnswer(back, 'q1', removed!)).toBe(back);
    // 답 없는 질문은 지울 것이 없다
    expect(deleteAnswer(s, 'q2')).toEqual({ state: s, removed: null });
  });

  it('지운 뒤 그 질문을 「답 없이 빼기」로 뺐거나 새 답을 적었으면 되돌리기는 아무것도 안 한다', () => {
    const { state, removed } = deleteAnswer(answered(), 'q1');
    const skipped = { ...state, questions: answerQuestion(state.questions, 'q1', '2026-12-18') };
    expect(restoreAnswer(skipped, 'q1', removed!)).toBe(skipped);
    const again = answerWithText(state, 'q1', '네 단계', '2026-12-18', () => 'card-2');
    expect(restoreAnswer(again, 'q1', removed!)).toBe(again);
  });

  it('지운 질문은 열린 질문이라 다시 답을 적을 수 있다', () => {
    const { state } = deleteAnswer(answered(), 'q1');
    const out = answerWithText(state, 'q1', '두 단계', '2026-12-18', () => 'card-2');
    expect(out.questions[0]).toMatchObject({ answer: '두 단계', answeredAt: '2026-12-18', answerCardId: 'card-2' });
    expect(out.cards.map((c) => c.id)).toEqual(['card-2']);
  });

  it('답이 적힌 질문은 「답 없이 빼기」 되돌리기로 다시 열리지 않는다', () => {
    const s = answered();
    expect(unanswerQuestion(s.questions, 'q1')).toEqual(s.questions);
  });

  it('들은 답 목록: 답 적힌 것만, 새로 들은 것이 위', () => {
    const q = (id: string, answeredAt?: string, answer?: string): InstructorQuestion => ({
      id,
      text: id,
      origin: 'mine',
      addedAt: '2026-12-01',
      ...(answeredAt !== undefined ? { answeredAt } : {}),
      ...(answer !== undefined ? { answer } : {}),
    });
    const list = [q('a', '2026-12-10', '답'), q('b', '2026-12-12', '답'), q('c', '2026-12-12'), q('d'), q('e', '2026-12-10', '답')];
    expect(answeredQuestions(list).map((x) => x.id)).toEqual(['b', 'e', 'a']);
  });
});

describe('내 질문 문장 고치기와 카드 앞면', () => {
  it('답 적힌 내 질문 문장을 고치면 카드 앞면도 바뀐다', () => {
    const s = answerWithText(base(), 'q2', '어깨너비로', TODAY, cardId);
    const out = editOwnQuestionWithCard(s, 'q2', ' 발은  어디에? ');
    expect(out.questions[1]?.text).toBe('발은 어디에?');
    expect(out.cards[0]).toMatchObject({ front: '발은 어디에?', back: '어깨너비로', step: 0, dueDate: '2026-12-18' });
  });

  it('열린 내 질문은 카드 없이 문장만, 답 없이 뺀 질문·가이드 질문은 그대로', () => {
    const s = base();
    expect(editOwnQuestionWithCard(s, 'q2', '바꿈').questions[1]?.text).toBe('바꿈');
    expect(editOwnQuestionWithCard(s, 'q1', '바꿈')).toBe(s);
    const skipped = { ...s, questions: answerQuestion(s.questions, 'q2', TODAY) };
    expect(editOwnQuestionWithCard(skipped, 'q2', '바꿈')).toBe(skipped);
  });
});

describe('내 질문 기술 바꾸기(7차 써 보기 3)', () => {
  it('고칠 때 기술을 붙이거나 바꾸거나 뗀다. 문장이 같아도 기술이 바뀌면 고친다', () => {
    const s = base();
    const out = editOwnQuestionWithCard(s, 'q2', mineQ.text, { techniqueId: 'seoi-nage' });
    expect(out.questions[1]).toEqual({ ...mineQ, techniqueId: 'seoi-nage' });
    const off = editOwnQuestionWithCard(out, 'q2', mineQ.text, { techniqueId: undefined });
    expect(off.questions[1]).toEqual(mineQ);
    // 기술·문장 모두 그대로면 같은 상태
    expect(editOwnQuestionWithCard(out, 'q2', mineQ.text, { techniqueId: 'seoi-nage' })).toBe(out);
    // 기술을 말하지 않으면(change 없음) 기술은 그대로
    expect(editOwnQuestionWithCard(out, 'q2', '바꿈').questions[1]).toEqual({ ...mineQ, text: '바꿈', techniqueId: 'seoi-nage' });
  });

  it('답 적힌 내 질문의 기술을 바꾸면 「사범님 답」 카드의 기술도 따라간다', () => {
    const s = answerWithText(base(), 'q2', '어깨너비로', TODAY, cardId);
    const out = editOwnQuestionWithCard(s, 'q2', mineQ.text, { techniqueId: 'o-soto-gari' });
    expect(out.cards[0]).toMatchObject({ techniqueId: 'o-soto-gari', front: mineQ.text, back: '어깨너비로' });
    const off = editOwnQuestionWithCard(out, 'q2', mineQ.text, { techniqueId: undefined });
    expect(off.cards[0]?.techniqueId).toBeUndefined();
    expect('techniqueId' in off.cards[0]!).toBe(false);
  });
});

describe('뺀 질문 다시 담기(7차 써 보기 9)', () => {
  it('뺀 질문: 답 글 없이 뺀 것만, 새로 뺀 것이 위', () => {
    const list = answerQuestion(answerQuestion([guideQ, mineQ], 'q1', '2026-12-12'), 'q2', '2026-12-14');
    expect(skippedQuestions(list).map((q) => q.id)).toEqual(['q2', 'q1']);
    const withAnswer = answerWithText({ questions: [guideQ, mineQ], cards: [] }, 'q1', '답', TODAY, cardId);
    expect(skippedQuestions(withAnswer.questions)).toEqual([]);
  });

  it('다시 담으면 열린 질문으로(담은 날 그대로). 답 적힌·열린·없는 질문은 그대로', () => {
    const list = answerQuestion([guideQ, mineQ], 'q2', TODAY);
    const out = reopenSkipped(list, 'q2');
    expect(out.isReopened).toBe(true);
    expect(out.list).toEqual([guideQ, mineQ]);
    expect(reopenSkipped(out.list, 'q2')).toEqual({ list: out.list, isReopened: false });
    expect(reopenSkipped(list, 'nope')).toEqual({ list, isReopened: false });
    const answered = answerWithText({ questions: [guideQ], cards: [] }, 'q1', '답', TODAY, cardId).questions;
    expect(reopenSkipped(answered, 'q1')).toEqual({ list: answered, isReopened: false });
  });

  it('같은 기술·같은 문장이 이미 열려 있으면 다시 담지 않는다(같은 줄 둘 방지)', () => {
    const old: InstructorQuestion = { ...mineQ, id: 'q-old', answeredAt: '2026-12-01' };
    const list = [old, mineQ];
    expect(reopenSkipped(list, 'q-old')).toEqual({ list, isReopened: false });
  });
});

describe('같은 가이드 질문을 다시 담기', () => {
  it('답이 적힌 질문은 다시 열지 않고 새 줄을 만든다. 옛 답은 그대로', () => {
    const s = answerWithText(base([guideQ]), 'q1', '세 단계', TODAY, cardId);
    const again = addQuestion(s.questions, 'o-soto-gari', guideQ.text, '2026-12-20', () => 'q9');
    expect(again).toHaveLength(2);
    expect(again[0]).toEqual(s.questions[0]);
    expect(again[1]).toEqual({ id: 'q9', techniqueId: 'o-soto-gari', text: guideQ.text, origin: 'guide', addedAt: '2026-12-20' });
    // 새 줄이 열려 있으면 한 번 더 담아도 그대로
    expect(addQuestion(again, 'o-soto-gari', guideQ.text, '2026-12-21', () => 'q10')).toBe(again);
  });

  it('답 없이 뺀 질문은 지금처럼 다시 연다', () => {
    const list = answerQuestion([guideQ], 'q1', TODAY);
    const again = addQuestion(list, 'o-soto-gari', guideQ.text, '2026-12-20', () => 'q9');
    expect(again).toEqual([{ ...guideQ, addedAt: '2026-12-20' }]);
  });

  it('대련 계획으로 담을 때도 답이 적힌 질문은 새 줄', () => {
    const s = answerWithText(base([guideQ]), 'q1', '세 단계', TODAY, cardId);
    const out = addPlanQuestions(
      s.questions,
      [{ text: guideQ.text, techniqueId: 'o-soto-gari', origin: 'guide' }],
      'plan-1',
      '2026-12-20',
      () => 'q9',
    );
    expect(out.ids).toEqual(['q9']);
    expect(out.list[0]).toEqual(s.questions[0]);
  });
});

describe('저장 검사와 백업(migrate.ts)', () => {
  const stateWithAnswer = (): AppState => {
    const s = fallback();
    const answered = answerWithText({ questions: [guideQ, mineQ], cards: s.cards }, 'q1', '세 단계\n까지', TODAY, cardId);
    return { ...s, ...answered };
  };

  it('다시 불러와도 답·카드 짝이 그대로다', () => {
    const state = stateWithAnswer();
    const out = reconcile(JSON.parse(JSON.stringify(state)), fallback());
    expect(out.questions).toEqual(state.questions);
    expect(out.cards.find((c) => c.id === 'card-answer-1')).toEqual(state.cards.find((c) => c.id === 'card-answer-1'));
    expect(upgrade(JSON.parse(JSON.stringify(state)), fallback()).questions[0]?.answer).toBe('세 단계\n까지');
  });

  it('백업을 가져와도 같다', () => {
    const state = stateWithAnswer();
    const result = parseBackup(JSON.stringify(createBackup(state)), fallback());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.questions).toEqual(state.questions);
    expect(result.state.cards.find((c) => c.type === '사범님 답')).toEqual(state.cards.find((c) => c.id === 'card-answer-1'));
  });

  it('가리키는 카드가 없으면 answerCardId만 빼고 답 글은 남긴다. 질문 없는 카드는 그대로 둔다', () => {
    const state = stateWithAnswer();
    const noCard = { ...state, cards: state.cards.filter((c) => c.id !== 'card-answer-1') };
    const out = reconcile(JSON.parse(JSON.stringify(noCard)), fallback());
    expect(out.questions[0]).toEqual({ ...guideQ, answeredAt: TODAY, answer: '세 단계\n까지' });

    const noQuestion = { ...state, questions: [mineQ] };
    const out2 = reconcile(JSON.parse(JSON.stringify(noQuestion)), fallback());
    expect(out2.cards.find((c) => c.id === 'card-answer-1')?.questionId).toBe('q1');
  });

  it('빈 답·답 들은 날 없는 답·문자열 아닌 값은 버린다', () => {
    const raw = {
      schemaVersion: 2,
      questions: [
        { ...guideQ, answeredAt: TODAY, answer: '  ', answerCardId: 'x' },
        { ...mineQ, answer: '날짜 없음' },
        { ...guideQ, id: 'q3', answeredAt: TODAY, answer: 3 },
      ],
    };
    const out = reconcile(raw, fallback());
    out.questions.forEach((q) => {
      expect(q.answer).toBeUndefined();
      expect(q.answerCardId).toBeUndefined();
    });
  });
});

describe('기록 지우기', () => {
  it('기록을 지워도 그 기술의 「사범님 답」 카드는 남는다(질문에 딸린 카드)', () => {
    const s = fallback();
    const session = { id: 'sess-1', date: '2026-12-10', techniqueIds: ['o-soto-gari'], unknownNotes: [] };
    const answered = answerWithText({ questions: [guideQ], cards: s.cards }, 'q1', '세 단계', TODAY, cardId);
    const state: AppState = { ...s, sessions: [session], ...answered };
    const out = deleteRecord(state, 'sess-1');
    expect(out.cards.some((c) => c.id === 'card-answer-1')).toBe(true);
  });
});
