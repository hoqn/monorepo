import type { Schedule, Timing } from './schedule';

/**
 * KV: 구독 하나당 키 하나(`sub:<기기 id>`).
 * - 값: 푸시 주소와 토큰 해시(발송할 때만 읽는다)
 * - 메타데이터: 스케줄(요일·시각·당일/전날·시간대·마지막 발송일). Cron은 list 한 번으로 판정하고, 보낼 것만 값을 읽는다
 *   (KV 메타데이터는 1024바이트까지. 여기 들어가는 것은 100바이트 안팎)
 */

export const KEY_PREFIX = 'sub:';
export const keyOf = (id: string) => `${KEY_PREFIX}${id}`;

export interface StoredValue {
  endpoint: string;
  tokenHash: string;
  createdAt: string;
  updatedAt: string;
}

/** 짧은 이름: list 응답에 그대로 실린다 */
export interface StoredMeta {
  w: number[];
  t: string;
  m: Timing;
  z: string;
  l: string | null;
}

export const toSchedule = (meta: StoredMeta): Schedule => ({
  weekdays: meta.w,
  time: meta.t,
  timing: meta.m,
  timeZone: meta.z,
  lastSent: meta.l,
});

export function isStoredMeta(v: unknown): v is StoredMeta {
  if (typeof v !== 'object' || v === null) return false;
  const m = v as Record<string, unknown>;
  return Array.isArray(m.w) && typeof m.t === 'string' && (m.m === 'day' || m.m === 'eve') && typeof m.z === 'string';
}

export async function readSubscription(kv: KVNamespace, id: string) {
  const { value, metadata } = await kv.getWithMetadata<StoredValue, StoredMeta>(keyOf(id), 'json');
  if (value === null) return null;
  return { value, meta: metadata };
}

export async function writeSubscription(
  kv: KVNamespace,
  id: string,
  value: StoredValue,
  meta: StoredMeta,
): Promise<void> {
  await kv.put(keyOf(id), JSON.stringify(value), { metadata: meta });
}

export async function* listSubscriptions(kv: KVNamespace): AsyncGenerator<{ id: string; meta: StoredMeta | null }> {
  let cursor: string | undefined;
  do {
    const page: KVNamespaceListResult<StoredMeta, string> = await kv.list<StoredMeta>({ prefix: KEY_PREFIX, cursor });
    for (const key of page.keys) {
      yield { id: key.name.slice(KEY_PREFIX.length), meta: isStoredMeta(key.metadata) ? key.metadata : null };
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor !== undefined);
}
