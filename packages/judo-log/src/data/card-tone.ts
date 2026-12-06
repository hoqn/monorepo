import type { CardType } from '../types';

/**
 * 카드 유형별 Token 색(설계 9-4). AGENTS.md 규칙상 Badge는 개수 전용이라 Token으로 옮겼다.
 * 학습 평가와 헷갈리지 않도록 red는 쓰지 않는다.
 */
export const CARD_TONE: Record<CardType, 'gray' | 'teal' | 'orange' | 'purple' | 'blue'> = {
  명칭: 'gray',
  순서: 'teal',
  상황: 'orange',
  심상: 'purple',
  '내 메모': 'blue',
};
