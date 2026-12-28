/**
 * 꽉 찬 하단 탭 막대 (GlassTabBar) 치수.
 * iOS 26 시스템 탭 막대는 세 탭을 한 묶음으로 두어도 화면 폭의 70%(iPhone 16 274/393pt,
 * SE 274/375pt, 실측)밖에 차지하지 않고 폭을 넓힐 방법이 없어, 시스템 막대는 숨기고 직접 그린다.
 * v6.2: 시스템 막대처럼 검색은 오른쪽 둥근 유리 단추로 떼어 내되, 두 조각을 합쳐 폭을 다 쓴다.
 *   [ 도감 | 기록 ............ ] 8pt ( 검색 )
 */
export const TAB_BAR_HEIGHT = 62;
/** 탭 막대 · 미니 플레이어 공통 좌우 여백 */
export const BOTTOM_BAR_SIDE = 12;
/** 떼어 낸 검색 단추 지름: 막대 높이와 같은 정원 */
export const SEARCH_BUTTON_SIZE = TAB_BAR_HEIGHT;
/** 도감 · 기록 알약과 검색 단추 사이 간격 */
export const SEARCH_BUTTON_GAP = 8;
/** 미니 플레이어 높이 (유리 · 불투명 공통) */
export const MINI_PLAYER_HEIGHT = 58;
/** 탭 막대 위 미니 플레이어까지 간격 */
export const MINI_PLAYER_GAP = 8;
/** 목록 마지막 항목과 떠 있는 막대 사이 여유 */
const CONTENT_CLEARANCE = 16;

/**
 * 화면 아래에서 탭 막대 아래 끝까지. 홈 인디케이터(insets.bottom 34)가 있으면 그 위로 조금 겹쳐
 * 시스템 막대와 같은 높이(약 22pt)에, 없으면(SE) 12pt에 띄운다.
 */
export function tabBarBottom(insetBottom: number): number {
  return Math.max(insetBottom - 12, 12);
}

/**
 * 도감 · 기록 알약의 폭. 알약 왼쪽 끝과 검색 단추 오른쪽 끝이 미니 플레이어 양 끝과 맞는다.
 * iPhone 16 (393pt): 299, SE (375pt): 281.
 */
export function tabCapsuleWidth(screenWidth: number): number {
  return screenWidth - BOTTOM_BAR_SIDE * 2 - SEARCH_BUTTON_GAP - SEARCH_BUTTON_SIZE;
}

/** 화면 아래에서 미니 플레이어 아래 끝까지 (세 탭 화면) */
export function miniPlayerTabBottom(insetBottom: number): number {
  return tabBarBottom(insetBottom) + TAB_BAR_HEIGHT + MINI_PLAYER_GAP;
}

/**
 * 세 탭 화면 목록의 아래 여백: 탭 막대(와 미니 플레이어) 위로 마지막 항목이 다 올라오게.
 * iPhone 16: 100 / 166, SE: 90 / 156.
 */
export function tabContentBottomPadding(insetBottom: number, hasNowPlaying: boolean): number {
  const barTop = tabBarBottom(insetBottom) + TAB_BAR_HEIGHT;
  const playerTop = barTop + MINI_PLAYER_GAP + MINI_PLAYER_HEIGHT;
  return (hasNowPlaying ? playerTop : barTop) + CONTENT_CLEARANCE;
}
