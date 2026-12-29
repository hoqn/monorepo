import type { TextStyle } from 'react-native';

/**
 * 여섯 단계 글자 (quiet language v7, 디자인 시스템 개정). 기기 기본 글꼴을 쓰고 Dynamic Type을 따른다.
 * 굵기만 바꿔 쓰는 곳(목록 이름 600, 버튼 600)은 `{ ...TYPE.body, fontWeight: '600' }`처럼 덮는다.
 */
export const TYPE = {
  /** JudoKit 이름, 홈에서만 */
  mark: { fontSize: 33, lineHeight: 40, fontWeight: '900', letterSpacing: -1.2 },
  /** 화면 · 기술 제목 */
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6 },
  /** 구역 제목 · 달 · 안전 제목 */
  head: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 },
  /** 본문 · 한 줄 설명 · 필터 · 목록 이름(600) · 버튼(600) */
  body: { fontSize: 17, lineHeight: 26, fontWeight: '400', letterSpacing: 0 },
  /** 보조 줄 · 메타 · 구역 이름 */
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0 },
  /** 시각 · 요일 · 탭 이름 */
  cap: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.1 },
} as const satisfies Record<string, TextStyle>;

export type TypeRole = keyof typeof TYPE;

/** 여섯 단계 크기 (테스트가 옮긴 화면 코드의 글자 크기를 이 목록과 비교한다) */
export const TYPE_SIZES: readonly number[] = Object.values(TYPE).map((t) => t.fontSize);
