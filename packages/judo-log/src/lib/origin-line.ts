import type { PartOrigin } from '../types';
import { shortNameOfSourceId } from '../data/source-names';

/** 출처 줄(설계 5-3). 가이드 원본을 쓰지 않아 첫 화면 번들의 복습 화면도 부른다. */
export function originLine(origin: PartOrigin | undefined): string | null {
  if (origin === undefined) return null;
  switch (origin.kind) {
    case 'guide':
    case 'defense': {
      const name = origin.sourceIds[0] !== undefined ? shortNameOfSourceId(origin.sourceIds[0]) : null;
      return name !== null ? `출처 · ${name}` : null;
    }
    case 'mine':
      return '내가 쓴 말';
    case 'record':
      return origin.sessionIds.length > 0 ? `내 기록에서 · ${origin.sessionIds.length}번` : '내 기록에서';
    case 'card':
      return '내 상황 카드에서';
    case 'instructor':
      return '사범님 지도';
    default:
      // preset이거나, 저장값·백업에서 온 모르는 꼬리표
      return null;
  }
}
