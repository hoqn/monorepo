import type { CardType } from '../types';

/**
 * 카드 유형별 꼬리표 꼴(설계 9-4 → 스펙 11 2-2). 예전엔 유형마다 다섯 색이었는데 앱에서 가장 시끄러웠다.
 * 지금은 모두 옅은 남색(`default`)이고, 「내 메모」·「사범님 답」만 「내 것」 꼴(`mine`: 남색 테두리, 상세 「내 기록 N번」과 같다).
 * 종류는 글자로 구분한다.
 */
export const CARD_TONE: Record<CardType, 'default' | 'mine'> = {
  명칭: 'default',
  순서: 'default',
  상황: 'default',
  심상: 'default',
  '내 메모': 'mine',
  // 사범님께 듣고 내가 적은 내 기록(스펙 14)
  '사범님 답': 'mine',
};

/**
 * 카드 유형의 화면 이름(스펙 8-3). 「심상」은 운동 심리 용어라 화면에는 「떠올리기」로. 저장값(`CardType`)은 그대로다.
 */
export const CARD_TYPE_LABEL: Record<CardType, string> = {
  명칭: '명칭',
  순서: '순서',
  상황: '상황',
  심상: '떠올리기',
  '내 메모': '내 메모',
  '사범님 답': '사범님 답',
};
