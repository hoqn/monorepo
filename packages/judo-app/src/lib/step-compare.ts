import type { Technique } from '@/types';
import { byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { CONFUSABLES, type ConfusableDifference } from '@/data/confusables';

export interface StepCompareRow {
  label: string;
  aText: string | null;
  bText: string | null;
}

const STEP_LABELS = ['무너뜨리기', '짓기', '걸기', '마무리'] as const;
type StepLabel = (typeof STEP_LABELS)[number];

/** 앞머리말(`무너뜨리기(구즈시):`, `짓기(쓰쿠리) 1:`, `걸기(가케):`, `마무리:`)을 떼어낸다. 콜론이 없는 일반 문장은 건드리지 않는다. */
const STAGE_PREFIX_RE = /^[^:]{1,16}:\s*/;

function stageOf(step: string): StepLabel | null {
  for (const label of STEP_LABELS) {
    if (step.startsWith(label)) return label;
  }
  return null;
}

function stripStagePrefix(step: string): string {
  return STAGE_PREFIX_RE.test(step) ? step.replace(STAGE_PREFIX_RE, '').trim() : step.trim();
}

/** 두 기술의 단계를 무너뜨리기·짓기·걸기·마무리 또는 순서대로 나란히 맞춘다. */
export function buildStepCompareRows(a: Technique, b: Technique): StepCompareRow[] {
  const ga = guideFor(a.id);
  const gb = guideFor(b.id);
  const aSteps = ga?.entry.steps ?? a.steps;
  const bSteps = gb?.entry.steps ?? b.steps;

  const aHasStages = aSteps.some((s) => stageOf(s) !== null);
  const bHasStages = bSteps.some((s) => stageOf(s) !== null);

  // 한쪽만 단계 머리말이 있고 다른 쪽에 비어 있지 않은 일반 단계(예: 메치기 vs 굳히기)가 있으면
  // 순서대로 대조해 어느 쪽 단계도 누락하지 않는다.
  const useStageAlignment =
    (aHasStages && bHasStages) ||
    (aHasStages && bSteps.length === 0) ||
    (bHasStages && aSteps.length === 0) ||
    (aSteps.length === 0 && bSteps.length === 0 && Boolean(ga?.entry.kuzushi || gb?.entry.kuzushi));

  if (useStageAlignment) {
    const rows: StepCompareRow[] = [];
    if (ga?.entry.kuzushi || gb?.entry.kuzushi) {
      rows.push({
        label: '무너뜨리기 방향',
        aText: ga?.entry.kuzushi ?? null,
        bText: gb?.entry.kuzushi ?? null,
      });
    }
    for (const label of STEP_LABELS) {
      const aMatches = aSteps.filter((s) => stageOf(s) === label).map(stripStagePrefix);
      const bMatches = bSteps.filter((s) => stageOf(s) === label).map(stripStagePrefix);
      const count = Math.max(aMatches.length, bMatches.length);
      if (count === 0) continue;
      if (count === 1) {
        rows.push({
          label,
          aText: aMatches[0] ?? null,
          bText: bMatches[0] ?? null,
        });
      } else {
        for (let i = 0; i < count; i += 1) {
          rows.push({
            label: `${label} ${i + 1}`,
            aText: aMatches[i] ?? null,
            bText: bMatches[i] ?? null,
          });
        }
      }
    }
    const aUnlabeled = aSteps.filter((s) => stageOf(s) === null);
    const bUnlabeled = bSteps.filter((s) => stageOf(s) === null);
    const otherCount = Math.max(aUnlabeled.length, bUnlabeled.length);
    for (let i = 0; i < otherCount; i += 1) {
      rows.push({
        label: otherCount === 1 ? '기타' : `기타 ${i + 1}`,
        aText: aUnlabeled[i] ?? null,
        bText: bUnlabeled[i] ?? null,
      });
    }
    if (rows.length > 0) return rows;
  }

  const maxLen = Math.max(aSteps.length, bSteps.length);
  return Array.from({ length: maxLen }, (_, idx) => ({
    label: `단계 ${idx + 1}`,
    aText: aSteps[idx] ?? null,
    bText: bSteps[idx] ?? null,
  }));
}

/** 주어진 기술 ID 목록이 포함된 헷갈리는 묶음의 차이 문장을 반환한다. */
export function sharedDifferencesFor(ids: string[]): {
  differences: ConfusableDifference[];
  ask?: string;
} {
  if (ids.length < 2) return { differences: [] };
  const match = CONFUSABLES.find((g) => ids.every((id) => g.ids.includes(id)));
  if (!match) return { differences: [] };
  if (ids.length === 2 && match.ids.length > 2) {
    const names = ids.map((id) => byId(id)?.ko).filter((n): n is string => Boolean(n));
    const sorted = [...match.differences].sort((x, y) => {
      const score = (text: string) => names.filter((n) => text.includes(n)).length;
      return score(y.text) - score(x.text);
    });
    return { differences: sorted, ask: match.ask };
  }
  return { differences: match.differences, ask: match.ask };
}

/**
 * 문장이 묶음 기술 중 어느 이름을 말하는지 고른다.
 * 긴 이름부터 지워 가며 찾아서 「한팔업어치기」 안의 「업어치기」를 따로 세지 않는다.
 * 「두손업어치기」처럼 묶음에 없는 더 긴 이름은 그 안의 짧은 이름(업어치기)으로 센다.
 */
export function namedTechniqueIds(text: string, groupIds: string[]): Set<string> {
  const named = new Set<string>();
  const entries = groupIds
    .map((id) => ({ id, ko: byId(id)?.ko }))
    .filter((e): e is { id: string; ko: string } => Boolean(e.ko))
    .sort((a, b) => b.ko.length - a.ko.length);
  let rest = text;
  for (const { id, ko } of entries) {
    if (rest.includes(ko)) {
      named.add(id);
      rest = rest.split(ko).join('\u0000');
    }
  }
  return named;
}

/**
 * 세 기술 이상 묶음에서 두 기술만 맞댈 때 보일 차이 문장.
 * 짝에 없는 묶음 기술을 말하는 문장은 빼되, 짝의 두 이름을 모두 말하면 남긴다.
 * 다 빠지면 묶음 문장을 모두 보인다(빈 칸보다 낫다).
 */
export function pairDifferencesFor(
  aId: string,
  bId: string,
): { differences: ConfusableDifference[]; ask?: string } {
  if (aId === bId) return { differences: [] };
  const match = CONFUSABLES.find((g) => g.ids.includes(aId) && g.ids.includes(bId));
  if (!match) return { differences: [] };
  const excluded = match.ids.filter((id) => id !== aId && id !== bId);
  if (excluded.length === 0) return { differences: match.differences, ask: match.ask };
  const kept = match.differences.filter((d) => {
    const named = namedTechniqueIds(d.text, match.ids);
    const namesExcluded = excluded.some((id) => named.has(id));
    if (!namesExcluded) return true;
    return named.has(aId) && named.has(bId);
  });
  return { differences: kept.length > 0 ? kept : match.differences, ask: match.ask };
}
