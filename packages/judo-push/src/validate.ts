import type { Timing } from './schedule';

/**
 * POST/PUT /subscriptions 본문 검증. 받는 것은 알림에 꼭 필요한 것뿐이다(질문 내용·개수는 받지 않는다).
 *
 * {
 *   id: 기기 무작위 id, token: 기기 비밀 토큰(해시로만 저장),
 *   subscription: { endpoint, keys: { p256dh, auth } },  // PushSubscription.toJSON()
 *   weekdays: [0~6], time: 'HH:MM'(15분 단위), timing: 'day'|'eve', timeZone: IANA
 * }
 *
 * keys는 모양만 본다. 페이로드 없는 푸시라 서버에 저장하지 않는다.
 */

export const MAX_BODY_BYTES = 4096;

export interface SubscriptionInput {
  id: string;
  token: string;
  endpoint: string;
  weekdays: number[];
  time: string;
  timing: Timing;
  timeZone: string;
}

export type Validation = { ok: true; value: SubscriptionInput } | { ok: false; error: string };

export const ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
const B64URL = /^[A-Za-z0-9_-]+$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):(00|15|30|45)$/;

/**
 * 받는 푸시 서비스 주소. 아무 주소로나 서버가 요청을 보내게 두지 않는다.
 * Chrome·Edge(FCM), Firefox(Mozilla), Safari(Apple), Windows(WNS)
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)*push\.apple\.com$/,
  /^([a-z0-9-]+\.)*notify\.windows\.com$/,
];

export interface EndpointPolicy {
  /** 로컬 시험(wrangler dev)에서만: http://localhost·127.0.0.1 주소도 받는다 */
  allowLocal?: boolean;
}

export function isAllowedEndpoint(endpoint: string, policy: EndpointPolicy = {}): boolean {
  if (endpoint.length > 1024) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (
    policy.allowLocal === true &&
    url.protocol === 'http:' &&
    (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
  ) {
    return true;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.port !== '') return false;
  return PUSH_HOSTS.some((re) => re.test(url.hostname));
}

export function isValidTimeZone(timeZone: string): boolean {
  if (timeZone.length === 0 || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function validateSubscription(body: unknown, policy: EndpointPolicy = {}): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (!isRecord(body)) return fail('본문이 객체가 아니에요');
  const { id, token, subscription, weekdays, time, timing, timeZone } = body;

  if (typeof id !== 'string' || !ID_PATTERN.test(id)) return fail('id');
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return fail('token');

  if (!isRecord(subscription)) return fail('subscription');
  const { endpoint, keys } = subscription;
  if (typeof endpoint !== 'string' || !isAllowedEndpoint(endpoint, policy)) return fail('subscription.endpoint');
  if (!isRecord(keys)) return fail('subscription.keys');
  const { p256dh, auth } = keys;
  if (typeof p256dh !== 'string' || p256dh.length > 128 || !B64URL.test(p256dh))
    return fail('subscription.keys.p256dh');
  if (typeof auth !== 'string' || auth.length > 64 || !B64URL.test(auth)) return fail('subscription.keys.auth');

  if (!Array.isArray(weekdays) || weekdays.length > 7) return fail('weekdays');
  if (!weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return fail('weekdays');
  const days = [...new Set(weekdays as number[])].sort((a, b) => a - b);

  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) return fail('time');
  if (timing !== 'day' && timing !== 'eve') return fail('timing');
  if (typeof timeZone !== 'string' || !isValidTimeZone(timeZone)) return fail('timeZone');

  return { ok: true, value: { id, token, endpoint, weekdays: days, time, timing, timeZone } };
}
