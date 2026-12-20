import type { Card, InstructorQuestion, Moment } from '../types';
import { addDays } from './date';
import { FIRST_STEP } from './organize';
import { intervalDays } from './scheduler';

/**
 * 「사범님께 물을 것」 목록 다루기. 순수 함수라 테스트로 묶는다(`__tests__/questions.test.ts`).
 * 같은 기술의 같은 문장은 한 줄로 본다.
 */

const same = (q: InstructorQuestion, techniqueId: string | undefined, text: string) =>
  q.techniqueId === techniqueId && q.text === text;

/** 열린(답 듣기 전) 질문. 담은 순서대로. */
export function openQuestions(list: InstructorQuestion[]): InstructorQuestion[] {
  return list.filter((q) => q.answeredAt === undefined);
}

export function isQueued(list: InstructorQuestion[], techniqueId: string | undefined, text: string): boolean {
  return list.some((q) => same(q, techniqueId, text) && q.answeredAt === undefined);
}

function withoutAnswer(q: InstructorQuestion): InstructorQuestion {
  const { answeredAt: _answered, ...rest } = q;
  return rest;
}

/**
 * 같은 기술·같은 문장 중 다시 쓸 줄: 열린 것이 먼저, 없으면 답 글 없이 뺀 것(다시 연다).
 * 사범님 답이 적힌 줄은 다시 열지 않는다. 다시 열면 답과 카드가 어긋난다(스펙 14 1-2). 그때는 새 줄을 만든다.
 */
function reusable(list: InstructorQuestion[], techniqueId: string | undefined, text: string): InstructorQuestion | undefined {
  return (
    list.find((q) => same(q, techniqueId, text) && q.answeredAt === undefined) ??
    list.find((q) => same(q, techniqueId, text) && q.answer === undefined)
  );
}

/** 담기. 이미 열려 있으면 그대로, 답 들었던 것이면 다시 연다(새로 담은 날로). 사범님 답이 적힌 것은 그대로 두고 새 줄. */
export function addQuestion(
  list: InstructorQuestion[],
  techniqueId: string | undefined,
  text: string,
  today: string,
  newId: () => string,
  /** 가이드 원문 질문이면 guide(기본). 검색 결과 없음의 「「○○」가 뭔지 여쭤보기」처럼 앱이 쓴 틀이면 template(10차 써 보기 2) */
  origin: 'guide' | 'template' = 'guide',
): InstructorQuestion[] {
  const existing = reusable(list, techniqueId, text);
  if (existing === undefined) {
    const q: InstructorQuestion = { id: newId(), text, origin, addedAt: today };
    if (techniqueId !== undefined) q.techniqueId = techniqueId;
    return [...list, q];
  }
  if (existing.answeredAt === undefined) return list;
  return list.map((q) => (q.id === existing.id ? { ...withoutAnswer(q), addedAt: today } : q));
}

/** 빼기(답 듣기 전에 마음이 바뀐 경우). 열린 것만 지운다. 답 들은 기록은 남긴다. */
export function removeQuestion(list: InstructorQuestion[], techniqueId: string | undefined, text: string): InstructorQuestion[] {
  return list.filter((q) => !(same(q, techniqueId, text) && q.answeredAt === undefined));
}

/** 「답 들었어요」. 지우지 않고 날짜를 남긴다. */
export function answerQuestion(list: InstructorQuestion[], id: string, today: string): InstructorQuestion[] {
  return list.map((q) => (q.id === id ? { ...q, answeredAt: today } : q));
}

/** 「답 없이 목록에서 빼기」 되돌리기. 사범님 답이 적힌 질문은 건드리지 않는다(카드와 어긋난다) */
export function unanswerQuestion(list: InstructorQuestion[], id: string): InstructorQuestion[] {
  return list.map((q) => (q.id === id && q.answer === undefined ? withoutAnswer(q) : q));
}

/** 계획과 함께 담을 질문 한 줄(설계 2-6). `plan-materials.ts`의 `questionsForPlan`이 만든다. */
export interface PlanQuestionDraft {
  text: string;
  techniqueId?: string;
  origin: InstructorQuestion['origin'];
  moment?: Moment;
}

/**
 * 계획을 확정할 때 질문을 담는다. 같은 기술·같은 문장의 열린 질문이 있으면 새로 담지 않고 그 질문을 계획에 잇는다
 * (설계 5-5 4). 답 들었던 질문은 다시 연다(사범님 답이 적힌 것은 새 줄, 스펙 14). 돌려주는 `ids`가 계획의 `questionIds`다.
 */
export function addPlanQuestions(
  list: InstructorQuestion[],
  drafts: PlanQuestionDraft[],
  planId: string,
  today: string,
  newId: () => string,
): { list: InstructorQuestion[]; ids: string[] } {
  let next = list;
  const ids: string[] = [];
  drafts.forEach((d) => {
    const existing = reusable(next, d.techniqueId, d.text);
    if (existing === undefined) {
      const q: InstructorQuestion = { id: newId(), text: d.text, origin: d.origin, planId, addedAt: today };
      if (d.techniqueId !== undefined) q.techniqueId = d.techniqueId;
      if (d.moment !== undefined) q.moment = d.moment;
      next = [...next, q];
      ids.push(q.id);
      return;
    }
    ids.push(existing.id);
    if (existing.answeredAt !== undefined) {
      next = next.map((q) => (q.id === existing.id ? { ...withoutAnswer(q), addedAt: today } : q));
    }
  });
  return { list: next, ids: [...new Set(ids)] };
}

/** 내 질문 최대 길이(입력칸 `maxLength`, 스펙 12 1-2) */
export const OWN_QUESTION_MAX = 200;

/** 내 말로 적은 문장 다듬기: 앞뒤 공백을 빼고, 줄바꿈과 겹친 공백은 공백 하나로. 200자에서 자른다. */
export function tidyQuestionText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, OWN_QUESTION_MAX);
}

/**
 * 내 말로 적은 질문 담기(스펙 12 1-2). 같은 기술(없으면 기술 없음)의 같은 문장이 열려 있으면 담지 않는다.
 * 답 들었던 같은 문장은 새 줄로 담는다(답 들은 기록은 지표라 남긴다). `planId`·`moment`는 붙이지 않는다.
 */
export function addOwnQuestion(
  list: InstructorQuestion[],
  text: string,
  techniqueId: string | undefined,
  today: string,
  newId: () => string,
): { list: InstructorQuestion[]; isAdded: boolean } {
  const clean = tidyQuestionText(text);
  if (clean === '') return { list, isAdded: false };
  if (list.some((q) => same(q, techniqueId, clean) && q.answeredAt === undefined)) return { list, isAdded: false };
  const q: InstructorQuestion = { id: newId(), text: clean, origin: 'mine', addedAt: today };
  if (techniqueId !== undefined) q.techniqueId = techniqueId;
  return { list: [...list, q], isAdded: true };
}

const isOpenMine = (q: InstructorQuestion) => q.origin === 'mine' && q.answeredAt === undefined;

/** 고칠 수 있는 내 질문: origin 'mine'이고, 열린 것 또는 사범님 답이 적힌 것(스펙 14. 답 없이 뺀 것은 지표라 그대로) */
const isEditableMine = (q: InstructorQuestion) => q.origin === 'mine' && (q.answeredAt === undefined || q.answer !== undefined);

/** 고칠 때 기술도 바꾸면(「어느 기술?」, 7차 써 보기 3) 새 기술. `undefined`면 기술 없음 */
export interface QuestionTechniqueChange {
  techniqueId: string | undefined;
}

/** 내 질문 고치기(목록만). 문장이 비면 바꾸지 않는다. `change`가 있으면 기술도 바꾼다. 카드까지 맞추려면 `editOwnQuestionWithCard` */
export function editOwnQuestion(
  list: InstructorQuestion[],
  id: string,
  text: string,
  change?: QuestionTechniqueChange,
): InstructorQuestion[] {
  const clean = tidyQuestionText(text);
  if (clean === '') return list;
  const target = list.find((q) => q.id === id);
  if (target === undefined || !isEditableMine(target)) return list;
  const isTechniqueChanged = change !== undefined && change.techniqueId !== target.techniqueId;
  if (target.text === clean && !isTechniqueChanged) return list;
  return list.map((q) => {
    if (q.id !== id) return q;
    if (!isTechniqueChanged) return { ...q, text: clean };
    const { techniqueId: _old, ...rest } = q;
    return change.techniqueId === undefined ? { ...rest, text: clean } : { ...rest, text: clean, techniqueId: change.techniqueId };
  });
}

/** 내 질문 고치기. 그 질문의 「사범님 답」 카드가 있으면 카드 앞면(과 기술)도 같이 바꾼다(간격은 그대로, 스펙 14 1-2) */
export function editOwnQuestionWithCard<S extends AnswerState>(
  state: S,
  id: string,
  text: string,
  change?: QuestionTechniqueChange,
): S {
  const questions = editOwnQuestion(state.questions, id, text, change);
  if (questions === state.questions) return state;
  const target = questions.find((q) => q.id === id);
  const cardId = target?.answerCardId;
  const withCard = (c: Card): Card => {
    if (target === undefined) return c;
    const { techniqueId: _old, ...rest } = c;
    return target.techniqueId === undefined ? { ...rest, front: target.text } : { ...rest, front: target.text, techniqueId: target.techniqueId };
  };
  return {
    ...state,
    questions,
    cards: cardId === undefined ? state.cards : state.cards.map((c) => (c.id === cardId ? withCard(c) : c)),
  };
}

/** 내 질문 지우기. origin 'mine'이고 열린 것만(답 들은 기록은 지표라 남긴다). 되돌리기용으로 지운 것과 자리를 돌려준다. */
export function deleteOwnQuestion(
  list: InstructorQuestion[],
  id: string,
): { list: InstructorQuestion[]; removed: { question: InstructorQuestion; index: number } | null } {
  const index = list.findIndex((q) => q.id === id);
  const question = list[index];
  if (question === undefined || !isOpenMine(question)) return { list, removed: null };
  return { list: list.filter((_, i) => i !== index), removed: { question, index } };
}

/** 지운 질문 되돌리기. 같은 자리에 같은 `id`로. 이미 있으면 그대로. */
export function restoreQuestion(
  list: InstructorQuestion[],
  removed: { question: InstructorQuestion; index: number },
): InstructorQuestion[] {
  if (list.some((q) => q.id === removed.question.id)) return list;
  const at = Math.min(Math.max(removed.index, 0), list.length);
  return [...list.slice(0, at), removed.question, ...list.slice(at)];
}

/** 홈에 보이는 순서: 새로 담은 것이 위(`addedAt` 내림차순, 같은 날이면 목록 뒤쪽 것이 위). 스펙 12 1-3 */
export function newestFirst(list: InstructorQuestion[]): InstructorQuestion[] {
  return list
    .map((q, i) => ({ q, i }))
    .sort((a, b) => (a.q.addedAt === b.q.addedAt ? b.i - a.i : a.q.addedAt < b.q.addedAt ? 1 : -1))
    .map(({ q }) => q);
}

/* ── 사범님 답(스펙 14) ── */

/** 질문과 카드를 함께 바꾸는 함수가 받는 상태. `AppState`가 이 꼴을 품는다 */
export interface AnswerState {
  questions: InstructorQuestion[];
  cards: Card[];
}

/** 사범님 답 최대 길이(입력칸 `maxLength`) */
export const ANSWER_MAX = 500;

/** 답 다듬기: 앞뒤 공백만 뺀다. 줄바꿈은 남긴다(사범님 말을 여러 줄로 적는다. 질문과 다르다). 500자에서 자른다 */
export function tidyAnswerText(text: string): string {
  return text.trim().slice(0, ANSWER_MAX).trim();
}

/** 답이 적힌 질문. 새로 들은 것이 위(`answeredAt` 내림차순, 같은 날이면 목록 뒤쪽 것이 위) */
export function answeredQuestions(list: InstructorQuestion[]): InstructorQuestion[] {
  return list
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => q.answer !== undefined && q.answeredAt !== undefined)
    .sort((a, b) => {
      const x = a.q.answeredAt ?? '';
      const y = b.q.answeredAt ?? '';
      return x === y ? b.i - a.i : x < y ? 1 : -1;
    })
    .map(({ q }) => q);
}

/**
 * 답 적기. 열린 질문에 answer·answeredAt을 넣고 「사범님 답」 카드 한 장을 만든다(첫 복습은 내일, 「내 메모」와 같은 첫 간격).
 * 이미 답이 있거나, 열린 질문이 아니거나, 답이 비면 아무것도 안 한다.
 */
export function answerWithText<S extends AnswerState>(
  state: S,
  id: string,
  answer: string,
  today: string,
  newCardId: () => string,
): S {
  const clean = tidyAnswerText(answer);
  const q = state.questions.find((x) => x.id === id);
  if (clean === '' || q === undefined || q.answer !== undefined || q.answeredAt !== undefined) return state;
  const card: Card = {
    id: newCardId(),
    type: '사범님 답',
    front: q.text,
    back: clean,
    step: FIRST_STEP,
    dueDate: addDays(today, intervalDays(FIRST_STEP)),
    questionId: q.id,
  };
  if (q.techniqueId !== undefined) card.techniqueId = q.techniqueId;
  return {
    ...state,
    questions: state.questions.map((x) =>
      x.id === id ? { ...x, answeredAt: today, answer: clean, answerCardId: card.id } : x,
    ),
    cards: [...state.cards, card],
  };
}

/** 답 고치기. answer와 카드 back을 바꾼다. step·dueDate는 그대로. 비거나 같으면 그대로 */
export function editAnswer<S extends AnswerState>(state: S, id: string, answer: string): S {
  const clean = tidyAnswerText(answer);
  const q = state.questions.find((x) => x.id === id);
  if (clean === '' || q === undefined || q.answer === undefined || q.answer === clean) return state;
  return {
    ...state,
    questions: state.questions.map((x) => (x.id === id ? { ...x, answer: clean } : x)),
    cards:
      q.answerCardId === undefined
        ? state.cards
        : state.cards.map((c) => (c.id === q.answerCardId ? { ...c, back: clean } : c)),
  };
}

export interface RemovedAnswer {
  answer: string;
  /** 답을 적은 날(되돌리면 같은 날로) */
  answeredAt: string | undefined;
  /** 카드가 이미 없던 질문(짝이 깨진 백업)이면 null */
  card: Card | null;
  /** 카드가 있던 자리(되돌릴 때 같은 자리에) */
  index: number;
}

/**
 * 답 지우기. answer·answerCardId·answeredAt을 빼고 카드를 지운다. 질문은 「사범님께 물을 것」(아직 안 물은 상태)으로 돌아간다
 * (7차 써 보기 2, 스펙 14의 「답 들음으로 남김」 대신). 되돌리기용으로 지운 답과 카드를 돌려준다
 */
export function deleteAnswer<S extends AnswerState>(state: S, id: string): { state: S; removed: RemovedAnswer | null } {
  const q = state.questions.find((x) => x.id === id);
  if (q === undefined || q.answer === undefined) return { state, removed: null };
  const index = q.answerCardId === undefined ? -1 : state.cards.findIndex((c) => c.id === q.answerCardId);
  const card = index < 0 ? null : (state.cards[index] ?? null);
  const { answer: _answer, answerCardId: _card, answeredAt: _at, ...rest } = q;
  return {
    state: {
      ...state,
      questions: state.questions.map((x) => (x.id === id ? rest : x)),
      cards: card === null ? state.cards : state.cards.filter((_, i) => i !== index),
    },
    removed: { answer: q.answer, answeredAt: q.answeredAt, card, index },
  };
}

/**
 * 지운 답 되돌리기. 같은 답·같은 날, 같은 카드(같은 id·간격)가 같은 자리에 돌아온다.
 * 그새 다른 답이 적혔거나 「답 없이 빼기」로 뺐으면 그대로
 */
export function restoreAnswer<S extends AnswerState>(state: S, id: string, removed: RemovedAnswer): S {
  const q = state.questions.find((x) => x.id === id);
  if (q === undefined || q.answer !== undefined || q.answeredAt !== undefined) return state;
  const { card } = removed;
  const hasCard = card !== null && !state.cards.some((c) => c.id === card.id);
  const at = Math.min(Math.max(removed.index, 0), state.cards.length);
  return {
    ...state,
    questions: state.questions.map((x) =>
      x.id === id
        ? {
            ...x,
            answer: removed.answer,
            ...(removed.answeredAt !== undefined ? { answeredAt: removed.answeredAt } : {}),
            ...(card !== null ? { answerCardId: card.id } : {}),
          }
        : x,
    ),
    cards: hasCard ? [...state.cards.slice(0, at), card, ...state.cards.slice(at)] : state.cards,
  };
}

/* ── 뺀 질문(7차 써 보기 9) ── */

/** 「답 없이 목록에서 빼기」로 뺀 질문(답 글 없이 answeredAt만 있는 것). 새로 뺀 것이 위 */
export function skippedQuestions(list: InstructorQuestion[]): InstructorQuestion[] {
  return list
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => q.answeredAt !== undefined && q.answer === undefined)
    .sort((a, b) => {
      const x = a.q.answeredAt ?? '';
      const y = b.q.answeredAt ?? '';
      return x === y ? b.i - a.i : x < y ? 1 : -1;
    })
    .map(({ q }) => q);
}

/**
 * 뺀 질문 「다시 담기」. 목록으로 되돌린다(담은 날은 그대로라 원래 자리). 같은 기술·같은 문장이 이미 열려 있으면 그대로 두고
 * `isReopened: false`(같은 줄이 둘 되지 않게)
 */
export function reopenSkipped(list: InstructorQuestion[], id: string): { list: InstructorQuestion[]; isReopened: boolean } {
  const q = list.find((x) => x.id === id);
  if (q === undefined || q.answeredAt === undefined || q.answer !== undefined) return { list, isReopened: false };
  if (list.some((x) => x.id !== id && same(x, q.techniqueId, q.text) && x.answeredAt === undefined)) {
    return { list, isReopened: false };
  }
  return { list: list.map((x) => (x.id === id ? withoutAnswer(x) : x)), isReopened: true };
}
