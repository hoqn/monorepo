/**
 * 헷갈리는 기술 두 개를 맞대는 페이지의 표시 모델. 차이 문장·단계 표는 앱 lib/step-compare 그대로,
 * 출처 주소와 PDF 쪽은 앱 lib/source-links 그대로 쓴다(글을 고치지 않고 괄호 속 한자만 숨긴다).
 */
import { CONFUSABLES } from '@/data/confusables';
import { byId } from '@/data/techniques';
import { hideHanjaInParens } from '@/lib/glance';
import { resolveSources } from '@/lib/source-links';
import { buildStepCompareRows, pairDifferencesFor } from '@/lib/step-compare';
import type { Technique } from '@/types';

export interface ComparePair {
  slug: string;
  a: Technique;
  b: Technique;
}

export const comparePath = (slug: string) => `/compare/${slug}/`;

/** 묶음마다 순서 없는 짝 전부(묶음 순서대로 앞 기술이 a) */
export function pairsOf(ids: readonly string[]): ComparePair[] {
  const out: ComparePair[] = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = byId(ids[i] as string);
      const b = byId(ids[j] as string);
      if (a && b) out.push({ slug: `${a.id}-vs-${b.id}`, a, b });
    }
  }
  return out;
}

export const ALL_COMPARE_PAIRS: readonly ComparePair[] = CONFUSABLES.flatMap((g) => pairsOf(g.ids));

export interface CompareSource {
  title: string;
  publisher: string;
  url: string;
  pageLabel?: string;
}

export interface CompareView {
  pair: ComparePair;
  differences: { text: string; sources: CompareSource[] }[];
  ask: string | null;
  rows: { label: string; aText: string | null; bText: string | null }[];
}

export function buildCompare(pair: ComparePair): CompareView {
  const { differences, ask } = pairDifferencesFor(pair.a.id, pair.b.id);
  return {
    pair,
    differences: differences.map((d) => ({
      text: hideHanjaInParens(d.text),
      // 쪽은 그 차이 문장을 가져온 가이드(techniqueId)에서 확인한 것만
      sources: resolveSources(d.sourceIds, { techniqueId: d.techniqueId }).map((r) => ({
        title: r.title,
        publisher: r.publisher,
        url: r.url,
        ...(r.pageLabel ? { pageLabel: r.pageLabel } : {}),
      })),
    })),
    ask: ask ?? null,
    rows: buildStepCompareRows(pair.a, pair.b).map((r) => ({
      label: r.label,
      aText: r.aText === null ? null : hideHanjaInParens(r.aText),
      bText: r.bText === null ? null : hideHanjaInParens(r.bText),
    })),
  };
}
