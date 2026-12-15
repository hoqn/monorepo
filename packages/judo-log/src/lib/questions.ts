import type { InstructorQuestion, Moment } from '../types';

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

export function isQueued(list: InstructorQuestion[], techniqueId: string, text: string): boolean {
  return list.some((q) => same(q, techniqueId, text) && q.answeredAt === undefined);
}

function withoutAnswer(q: InstructorQuestion): InstructorQuestion {
  const { answeredAt: _answered, ...rest } = q;
  return rest;
}

/** 담기. 이미 열려 있으면 그대로, 답 들었던 것이면 다시 연다(새로 담은 날로). */
export function addQuestion(
  list: InstructorQuestion[],
  techniqueId: string,
  text: string,
  today: string,
  newId: () => string,
): InstructorQuestion[] {
  const existing = list.find((q) => same(q, techniqueId, text));
  if (existing === undefined) {
    return [...list, { id: newId(), techniqueId, text, origin: 'guide', addedAt: today }];
  }
  if (existing.answeredAt === undefined) return list;
  return list.map((q) => (q.id === existing.id ? { ...withoutAnswer(q), addedAt: today } : q));
}

/** 빼기(답 듣기 전에 마음이 바뀐 경우). 열린 것만 지운다. 답 들은 기록은 남긴다. */
export function removeQuestion(list: InstructorQuestion[], techniqueId: string, text: string): InstructorQuestion[] {
  return list.filter((q) => !(same(q, techniqueId, text) && q.answeredAt === undefined));
}

/** 「답 들었어요」. 지우지 않고 날짜를 남긴다. */
export function answerQuestion(list: InstructorQuestion[], id: string, today: string): InstructorQuestion[] {
  return list.map((q) => (q.id === id ? { ...q, answeredAt: today } : q));
}

export function unanswerQuestion(list: InstructorQuestion[], id: string): InstructorQuestion[] {
  return list.map((q) => (q.id === id ? withoutAnswer(q) : q));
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
 * (설계 5-5 4). 답 들었던 질문은 다시 연다. 돌려주는 `ids`가 계획의 `questionIds`다.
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
    const existing = next.find((q) => same(q, d.techniqueId, d.text));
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

/** 내 질문 고치기. origin 'mine'이고 열린 것만. 문장이 비면 바꾸지 않는다. */
export function editOwnQuestion(list: InstructorQuestion[], id: string, text: string): InstructorQuestion[] {
  const clean = tidyQuestionText(text);
  if (clean === '') return list;
  const target = list.find((q) => q.id === id);
  if (target === undefined || !isOpenMine(target) || target.text === clean) return list;
  return list.map((q) => (q.id === id ? { ...q, text: clean } : q));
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
