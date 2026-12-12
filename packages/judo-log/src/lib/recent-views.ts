/**
 * 「최근 본 기술」(스펙 7-1). 상세를 연 기술 ID를 최근이 앞에 오게 쌓는다.
 * 같은 기술은 앞으로 옮기고, 최대 `RECENT_VIEWS_MAX`개만 남긴다. 기술 화면은 앞에서 `RECENT_VIEWS_SHOWN`개만 보인다.
 * 기록(내 기술)과는 다르다. 찾아본 것만 센다.
 */
export const RECENT_VIEWS_MAX = 6;
export const RECENT_VIEWS_SHOWN = 4;

export function pushRecentView(list: readonly string[] | undefined, id: string): string[] {
  return [id, ...(list ?? []).filter((v) => v !== id)].slice(0, RECENT_VIEWS_MAX);
}

/** 저장값 복구. 배열이 아니면 키 없음(undefined), 문자열만, 겹친 것은 앞의 것만, 최대 개수까지 */
export function sanitizeRecentViews(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of value) {
    if (typeof v !== 'string' || v === '' || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out.slice(0, RECENT_VIEWS_MAX);
}
