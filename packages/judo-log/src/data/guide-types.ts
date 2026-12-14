/**
 * 기술별 실용 가이드의 타입. 원본은 `docs/content/technique-guides.json`이고 형식 설명은
 * `docs/content/technique-guides.md` 0장에 있다. 이 파일은 그 형식을 그대로 옮긴 것이다.
 *
 * 「표준 설명은 지어내지 않는다」(HANDOFF 4장): 화면은 이 문장들을 고치거나 채우지 않는다.
 * 표시용으로 줄이는 것(앞의 「1단계:」 떼기 등)만 한다.
 */

/** 웹 페이지·문서. 공개 자료다. */
export interface PublicSource {
  id: string;
  kind: 'web' | 'document';
  title: string;
  publisher: string;
  url: string;
  /** 실제로 열어 본 날 'YYYY-MM-DD' */
  accessed: string;
}

/**
 * 사범님 지도. 공개 자료와 구분해 보여 준다(기획서 「새 기능 5」 2026-12-06 결정).
 * 지금은 0개다. 「사범님께 물을 것」에 답을 적는 기능이 이 출처를 만든다(설계만, 이번 범위 밖).
 */
export interface InstructorSource {
  id: string;
  kind: 'instructor';
  /** 익명 가능한 지칭. 예: 「○○도장 사범님」 */
  instructor: string;
  dojo?: string;
  /** 'YYYY-MM-DD' */
  date: string;
  /** 들은 말 원문 */
  note: string;
}

export type GuideSource = PublicSource | InstructorSource;

export interface Sourced {
  sourceIds: string[];
}

export interface GuideSafety extends Sourced {
  /** high면 기술 상세 맨 위에 받는 쪽 단계를 먼저 보여 준다. */
  level: 'high' | 'normal';
  forUke: string[];
  forTori: string[];
}

export interface GuideEntry extends Sourced {
  /** 무너뜨리기 방향. 누르기 기술은 null */
  kuzushi: string | null;
  steps: string[];
  keyPoints: string[];
}

export interface GuideCue extends Sourced {
  phrase: string;
  detail: string;
}

export interface GuideTrigger extends Sourced {
  phrase: string;
  detail: string;
}

export interface GuideSituation extends Sourced {
  when: string;
  /** 출처가 까닭을 가르치는 문장으로 말하지 않으면 빈 글(화면에서 감춘다) */
  why: string;
}

export interface GuideCombination extends Sourced {
  /** 연결의 다른 쪽 기술 */
  toTechniqueId: string;
  /** 'to' = 이 기술 → toTechniqueId, 'from' = toTechniqueId → 이 기술 */
  direction: 'to' | 'from';
  name: string;
  how: string;
}

export interface GuideCounter extends Sourced {
  /** DB에 없는 되치기는 null */
  byTechniqueId: string | null;
  name: string;
  /** 피하는 법. 출처가 없으면 빈 글(화면에서 감추고 그 칸의 사범님 질문이 대신한다) */
  howToAvoid: string;
}

export interface GuideMistake extends Sourced {
  mistake: string;
  fix: string;
}

export interface GuideDrill extends Sourced {
  name: string;
  how: string;
  where: '집' | '도장';
  safety: string;
}

export interface TechniqueGuide {
  techniqueId: string;
  summary: string;
  /** 한눈에 한 줄(스펙 7-2). summary 첫 문장에서 어절만 뺀 것. 형식은 .md 0장 */
  glance: string;
  safety: GuideSafety;
  entry: GuideEntry;
  cue: GuideCue | null;
  triggers: GuideTrigger[];
  situations: GuideSituation[];
  combinations: GuideCombination[];
  counters: GuideCounter[];
  mistakes: GuideMistake[];
  soloDrills: GuideDrill[];
  askInstructor: string[];
  gaps: string[];
  status: string;
}

export interface GuideFile {
  meta: { version: number; round: string; accessed: string; conventions: string[] };
  sources: GuideSource[];
  guides: TechniqueGuide[];
}

/**
 * 상세 화면의 가이드 칸. 이 순서대로 보인다(안전 → 들어가는 법 → 실전 상황 → 연결 → 되치기 → 흔한 실수 → 혼자 하는 연습).
 * 사범님께 물을 질문도 이 칸 중 하나에 붙는다(`classifyQuestion`).
 */
export type GuideSectionKey = 'safety' | 'entry' | 'situations' | 'combinations' | 'counters' | 'mistakes' | 'solo';

export const GUIDE_SECTION_ORDER: GuideSectionKey[] = [
  'safety',
  'entry',
  'situations',
  'combinations',
  'counters',
  'mistakes',
  'solo',
];

export const GUIDE_SECTION_LABEL: Record<GuideSectionKey, string> = {
  safety: '안전',
  entry: '들어가는 법',
  situations: '실전 상황 · 신호',
  combinations: '연결',
  counters: '되치기',
  mistakes: '흔한 실수',
  solo: '혼자 하는 연습',
};
