import type { InstructorQuestion } from '../types';

/**
 * 「사범님께 물을 것」 목록 다루기. 순수 함수라 테스트로 묶는다(`__tests__/questions.test.ts`).
 * 같은 기술의 같은 문장은 한 줄로 본다.
 */

const same = (q: InstructorQuestion, techniqueId: string, text: string) =>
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
