/**
 * 물듦(디자인 시스템의 유일한 시그니처 움직임)을 한 번만 쓰기 위한 작은 표시.
 * 어떤 날이 첫 기록을 얻으면 적어 두고, 곧바로 기록 탭에 돌아왔을 때 그 칸만 한 번 물들인다.
 * 저장하지 않는다 (앱을 다시 켜면 사라진다).
 */

/** 이 시간 안에 기록 탭으로 돌아와야 물들인다 */
export const FIRST_RECORD_FILL_WINDOW_MS = 2 * 60 * 1000;

let pending: { dateKey: string; at: number } | null = null;

export function markFirstRecord(dateKey: string, now: number = Date.now()): void {
  pending = { dateKey, at: now };
}

/** 기록을 지우면 물들일 표시도 지운다. 날짜를 주면 그날일 때만 */
export function clearFirstRecordFill(dateKey?: string): void {
  if (dateKey === undefined || pending?.dateKey === dateKey) pending = null;
}

/** 물들일 날을 한 번만 돌려준다. 너무 오래됐으면 버린다 */
export function takeFirstRecordFill(now: number = Date.now()): string | null {
  const p = pending;
  pending = null;
  if (!p || now - p.at > FIRST_RECORD_FILL_WINDOW_MS) return null;
  return p.dateKey;
}
