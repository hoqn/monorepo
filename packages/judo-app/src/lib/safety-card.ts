import type { TechniqueGuide } from '../data/guide-types';
import { splitUkeStages } from '../data/technique-guides';
import type { Technique } from '../types';

/**
 * 기술 상세 맨 위 빨간 안전 카드(high 등급)의 순수 모델.
 *
 * 줄은 가이드 원문 그대로, 데이터 순서대로 고른다. 글 내용(한국어 낱말)을 보고 고르지 않는다.
 * - 꺾기·조르기: 받는 쪽 · 거는 쪽을 나눠 보인다.
 *   받는 쪽은 첫 줄 하나(가이드는 가장 급한 줄을 맨 앞에 둔다: 항복 신호, 금지 기술이면 금지 안내. data-integrity 테스트).
 *   거는 쪽은 데이터 순서로 「짧은 줄」(`CARD_SHORT_LINE_MAX`자 이하) 최대 2개, 짧은 줄이 없으면 첫 줄 하나.
 *   iPhone SE에서 카드가 동작 탭을 너무 밀어내지 않게 하려는 길이 규칙이다.
 * - 메치기: 지금처럼 받는 쪽 단계(없으면 받는 쪽 줄) 앞 3개. 거는 쪽은 모달에서 본다.
 * 「전체 보기」 줄(같은 `technique-info` 모달)은 꺾기·조르기엔 늘, 메치기엔 카드에 다 못 실은 줄이 있을 때 단다.
 */

export const CARD_SHORT_LINE_MAX = 50;
export const CARD_LINES_PER_SIDE = 2;
export const CARD_THROW_LINES = 3;

/**
 * 안전 안내에 나이·시합 제한 줄이 있는 기술. 손으로 읽고 고른 목록이다(화면은 글을 보고 판단하지 않는다).
 * - age: 몇 살·몇 학년 이하/이상을 콕 집은 줄(「중학생 이하 시합」 「고등학생 이상이 연습」 「12세 미만」 등)
 * - competition: 시합·심판 규정 줄(국제유도연맹·전일본유도연맹·영국유도협회 규정, 「심판 규정으로도 금지된 반칙」)
 * 「일본 학교에선 고등학교 단계에서 배워요」처럼 배우는 시기만 말하는 줄은 나이 제한으로 세지 않는다.
 * 가이드가 바뀌면 safety-card 테스트가 어긋남을 잡는다.
 */
export const SAFETY_LIMITS: Readonly<Record<string, { age: boolean; competition: boolean }>> = {
  'harai-goshi': { age: false, competition: true },
  'uchi-mata': { age: false, competition: true },
  'sode-tsurikomi-goshi': { age: true, competition: true },
  'ura-nage': { age: true, competition: true },
  'nami-juji-jime': { age: true, competition: true },
  'hadaka-jime': { age: true, competition: true },
  'okuri-eri-jime': { age: true, competition: true },
  'sankaku-jime': { age: true, competition: true },
  'ude-hishigi-juji-gatame': { age: true, competition: false },
  'ude-garami': { age: true, competition: false },
  'ashi-garami': { age: true, competition: true },
  'ude-hishigi-ude-gatame': { age: true, competition: true },
  'ude-hishigi-hiza-gatame': { age: true, competition: true },
  'ude-hishigi-waki-gatame': { age: true, competition: true },
  'ude-hishigi-hara-gatame': { age: true, competition: true },
  'ude-hishigi-ashi-gatame': { age: true, competition: true },
  'ude-hishigi-te-gatame': { age: true, competition: true },
  'ude-hishigi-sankaku-gatame': { age: true, competition: true },
};

export interface SafetyCardSide {
  label: '받는 쪽' | '거는 쪽';
  lines: string[];
}

export interface SafetyCardModel {
  /** 꺾기·조르기는 두 쪽, 메치기는 이름 없는 한 쪽 */
  sides: SafetyCardSide[];
  /** 메치기: 이름표 없이 보여 줄 받는 쪽 줄 */
  lines: string[];
  /** 카드에 못 실은 안내가 있으면 「전체 보기」 줄 글 */
  moreLabel: string | null;
}

export function isGrappleLock(tech: Pick<Technique, 'category'>): boolean {
  return tech.category === 'shime-waza' || tech.category === 'kansetsu-waza';
}

/** 받는 쪽: 첫 줄 하나 */
export function pickUkeLines(lines: readonly string[]): string[] {
  return lines.slice(0, 1);
}

/** 거는 쪽: 데이터 순서로 짧은 줄 최대 `CARD_LINES_PER_SIDE`개, 없으면 첫 줄 하나 */
export function pickToriLines(lines: readonly string[]): string[] {
  const short = lines.filter((line) => line.length <= CARD_SHORT_LINE_MAX).slice(0, CARD_LINES_PER_SIDE);
  return short.length > 0 ? short : lines.slice(0, 1);
}

export function moreLabelFor(techniqueId: string): string {
  const limits = SAFETY_LIMITS[techniqueId];
  if (limits?.age && limits.competition) return '나이 · 시합 제한까지 전체 보기';
  if (limits?.age) return '나이 제한까지 전체 보기';
  if (limits?.competition) return '시합 규정까지 전체 보기';
  return '안전 안내 전체 보기';
}

export function safetyCardModel(
  tech: Pick<Technique, 'id' | 'category'>,
  guide: Pick<TechniqueGuide, 'safety'> | undefined,
): SafetyCardModel | null {
  if (!guide || guide.safety.level !== 'high') return null;
  const { forUke, forTori } = guide.safety;

  if (isGrappleLock(tech)) {
    const sides: SafetyCardSide[] = [];
    const uke = pickUkeLines(forUke);
    const tori = pickToriLines(forTori);
    if (uke.length > 0) sides.push({ label: '받는 쪽', lines: uke });
    if (tori.length > 0) sides.push({ label: '거는 쪽', lines: tori });
    // 꺾기·조르기는 늘 「전체 보기」를 단다: 나이·시합 제한과 출처가 모달에 있다
    return { sides, lines: [], moreLabel: moreLabelFor(tech.id) };
  }

  const split = splitUkeStages(forUke);
  const source = split.stages.length > 0 ? split.stages : forUke;
  const lines = source.slice(0, CARD_THROW_LINES);
  // 단계만 보였으면 단계 아닌 받는 쪽 줄(split.notes)도 아직 남아 있다
  const shownFromUke = split.stages.length > 0 ? Math.min(split.stages.length, CARD_THROW_LINES) : lines.length;
  const hidden = forUke.length - shownFromUke + forTori.length;
  return { sides: [], lines, moreLabel: hidden > 0 ? moreLabelFor(tech.id) : null };
}
