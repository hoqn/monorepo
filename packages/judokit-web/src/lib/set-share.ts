/**
 * 연결 세트 공유 링크(웹). 앱의 `judoapp://import-set?name=...&ids=a,b,c` 약속과 같은 규칙을 웹에서 쓴다.
 * 앱 lib/playlist-share.ts를 그대로 들이지 않는 것은 그 파일이 저장소(AsyncStorage)를 불러와서다.
 * 값(12개, 30자, 기본 이름)은 앱 lib/storage.ts · playlist-share.ts와 같고 tests/set-share.test.ts가 맞춰 본다.
 */
import { byId } from '@/data/techniques';

export const APP_SCHEME = 'judoapp';
export const MAX_SET_ITEMS = 12;
export const MAX_SET_NAME_LENGTH = 30;
export const DEFAULT_SET_NAME = '공유받은 연결 세트';

export interface SharedSet {
  name: string;
  techniqueIds: string[];
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** 공백을 한 칸으로 줄이고 다듬은 이름(최대 30자). 비면 빈 문자열 */
export function cleanSetName(raw: string): string {
  return [...raw.replace(/\s+/g, ' ').trim()].slice(0, MAX_SET_NAME_LENGTH).join('').trim();
}

/** 도감에 있는 기술 id만, 중복 없이, 최대 12개(원래 순서) */
export function cleanSetIds(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const id = raw.trim();
    if (!id || seen.has(id) || !byId(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_SET_ITEMS) break;
  }
  return out;
}

/**
 * `?name=...&ids=a,b,c`를 세트로. URLSearchParams가 한 번 풀어 주므로 남은 `%xx`만 조심스럽게 한 번 더 푼다.
 * 남는 기술이 없으면 null.
 */
export function parseSetShareParams(params: URLSearchParams): SharedSet | null {
  const idsText = safeDecode(params.get('ids') ?? '');
  const techniqueIds = cleanSetIds(idsText.split(','));
  if (techniqueIds.length === 0) return null;
  const rawName = params.get('name') ?? '';
  const decoded = /%[0-9A-Fa-f]{2}/.test(rawName) ? safeDecode(rawName) : rawName;
  return { name: cleanSetName(decoded) || DEFAULT_SET_NAME, techniqueIds };
}

function query(name: string, techniqueIds: readonly string[]): string {
  const n = cleanSetName(name) || DEFAULT_SET_NAME;
  return `name=${encodeURIComponent(n)}&ids=${cleanSetIds(techniqueIds).join(',')}`;
}

/** 앱으로 여는 링크: `judoapp://import-set?name=...&ids=...` */
export function buildAppDeepLink(name: string, techniqueIds: readonly string[]): string {
  return `${APP_SCHEME}://import-set?${query(name, techniqueIds)}`;
}

/** 앱 없이 여는 웹 링크: `/set/?name=...&ids=...` */
export function buildWebSetUrl(name: string, techniqueIds: readonly string[]): string {
  return `/set/?${query(name, techniqueIds)}`;
}
