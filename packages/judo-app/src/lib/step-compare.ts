import type { Technique } from '@/types';
import { byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { CONFUSABLES, type ConfusableDifference } from '@/data/confusables';

export interface StepCompareRow {
  label: string;
  aText: string | null;
  bText: string | null;
}

const STEP_LABELS = ['무너뜨리기', '짓기', '걸기'] as const;

function stripPrefix(step: string, label: string): string {
  return step.startsWith(`${label}:`) ? step.slice(label.length + 1).trim() : step;
}

/** 두 기술의 단계를 무너뜨리기·짓기·걸기 또는 순서대로 나란히 맞춘다. */
export function buildStepCompareRows(a: Technique, b: Technique): StepCompareRow[] {
  const ga = guideFor(a.id);
  const gb = guideFor(b.id);
  const aSteps = ga?.entry.steps ?? a.steps;
  const bSteps = gb?.entry.steps ?? b.steps;

  const hasLabeled =
    Boolean(ga?.entry.kuzushi || gb?.entry.kuzushi) ||
    STEP_LABELS.some((label) => [...aSteps, ...bSteps].some((s) => s.startsWith(label)));

  if (hasLabeled) {
    const rows: StepCompareRow[] = [];
    if (ga?.entry.kuzushi || gb?.entry.kuzushi) {
      rows.push({
        label: '무너뜨리기 방향',
        aText: ga?.entry.kuzushi ?? null,
        bText: gb?.entry.kuzushi ?? null,
      });
    }
    for (const label of STEP_LABELS) {
      const aMatch = aSteps.find((s) => s.startsWith(label));
      const bMatch = bSteps.find((s) => s.startsWith(label));
      if (aMatch || bMatch) {
        rows.push({
          label,
          aText: aMatch ? stripPrefix(aMatch, label) : null,
          bText: bMatch ? stripPrefix(bMatch, label) : null,
        });
      }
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
