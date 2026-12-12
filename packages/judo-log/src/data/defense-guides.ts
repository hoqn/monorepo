/**
 * 「공격받을 때」 방어 가이드(앱 쪽 모듈). 원본은 `docs/content/defense-guides.json` 하나이고 내용은 거기서만 고친다.
 * 계획 만들기·다음 계획 화면만 쓰므로 그 화면들과 함께 지연 로딩된다(첫 화면 번들에 넣지 말 것).
 * 첫 화면이 필요한 것(기본 대응)은 `defense-index.ts`에 따로 적었다.
 */
import raw from '../../docs/content/defense-guides.json';
import type { DefenseFile, DefenseGuide } from './defense-types';
import type { GuideSource } from './guide-types';
import { sourceById } from './technique-guides';

export const DEFENSE_FILE = raw as unknown as DefenseFile;

const BY_ID = new Map<string, DefenseGuide>(DEFENSE_FILE.guides.map((g) => [g.techniqueId, g]));
const OWN_SOURCES = new Map<string, GuideSource>(DEFENSE_FILE.sources.map((s) => [s.id, s]));

/** 상대가 이 기술을 걸 때의 방어 가이드 */
export function defenseFor(techniqueId: string | undefined): DefenseGuide | undefined {
  return techniqueId === undefined ? undefined : BY_ID.get(techniqueId);
}

/** 이 파일의 새 출처와, 다시 쓴 기존 가이드 출처를 함께 찾는다 */
export function defenseSources(ids: string[]): GuideSource[] {
  return [...new Set(ids)].flatMap((id) => {
    const source = OWN_SOURCES.get(id) ?? sourceById(id);
    return source === undefined ? [] : [source];
  });
}

export type DefenseQuestionKind = 'safety' | 'signal' | 'counter' | 'evade';

const QUESTION_RULES: Array<[DefenseQuestionKind, RegExp]> = [
  ['counter', /되치/],
  ['safety', /받아도 되는|낙법|안전/],
  ['signal', /낌새|알아채|알아챌/],
];

/** 사범님께 물을 질문이 무엇에 대한 것인지. 문장은 그대로 두고 고르기만 한다. 결과는 테스트로 고정한다. */
export function classifyDefenseQuestion(question: string): DefenseQuestionKind {
  return QUESTION_RULES.find(([, pattern]) => pattern.test(question))?.[0] ?? 'evade';
}
