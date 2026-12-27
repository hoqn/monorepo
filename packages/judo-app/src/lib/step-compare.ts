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
