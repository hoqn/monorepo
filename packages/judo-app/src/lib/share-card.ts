import { byId, groupOf } from '@/data/techniques';
import { SHARED_SET_FALLBACK_NAME, cleanIds, cleanName } from '@/lib/playlist-share';
import { MAX_PLAYLIST_ITEMS } from '@/lib/storage';
import type { TechniqueGroup } from '@/types';

/**
 * 공유 카드 밀도. 기술 수에 따라 글자 크기와 줄 간격을 고른다.
 * - hero: 1~3개. 큰 글자, 넉넉한 줄 간격 (1개여도 빈 카드처럼 보이지 않게)
 * - regular: 4~6개
 * - compact: 7개 이상 (최대 MAX_PLAYLIST_ITEMS개까지 한 장에)
 */
export type ShareCardDensity = 'hero' | 'regular' | 'compact';

export interface ShareCardItem {
  /** 1부터 세는 순서 번호 (카드의 01, 02, ...) */
  index: number;
  ko: string;
  group: TechniqueGroup;
}

export interface ShareCardModel {
  name: string;
  items: ShareCardItem[];
  density: ShareCardDensity;
  /** 카드에 다 못 그려 `외 N개`로 줄인 기술 수 (없으면 0) */
  overflow: number;
  /** 세트의 유효한 기술 수 (overflow 포함) */
  total: number;
}

/** 카드 한 장에 그리는 최대 줄 수. 1080 x 1350 카드에서 최대 세트도 읽히는 크기로 다 들어간다. */
export const SHARE_CARD_MAX_ROWS = MAX_PLAYLIST_ITEMS;

export function shareCardDensity(count: number): ShareCardDensity {
  if (count <= 3) return 'hero';
  if (count <= 6) return 'regular';
  return 'compact';
}

/**
 * 공유 카드에 그릴 내용. 이름 · id 정리는 공유 링크(`playlist-share.ts`)와 같은 규칙을 쓴다:
 * 도감에 없는 id와 중복은 버리고, 이름이 비면 링크와 같은 기본 이름을 쓴다.
 */
export function buildShareCardModel(
  name: string,
  techniqueIds: readonly string[],
  maxRows: number = SHARE_CARD_MAX_ROWS,
): ShareCardModel {
  const ids = cleanIds(techniqueIds);
  const all: ShareCardItem[] = [];
  for (const tid of ids) {
    const t = byId(tid);
    if (!t) continue;
    all.push({ index: all.length + 1, ko: t.ko, group: groupOf(t.category) });
  }
  // 넘치면 마지막 한 줄을 `외 N개` 자리로 쓴다.
  const rows = Math.max(1, Math.floor(maxRows));
  const visible = all.length > rows ? all.slice(0, rows - 1) : all;
  return {
    name: cleanName(name) || SHARED_SET_FALLBACK_NAME,
    items: visible,
    density: shareCardDensity(Math.min(all.length, rows)),
    overflow: all.length - visible.length,
    total: all.length,
  };
}
