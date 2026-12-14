import { josa } from './josa';

/**
 * 헷갈리는 기술 나란히 보기에서 비교 줄을 어떻게 보일지(기술 찾아보기 2차 2).
 * 비교 줄(한 줄 · 무너뜨리기 방향 · 거는 곳)은 출처 있는 설명이 있는 기술이 둘 이상일 때만 보이고, 그 기술들만 줄에 넣는다.
 * 설명이 없는 기술은 줄마다 「없어요」를 되풀이하지 않고 맨 아래 한 번만 이름을 모아 말한다.
 */
export interface CompareLayout {
  /** 비교 줄에 넣을 기술(순서 그대로). 비교 줄을 안 보이면 빈 배열 */
  rowIds: string[];
  /** 아직 자세한 설명이 없는 기술(순서 그대로) */
  missingIds: string[];
}

export function compareLayout(ids: string[], hasSource: (id: string) => boolean): CompareLayout {
  const withSource = ids.filter(hasSource);
  return {
    rowIds: withSource.length >= 2 ? withSource : [],
    missingIds: ids.filter((id) => !hasSource(id)),
  };
}

/** 「한팔업어치기 · 업어떨어뜨리기는 아직 자세한 설명이 없어요」. 없으면 null */
export function missingNote(names: string[]): string | null {
  if (names.length === 0) return null;
  return `${josa(names.join(' · '), '은', '는')} 아직 자세한 설명이 없어요`;
}
