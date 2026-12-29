import { GUIDE_FILE } from '../data/technique-guides';
import { byId } from '../data/techniques';
import { hideHanjaInParens } from './glance';

/**
 * 연결 세트 「이어서 걸기 좋은 기술」 추천. 순수 함수.
 *
 * 「지어내지 않는다」: 추천은 `technique-guides.json`의 검증된 `combinations` 간선에서만 나온다.
 * 간선 방향은 데이터 스키마 그대로 읽는다. 가이드 G의 연결 c에 대해
 * - `c.direction === 'to'`   → G → c.toTechniqueId
 * - `c.direction === 'from'` → c.toTechniqueId → G
 * 같은 연결이 양쪽 가이드에 거울처럼 실려 있을 수 있어 기술 id로 중복을 지운다.
 * 간선이 하나도 없으면 빈 배열(채워 넣지 않는다). 시합 금지 기술(`isForbidden`)은 권하지 않는다.
 */
export interface ComboSuggestion {
  techniqueId: string;
  /** 추천을 만든, 세트 안의 기술 */
  fromTechniqueId: string;
  /** 가이드 원문 설명(괄호 속 한자·가나만 숨김) */
  how: string;
  /** 'next' = 마지막 기술에서 이어지는 연결, 'link' = 그 밖의 검증 연결 */
  relation: 'next' | 'link';
}

interface Edge {
  from: string;
  to: string;
  how: string;
}

let edgesCache: Edge[] | null = null;

/** 모든 검증 연결을 「from → to」 방향으로 정규화한 목록 (가이드 순서 유지) */
function allEdges(): Edge[] {
  if (edgesCache) return edgesCache;
  const edges: Edge[] = [];
  for (const g of GUIDE_FILE.guides) {
    for (const c of g.combinations) {
      if (c.direction === 'to') edges.push({ from: g.techniqueId, to: c.toTechniqueId, how: c.how });
      else if (c.direction === 'from')
        edges.push({ from: c.toTechniqueId, to: g.techniqueId, how: c.how });
    }
  }
  edgesCache = edges;
  return edges;
}

export function suggestNextForPlaylist(
  techniqueIds: readonly string[],
  limit = 4,
): ComboSuggestion[] {
  if (techniqueIds.length === 0 || limit <= 0) return [];
  const existing = new Set(techniqueIds);
  const seen = new Set<string>();
  const out: ComboSuggestion[] = [];
  const edges = allEdges();

  const push = (
    techniqueId: string,
    fromTechniqueId: string,
    how: string,
    relation: ComboSuggestion['relation'],
  ) => {
    if (out.length >= limit) return;
    if (existing.has(techniqueId) || seen.has(techniqueId)) return;
    const tech = byId(techniqueId);
    // 시합 금지 기술은 찾아 열 수는 있어도 연결로 권하지 않는다
    if (!tech || tech.isForbidden) return;
    seen.add(techniqueId);
    out.push({ techniqueId, fromTechniqueId, how: hideHanjaInParens(how), relation });
  };

  const lastId = techniqueIds[techniqueIds.length - 1];

  // 1) 마지막 기술 → 다음 기술
  for (const e of edges) if (e.from === lastId) push(e.to, lastId, e.how, 'next');

  // 2) 마지막 기술로 들어오는 검증 연결
  for (const e of edges) if (e.to === lastId) push(e.from, lastId, e.how, 'link');

  // 3) 앞쪽 기술들(뒤에서부터)에서 이어지는 검증 연결
  for (let i = techniqueIds.length - 2; i >= 0 && out.length < limit; i--) {
    const anchor = techniqueIds[i];
    for (const e of edges) if (e.from === anchor) push(e.to, anchor, e.how, 'link');
  }

  return out;
}
