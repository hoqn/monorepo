import { audienceOf, signVapidJwt, vapidAuthorization, type VapidKeys } from './vapid';

/** 몇 시간 안에 못 전하면 버린다(지난 「도장 가는 날」 알림은 쓸모없다) */
export const PUSH_TTL_SECONDS = 4 * 3600;

export type PushResult = 'sent' | 'gone' | 'failed';

/**
 * 페이로드 없는 푸시 하나. 내용은 기기의 서비스 워커가 IndexedDB에서 만든다.
 * 201/202 → sent, 404/410 → gone(구독이 사라짐: 지운다), 나머지 → failed
 */
export async function sendEmptyPush(
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  nowSeconds: number,
  jwtCache: Map<string, string> = new Map(),
  fetcher: typeof fetch = fetch,
): Promise<{ result: PushResult; status: number }> {
  const aud = audienceOf(endpoint);
  let jwt = jwtCache.get(aud);
  if (jwt === undefined) {
    jwt = await signVapidJwt(keys, aud, subject, nowSeconds);
    jwtCache.set(aud, jwt);
  }
  try {
    const res = await fetcher(endpoint, {
      method: 'POST',
      headers: {
        TTL: String(PUSH_TTL_SECONDS),
        Urgency: 'normal',
        Authorization: vapidAuthorization(jwt, keys.publicKey),
        'Content-Length': '0',
      },
    });
    if (res.status === 404 || res.status === 410) return { result: 'gone', status: res.status };
    return { result: res.ok ? 'sent' : 'failed', status: res.status };
  } catch {
    return { result: 'failed', status: 0 };
  }
}
