/**
 * 「공격받을 때」 방어 가이드의 타입. 원본은 `docs/content/defense-guides.json`, 형식 설명은 같은 폴더 .md 0장이다.
 * 이 가이드의 「나」는 **받는 쪽**이다. 거는 쪽 관점인 `guide-types.ts`와 이름이 같은 필드라도 뜻이 다를 수 있어 합치지 않는다.
 */
import type { PublicSource, Sourced } from './guide-types';

/**
 * - defender: 출처가 받는 쪽 관점에서 말한 것
 * - mirrored: 출처는 거는 쪽 조건만 말하고, 그것을 받는 쪽 모습으로 뒤집어 읽은 것. 「사범님 확인 전」을 달고 기본값으로 고르지 않는다
 */
export type DefenseBasis = 'defender' | 'mirrored';

/** evade 피하기 · block 막기 · posture 자세 · avoid 하지 말 것 */
export type DefenseKind = 'evade' | 'block' | 'posture' | 'avoid';

export interface DefensePrinciple extends Sourced {
  id: string;
  topic: string;
  rule: string;
  detail: string;
  /** 계획 문장 재료. 없는 원칙도 있다 */
  phrase: string | null;
  conflict: string | null;
  askInstructor: string[];
}

export interface DefenseSignal extends Sourced {
  signal: string;
  basis: DefenseBasis;
  detail: string;
}

export interface DefenseMove extends Sourced {
  kind: DefenseKind;
  how: string;
  caution: string | null;
}

/** 내가 그 방어를 했을 때 **상대가** 이어 거는 기술 */
export interface DefenseFollowUp extends Sourced {
  byTechniqueId: string | null;
  name: string;
  note: string;
}

/**
 * 방어에서 이어 **내가** 거는 되치기. `byTechniqueId`도 내가 거는 기술이다.
 * 기존 가이드의 `GuideCounter.byTechniqueId`(내 기술을 되치기하는 상대의 기술)와 방향이 반대다.
 */
export interface DefenseCounter extends Sourced {
  byTechniqueId: string | null;
  name: string;
  how: string;
  linkedGuide: { techniqueId: string; field: 'counters'; name: string } | null;
}

export interface DefenseSafety extends Sourced {
  /** **받는 쪽** 등급. 업어치기는 여기서 high, 기존 가이드(거는 쪽)에서 normal이다. 서로 덮어쓰지 않는다 */
  level: 'high' | 'normal';
  injuryPatterns: string[];
  /** 막기를 그만두고 낙법으로 받을 때 */
  ukemiWhen: string[];
  beginnerLimits: string[];
}

export interface DefenseTrigger extends Sourced {
  phrase: string;
  basis: DefenseBasis;
  detail: string;
}

export interface DefenseCue extends Sourced {
  phrase: string;
  kind: DefenseKind;
  detail: string;
}

export interface DefenseGuide {
  /** 상대가 거는 기술 */
  techniqueId: string;
  signals: DefenseSignal[];
  defenses: DefenseMove[];
  followUpsAgainstMe: DefenseFollowUp[];
  counters: DefenseCounter[];
  safety: DefenseSafety;
  defenseTriggers: DefenseTrigger[];
  defenseCue: DefenseCue | null;
  askInstructor: string[];
  gaps: string[];
  status: string;
}

export interface DefenseFile {
  /** 기존 가이드 출처에서 다시 쓴 ID */
  reusedSourceIds: string[];
  /** 이 파일에서 새로 쓴 출처 */
  sources: PublicSource[];
  common: DefensePrinciple[];
  guides: DefenseGuide[];
}
