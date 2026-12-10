/**
 * 기술별 실용 가이드(앱 쪽 모듈). 원본은 `docs/content/technique-guides.json` 하나다.
 * 내용을 고치려면 원본 JSON(과 같은 폴더의 .md 정식본)을 고친다. 이 파일은 타입을 입히고
 * 화면이 쓰기 좋게 찾아 주기만 한다. 형식 검사는 `__tests__/technique-guides.test.ts`가 맡는다.
 *
 * 상세 화면에서만 쓰므로 이 모듈은 `screens/Guide.tsx`와 함께 지연 로딩된다(첫 화면 번들에 안 들어간다).
 * 그래서 다른 화면(이번 주 등)이 필요한 작은 정보는 이 모듈이 아니라 `guide-index.ts`에 둔다.
 */
import raw from '../../docs/content/technique-guides.json';
import type { GuideFile, GuideSectionKey, GuideSource, TechniqueGuide } from './guide-types';

export const GUIDE_FILE = raw as GuideFile;

const BY_ID = new Map<string, TechniqueGuide>(GUIDE_FILE.guides.map((g) => [g.techniqueId, g]));
const SOURCE_BY_ID = new Map<string, GuideSource>(GUIDE_FILE.sources.map((s) => [s.id, s]));

export function guideFor(techniqueId: string): TechniqueGuide | undefined {
  return BY_ID.get(techniqueId);
}

export function sourceById(id: string): GuideSource | undefined {
  return SOURCE_BY_ID.get(id);
}

/**
 * 여러 항목의 출처를 겹치지 않게 모은다. 사범님 지도를 공개 자료보다 앞에 둔다
 * (사범님 말이 앱 설명보다 우선이라는 기획서 원칙).
 */
export function collectSources(ids: string[]): GuideSource[] {
  const list = [...new Set(ids)].map(sourceById).filter((s): s is GuideSource => s !== undefined);
  return [...list.filter((s) => s.kind === 'instructor'), ...list.filter((s) => s.kind !== 'instructor')];
}

/**
 * 출처를 항목 옆에 짧게 붙일 때 쓰는 이름. 출처 ID 앞머리로 고른다.
 * 앞머리가 표에 없으면 발행처 원문을 그대로 쓴다(지어내지 않는다).
 */
const SHORT_BY_PREFIX: Array<[string, string]> = [
  ['kodokan-', '강도관'],
  ['ijf-', '국제유도연맹'],
  ['ajjf-', '전일본유도연맹'],
  ['mext-', '일본 문부과학성'],
  ['jsa-', '일본 스포츠청'],
  ['iwate-', '이와테현 연수 자료'],
  ['tokyo-boe-', '도쿄도 교육위원회'],
  ['bja-', '영국유도협회'],
  ['mju-', '명지대 강의계획서'],
  ['deguchi-2013', '데구치 외 2013'],
  ['deguchi-2014', '데구치 외 2014'],
  ['imamura-2006', '이마무라 외 2006'],
  ['lee-2008', '이영철 외 2008'],
];

export function sourceShortName(source: GuideSource): string {
  if (source.kind === 'instructor') return source.instructor;
  const hit = SHORT_BY_PREFIX.find(([prefix]) => source.id.startsWith(prefix));
  return hit !== undefined ? hit[1] : source.publisher;
}

/**
 * 받는 쪽 안전 항목 중 「1단계: …」처럼 단계로 시작하는 것. high 기술의 맨 위 카드는 단계를 번호 목록으로,
 * 나머지 주의는 그 아래에 둔다. 문장은 그대로 두고 앞의 「N단계:」만 번호로 바꿔 보여 준다.
 */
const STAGE = /^(\d+)단계:\s*/;

export function splitUkeStages(forUke: string[]): { stages: string[]; notes: string[] } {
  return {
    stages: forUke.filter((s) => STAGE.test(s)).map((s) => s.replace(STAGE, '')),
    notes: forUke.filter((s) => !STAGE.test(s)),
  };
}

/**
 * 사범님께 물을 질문을 가이드의 어느 칸 옆에 둘지. 질문 문장은 그대로 두고 자리만 고른다.
 * 앞의 규칙이 먼저 이긴다(「집에서 … 되치기」는 혼자 하는 연습).
 */
const QUESTION_RULES: Array<[GuideSectionKey, RegExp]> = [
  ['safety', /배워도 되는|낙법|단계까지/],
  ['solo', /집에서|혼자/],
  ['mistakes', /실수/],
  ['counters', /되치|되받아|되던지|받아치|반격|버텨요|따라가요|막아요/],
  ['combinations', /이어 [가갈]|이어가|옮기는|굳히기로 갈|막히면|막혔을/],
  ['situations', /언제|순간|잡았을|어떻게 잡/],
];

export function classifyQuestion(question: string): GuideSectionKey {
  const hit = QUESTION_RULES.find(([, pattern]) => pattern.test(question));
  return hit !== undefined ? hit[0] : 'entry';
}

/** 칸마다 질문을 나눈다. */
export function questionsBySection(guide: TechniqueGuide): Record<GuideSectionKey, string[]> {
  const out: Record<GuideSectionKey, string[]> = {
    safety: [],
    entry: [],
    situations: [],
    combinations: [],
    counters: [],
    mistakes: [],
    solo: [],
  };
  guide.askInstructor.forEach((q) => out[classifyQuestion(q)].push(q));
  return out;
}

/** 가이드 칸이 비었는지. 비어도 숨기지 않고 「아직 확인된 자료가 없어요」를 둔다. */
export function isSectionEmpty(guide: TechniqueGuide, key: GuideSectionKey): boolean {
  switch (key) {
    case 'safety':
      return guide.safety.forUke.length + guide.safety.forTori.length === 0;
    case 'entry':
      return guide.entry.steps.length + guide.entry.keyPoints.length === 0 && guide.cue === null;
    case 'situations':
      return guide.situations.length + guide.triggers.length === 0;
    case 'combinations':
      return guide.combinations.length === 0;
    case 'counters':
      return guide.counters.length === 0;
    case 'mistakes':
      return guide.mistakes.length === 0;
    case 'solo':
      return guide.soloDrills.length === 0;
  }
}
