/**
 * 지하 도장처럼 연결이 없거나 느린 곳에서 영상 칸이 검은 16:9 상자로 멈춰 있지 않게 하는 규칙.
 * react-native를 불러오지 않는 순수 함수라 vitest로 바로 확인한다.
 *
 * 오류 코드:
 * - 0보다 큰 값(2, 5, 100, 101, 150 …)은 YouTube IFrame API가 알려 준 영상 오류다. 영상 자체 문제라
 *   「YouTube에서 열기」가 있는 큰 오류 카드를 그대로 보여 준다.
 * - 0보다 작은 값은 앱이 정한 연결 오류다. 영상 칸을 얇은 오프라인 줄로 접어 아래 01/02/03 단계를 첫 화면에 둔다.
 */

/** 플레이어가 준비(ready)되지 않은 채 이만큼 지나면 느린 연결로 보고 접는다 */
export const PLAYER_LOAD_TIMEOUT_MS = 6500;

/** WebView 자체가 페이지를 불러오지 못했을 때(onError) */
export const WEBVIEW_ERROR_CODE = -2;

/** iframe_api 스크립트를 못 받았거나 navigator.onLine이 false일 때 */
export const OFFLINE_SCRIPT_ERROR_CODE = -3;

/** PLAYER_LOAD_TIMEOUT_MS 안에 플레이어가 준비되지 않았을 때 */
export const LOAD_TIMEOUT_ERROR_CODE = -4;

const AUTO_COLLAPSE_CODES: ReadonlySet<number> = new Set([
  WEBVIEW_ERROR_CODE,
  OFFLINE_SCRIPT_ERROR_CODE,
  LOAD_TIMEOUT_ERROR_CODE,
]);

/** 연결 오류면 true(바로 접는다). YouTube IFrame API 영상 오류면 false(큰 오류 카드를 둔다). */
export function shouldAutoCollapseError(code: number): boolean {
  return AUTO_COLLAPSE_CODES.has(code);
}

/** 접힌 오프라인 줄에 보일 한 줄 글 */
export function offlineBarMessage(code: number): string {
  return code === LOAD_TIMEOUT_ERROR_CODE
    ? '연결이 느려요 · 단계로 먼저 살펴보세요'
    : '오프라인 · 단계로 먼저 살펴보세요';
}
