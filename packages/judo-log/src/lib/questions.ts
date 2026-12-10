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
