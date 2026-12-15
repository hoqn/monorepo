/**
 * 「내 것」 꼬리표 꼴(2차 손질 3, 스펙 11 2-2): 남색 글자 + 남색 1px 테두리, 바탕 없음.
 * 상세 「내 기록 N번」과 복습 「내 메모」가 같은 꼴을 쓴다.
 */
export const MINE_TAG = {
  backgroundColor: 'transparent',
  color: 'var(--color-text-accent)',
  boxShadow: 'inset 0 0 0 var(--border-width) var(--color-accent)',
} as const;
