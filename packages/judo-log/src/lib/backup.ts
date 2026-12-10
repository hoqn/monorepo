import { SCHEMA_VERSION, type AppState } from '../types';
import { upgrade } from './migrate';

/**
 * 백업 파일 형식. localStorage만 쓰므로 기기를 바꾸거나 브라우저 데이터가 지워지면
 * 기록이 사라진다. 그 대비가 이 JSON 파일 하나다(기획서 리스크 표 「기기 데이터 유실」).
 *
 * 가져오기는 이 봉투(envelope)뿐 아니라 봉투 없는 상태 JSON(v1·v2)도 받는다.
 * v1 localStorage 값을 개발자 도구에서 복사해 파일로 만든 경우까지 살리기 위해서다.
 */
export const BACKUP_APP_ID = 'matbak';

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: string;
  state: AppState;
}

export function createBackup(state: AppState, now = new Date()): BackupFile {
  return { app: BACKUP_APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), state };
}

export function backupFileName(today: string): string {
  return `matbak-backup-${today}.json`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 상태처럼 보이는지. 최소한 카드나 세션 배열 하나는 있어야 이 앱의 데이터로 본다. */
function looksLikeState(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && (Array.isArray(value.cards) || Array.isArray(value.sessions));
}

export type ParseBackupResult = { ok: true; state: AppState } | { ok: false; reason: 'not-json' | 'not-backup' };

/**
 * 백업 파일 내용을 읽어 v2 상태로 만든다. 옛 기술 ID도 이때 옮긴다.
 * 형태가 조금 깨진 파일은 저장 데이터와 같은 키 단위 복구를 거친다.
 */
export function parseBackup(text: string, fallback: AppState): ParseBackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }

  if (isRecord(raw) && raw.app === BACKUP_APP_ID && looksLikeState(raw.state)) {
    return { ok: true, state: upgrade(raw.state, fallback) };
  }
  if (looksLikeState(raw) && raw.app === undefined) {
    return { ok: true, state: upgrade(raw, fallback) };
  }
  return { ok: false, reason: 'not-backup' };
}

/** 브라우저에서 파일로 내려받는다. DOM을 직접 만지는 유일한 곳이라 화면 밖(lib)에 둔다. */
export function downloadBackup(state: AppState, today: string): void {
  const blob = new Blob([JSON.stringify(createBackup(state), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = backupFileName(today);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // 일부 브라우저는 클릭 직후 해제하면 내려받기를 취소한다.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
