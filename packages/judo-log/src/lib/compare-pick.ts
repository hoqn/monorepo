import type { Session } from '../types';
import { josa } from './josa';

/**
 * 「다른 기술과 비교」(10차 써 보기 1, PO 결정). 기술 상세에서 아무 기술이나 골라 나란히 본다.
 * 고르기 시트 맨 위에 오늘 기록한 기술 → 최근 본 기술(그 기술 자신은 뺀다, 겹치면 앞 묶음에만).
 */
export interface PickCandidates {
  today: string[];
  recent: string[];
}

/** 최근 본 기술은 몇 개까지 위에 둘지 */
export const PICK_RECENT_MAX = 5;

export function pickCandidates(input: {
  today: string;
  sessions: readonly Session[];
  recentViews: readonly string[];
  excludeId: string;
  isTechnique: (id: string) => boolean;
}): PickCandidates {
  const { today, sessions, recentViews, excludeId, isTechnique } = input;
  const ok = (id: string) => id !== excludeId && isTechnique(id);
  const todayIds = [
    ...new Set(sessions.filter((s) => s.date === today && Array.isArray(s.techniqueIds)).flatMap((s) => s.techniqueIds)),
  ].filter(ok);
  const recent = [...new Set(recentViews)].filter((id) => ok(id) && !todayIds.includes(id)).slice(0, PICK_RECENT_MAX);
  return { today: todayIds, recent };
}

/** 고른 짝을 사범님께 물을 질문(앱이 쓰는 질문 틀, 헷갈리는 기술 묶음 질문과 같은 말투) */
export function pairAsk(a: string, b: string): string {
  return `${josa(a, '과', '와')} ${josa(b, '은', '는')} 어떻게 달라요?`;
}

/** 가이드 단계 머리말(무너뜨리기·짓기·걸기). 단계 바로 가기 칩 이름과 같다 */
export const STAGES = ['무너뜨리기', '짓기', '걸기'] as const;
export type Stage = (typeof STAGES)[number];

/** 단계 글이 어느 머리말로 시작하는지. 「짓기(쓰쿠리) 1: …」「짓기 2: …」도 짓기. 없으면 undefined(「마무리」, 굳히기 단계 등) */
export function stageOf(step: string): Stage | undefined {
  return STAGES.find((s) => step.startsWith(s));
}

/** 단계 글을 머리말별로 모은다(순서 그대로). 기본 비교(두 기술의 단계를 나란히)가 쓴다 */
export function stageSteps(steps: readonly string[]): Record<Stage, string[]> {
  const out: Record<Stage, string[]> = { 무너뜨리기: [], 짓기: [], 걸기: [] };
  steps.forEach((step) => {
    const stage = stageOf(step);
    if (stage !== undefined) out[stage].push(step);
  });
  return out;
}

/**
 * 머리말 아래에 둘 단계 글: 앞의 「무너뜨리기(구즈시):」를 뗀다(머리말이 바로 위에 있다). 「짓기 2: …」처럼 번호가 있으면 「2. …」
 */
export function withoutStageHead(step: string): string {
  return step.replace(/^(?:무너뜨리기|짓기|걸기)(?:\([^)]*\))?\s*(\d+)?\s*:\s*/, (_m, n: string | undefined) =>
    n === undefined ? '' : `${n}. `,
  );
}
