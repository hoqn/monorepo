import { byId } from '@/data/techniques';
import { APP_NAME } from '@/lib/app-name';
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLIST_NAME_LENGTH } from '@/lib/storage';

/** 앱 URL 스킴 (`app.json`의 `scheme`과 같아야 한다) */
export const COMBO_SHARE_SCHEME = 'judoapp';
export const SHARED_SET_FALLBACK_NAME = '공유받은 연결 세트';

/** 공백을 한 칸으로 줄이고 다듬은 세트 이름 (최대 MAX_PLAYLIST_NAME_LENGTH자). 비면 빈 문자열. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYLIST_NAME_LENGTH);
}

/** 도감에 있는 기술 id만, 중복 없이, 최대 MAX_PLAYLIST_ITEMS개 (원래 순서 유지) */
export function cleanIds(ids: readonly string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const tid = raw.trim();
    if (!tid || seen.has(tid) || !byId(tid)) continue;
    seen.add(tid);
    out.push(tid);
    if (out.length >= MAX_PLAYLIST_ITEMS) break;
  }
  return out;
}

/** `judoapp://import-set?name=...&ids=a,b,c` */
export function buildComboShareUrl(name: string, techniqueIds: readonly string[]): string {
  const trimmedName = cleanName(name) || SHARED_SET_FALLBACK_NAME;
  const validIds = cleanIds(techniqueIds);
  return `${COMBO_SHARE_SCHEME}://import-set?name=${encodeURIComponent(trimmedName)}&ids=${validIds.join(',')}`;
}

/** 공유 시트에 넣을 짧은 한국어 문구: 세트 이름, 연결 흐름, 받기 링크 */
export function buildComboShareMessage(name: string, techniqueIds: readonly string[]): string {
  const trimmedName = cleanName(name) || SHARED_SET_FALLBACK_NAME;
  const flow = cleanIds(techniqueIds)
    .map((tid) => byId(tid)?.ko ?? tid)
    .join(' → ');
  const url = buildComboShareUrl(name, techniqueIds);
  return [`유도 연결 세트 「${trimmedName}」`, flow, `${APP_NAME} 앱에서 받기: ${url}`]
    .filter((line) => line.length > 0)
    .join('\n');
}

function firstParam(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) return typeof raw[0] === 'string' ? raw[0] : '';
  return typeof raw === 'string' ? raw : '';
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * 공유 링크 파라미터를 세트로 바꾼다. 도감에 없는 id · 중복은 버리고,
 * 남는 기술이 하나도 없으면 null.
 */
export function parseComboImportParams(
  rawName?: string | string[],
  rawIds?: string | string[],
): { name: string; techniqueIds: string[] } | null {
  // 라우터가 이미 한 번 풀어 주므로, 남은 %xx만 조심스럽게 한 번 더 푼다.
  const idsText = safeDecode(firstParam(rawIds));
  const techniqueIds = cleanIds(idsText.split(','));
  if (techniqueIds.length === 0) return null;
  const nameText = firstParam(rawName);
  const decodedName = /%[0-9A-Fa-f]{2}/.test(nameText) ? safeDecode(nameText) : nameText;
  const name = cleanName(decodedName) || SHARED_SET_FALLBACK_NAME;
  return { name, techniqueIds };
}
