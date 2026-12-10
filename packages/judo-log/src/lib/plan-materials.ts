import type { Moment, PartOrigin, PlanCheck, PlanContent, PlanPart, Session, SparringPlan } from '../types';
import { CORE_TECHNIQUES, byId, groupOf } from '../data/techniques';
import { GUIDE_FILE, classifyQuestion, guideFor, sourceById, sourceShortName } from '../data/technique-guides';
import { GUIDE_SAFETY_LEVEL } from '../data/guide-index';
import type { PlanQuestionDraft } from './questions';
import { diffDays, type DateString } from './date';
import { withJosa } from './josa';
import { chainsFrom, thrownByOrder } from './plan';

/**
 * 계획 문장 칸의 재료(설계 2-5). 가이드 원본을 쓰므로 이 모듈은 계획 만들기 화면과 함께 지연 로딩된다
 * (첫 화면 번들에 117KB를 싣지 않는다. 설계 14장 Q7은 추출 스크립트를 제안했지만, 화면을 지연 로딩하면 같은
 * 효과에 원본이 하나로 남는다).
 *
 * 재료는 가이드 원문(출처 있음)이나 사용자 자신의 기록에서만 온다. 신호·기술 설명을 만들지 않는다.
 */

/** 서서 하는 기술 중 가이드가 있는 것(누르기 3개는 서서 하는 대련 사다리에 맞지 않아 뺀다, 설계 1장) */
export const STANDING_GUIDE_IDS: string[] = GUIDE_FILE.guides
  .map((g) => g.techniqueId)
  .filter((id) => {
    const tech = byId(id);
    return tech !== undefined && groupOf(tech.category) === '메치기';
  });

export function hasStandingGuide(techniqueId: string): boolean {
  return STANDING_GUIDE_IDS.includes(techniqueId);
}

export function isHighSafety(techniqueId: string | undefined): boolean {
  return techniqueId !== undefined && GUIDE_SAFETY_LEVEL[techniqueId] === 'high';
}

/**
 * 「어떤 기술을?」 칩 순서(설계 2-5): 최근 4주 빠른 기록 태그(많은 순, 같으면 최근) → 입문(`isCore`) → 나머지.
 * 「걸어본 기술」(S3)은 U4에서 더한다.
 */
export function moveTechniqueOrder(sessions: Session[], today: DateString): string[] {
  const score = new Map<string, { n: number; last: string }>();
  sessions
    .filter((s) => s.date <= today && diffDays(s.date, today) <= 28)
    .forEach((s) =>
      s.techniqueIds.forEach((id) => {
        if (!hasStandingGuide(id)) return;
        const prev = score.get(id);
        score.set(id, { n: (prev?.n ?? 0) + 1, last: prev === undefined || s.date > prev.last ? s.date : prev.last });
      }),
    );
  const recent = [...score.entries()].sort(([, a], [, b]) => b.n - a.n || (a.last < b.last ? 1 : -1)).map(([id]) => id);
  const core = STANDING_GUIDE_IDS.filter((id) => byId(id)?.isCore === true && !recent.includes(id));
  const rest = STANDING_GUIDE_IDS.filter((id) => !recent.includes(id) && !core.includes(id));
  return [...recent, ...core, ...rest];
}

/**
 * 막기 칸 「어떤 기술이 올 때?」 칩 순서(설계 2-5): 최근 8주 회고에서 나를 넘긴 기술(많은 순) → 입문 메치기.
 * 넘어간 기록은 공격받을 때 계획의 회고에서 생긴다(U4).
 */
export function defendTechniqueOrder(plans: SparringPlan[], checks: PlanCheck[], today: DateString): string[] {
  const core = CORE_TECHNIQUES.filter((t) => groupOf(t.category) === '메치기').map((t) => t.id);
  return [...new Set([...thrownByOrder(plans, checks, today), ...core])];
}

/** 「언제?」 칩: 그 기술의 `triggers[]` 전부. 가이드가 없으면 빈 배열(지어내지 않는다). */
export function triggerParts(techniqueId: string | undefined): PlanPart[] {
  const guide = techniqueId !== undefined ? guideFor(techniqueId) : undefined;
  if (guide === undefined || techniqueId === undefined) return [];
  return guide.triggers.map((t, index) => ({
    text: t.phrase,
    origin: { kind: 'guide', techniqueId, field: 'trigger', index, sourceIds: t.sourceIds },
  }));
}

/** 힘 줄 곳(문장 밖). 나오는발차기처럼 cue가 null이면 없다. */
export function cuePart(techniqueId: string | undefined): PlanPart | undefined {
  const guide = techniqueId !== undefined ? guideFor(techniqueId) : undefined;
  if (guide?.cue == null || techniqueId === undefined) return undefined;
  return {
    text: guide.cue.phrase,
    origin: { kind: 'guide', techniqueId, field: 'cue', index: 0, sourceIds: guide.cue.sourceIds },
  };
}

/** 「막히면 무엇으로?」 칩: 허용 목록 3쌍만(설계 Q6) */
export function followChoices(techniqueId: string | undefined): Array<{ to: string; origin: PartOrigin }> {
  return chainsFrom(techniqueId);
}

/** 출처 줄(설계 5-3) */
export function originLine(origin: PartOrigin | undefined): string | null {
  if (origin === undefined) return null;
  switch (origin.kind) {
    case 'guide': {
      const source = origin.sourceIds[0] !== undefined ? sourceById(origin.sourceIds[0]) : undefined;
      return source !== undefined ? `출처 · ${sourceShortName(source)}` : null;
    }
    case 'mine':
      return '내가 쓴 말';
    case 'record':
      return origin.sessionIds.length > 0 ? `내 기록에서 · ${origin.sessionIds.length}번` : '내 기록에서';
    case 'card':
      return '내 상황 카드에서';
    case 'instructor':
      return '사범님 지도';
    case 'preset':
      return null;
  }
}

const GRIP_Q = /잡았을|잡아요|어떻게 잡/;
const CHAIN_Q = /막히면|막혔을|이어 [가갈]|이어가/;

function guideQuestions(techniqueId: string | undefined, pattern: RegExp): string[] {
  const guide = techniqueId !== undefined ? guideFor(techniqueId) : undefined;
  return guide === undefined ? [] : guide.askInstructor.filter((q) => pattern.test(q));
}

/**
 * 계획과 함께 담기는 질문(설계 2-6). 가이드에 같은 뜻의 질문이 있으면 원문 그대로(origin guide),
 * 없을 때만 앱 질문 틀(template)을 쓴다. 질문은 설명이 아니라서 틀을 써도 원칙에 어긋나지 않는다.
 * 안전 high 기술은 가이드의 안전 질문을 함께 담는다(사용자 확정 3: 막지 않고 경고 + 질문).
 */
export function questionsForPlan(content: PlanContent): PlanQuestionDraft[] {
  if (content.kind !== 'moment' || content.moment === undefined) return [];
  const moment: Moment = content.moment;
  const tech = content.techniqueId !== undefined ? byId(content.techniqueId) : undefined;
  const name = tech?.ko ?? content.techniqueId ?? '';
  const out: PlanQuestionDraft[] = [];
  const add = (text: string, origin: PlanQuestionDraft['origin'], techniqueId = content.techniqueId) =>
    out.push({ text, origin, techniqueId, moment });

  switch (moment) {
    case 'grip':
      add('저는 소매와 깃 중 무엇을 먼저 잡는 게 좋아요?', 'template', undefined);
      break;
    case 'move':
      if (
        content.techniqueId !== undefined &&
        (content.shape === 'simple' || content.trigger?.origin.kind !== 'guide')
      ) {
        const fromGuide = guideQuestions(content.techniqueId, /언제|순간/)[0];
        if (fromGuide !== undefined) add(fromGuide, 'guide');
        else add(`${withJosa(name, '는')} 대련에서 언제 걸면 잘 들어가요?`, 'template');
      }
      break;
    case 'chain':
      if (content.shape === 'ask' && content.techniqueId !== undefined) {
        const fromGuide = guideQuestions(content.techniqueId, CHAIN_Q)[0];
        if (fromGuide !== undefined) add(fromGuide, 'guide');
        else add(`${withJosa(name, '가')} 막혔을 때 이어 갈 기술은 뭐가 좋아요?`, 'template');
      }
      break;
    case 'defend':
      if (content.shape === 'ask' && content.techniqueId !== undefined) {
        add(`${withJosa(name, '가')} 들어올 때 어떻게 막아요?`, 'template');
      }
      break;
  }

  // 잡기 머리를 붙인 move는 그 기술의 「잡았을 때」 가이드 질문을 더한다(그립은 모든 가이드에서 출처 없음).
  if (moment === 'move' && content.hasGripHead === true) {
    const grip = guideQuestions(content.techniqueId, GRIP_Q)[0];
    if (grip !== undefined) add(grip, 'guide');
  }

  // 안전 high: 내가 거는 기술(move·chain의 두 기술)
  const own =
    moment === 'defend' ? [] : [content.techniqueId, moment === 'chain' ? content.followTechniqueId : undefined];
  own.forEach((id) => {
    if (!isHighSafety(id) || id === undefined) return;
    guideFor(id)
      ?.askInstructor.filter((q) => classifyQuestion(q) === 'safety')
      .forEach((q) => add(q, 'guide', id));
  });

  return out.filter((q, i) => out.findIndex((o) => o.text === q.text && o.techniqueId === q.techniqueId) === i);
}

/**
 * 칸을 고친 뒤 재료에 맞춰 나머지 칸을 맞춘다(기술을 바꾸면 신호가 그 기술의 것으로, 신호가 1개면 자동 선택,
 * 가이드 없는 기술이면 「신호 없이」, 힘 줄 곳은 그 기술의 cue). 계획 만들기와 회고 R4가 같이 쓴다.
 */
export function settlePlan(content: PlanContent): PlanContent {
  const next: PlanContent = { ...content };
  if (next.moment === 'move' && next.techniqueId !== undefined) {
    next.cue = cuePart(next.techniqueId);
    const triggers = triggerParts(next.techniqueId);
    if (triggers.length === 0) {
      // 가이드 없는 기술: 「신호 없이 걸어 보기」가 기본(설계 3-3). 내가 쓴 신호가 있으면 그대로.
      if (next.trigger?.origin.kind !== 'mine') {
        next.shape = 'simple';
        next.trigger = undefined;
      }
    } else if (next.trigger?.origin.kind === 'guide' && next.trigger.origin.techniqueId !== next.techniqueId) {
      next.trigger = undefined;
    }
    if (next.shape === 'full' && next.trigger === undefined && triggers.length === 1) next.trigger = triggers[0];
  }
  if (next.moment === 'chain' || next.moment === 'defend') {
    next.cue = next.moment === 'chain' ? cuePart(next.techniqueId) : undefined;
  }
  return next;
}
