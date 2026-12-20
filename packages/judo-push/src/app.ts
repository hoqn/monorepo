import { sha256b64url } from './b64';
import { corsHeaders, isAllowedOrigin } from './cors';
import { sendEmptyPush } from './push';
import { dueDate } from './schedule';
import { keyOf, listSubscriptions, readSubscription, toSchedule, writeSubscription, type StoredMeta } from './store';
import { ID_PATTERN, MAX_BODY_BYTES, validateSubscription } from './validate';
import { loadVapidKeys } from './vapid';

/**
 * 요청 처리와 Cron 발송. 진입점(index.ts)은 Worker 규칙상 핸들러만 내보내야 해서 나눴다.
 *
 * 유도 복습 「도장 가는 날」 알림 서버.
 *
 *   POST|PUT /subscriptions      구독 등록·고치기(본문은 validate.ts)
 *   DELETE   /subscriptions/:id  구독 지우기(Authorization: Bearer <기기 토큰>)
 *   scheduled (Cron 15분마다)    보낼 차례인 구독에 빈 푸시
 */

export interface Env {
  SUBSCRIPTIONS: KVNamespace;
  /** wrangler secret. JWK JSON 또는 base64url d */
  VAPID_PRIVATE_KEY?: string;
  /** VAPID_PRIVATE_KEY가 d만일 때 필요(공개값이라 vars여도 된다) */
  VAPID_PUBLIC_KEY?: string;
  /** wrangler secret. 'mailto:…' 또는 'https://…' */
  VAPID_SUBJECT?: string;
  /** 쉼표로 더 받을 출처(선택) */
  EXTRA_ORIGINS?: string;
  /** 'true'면 http://localhost 푸시 주소도 받는다. wrangler dev 시험용, 배포에는 넣지 말 것 */
  ALLOW_LOCAL_ENDPOINTS?: string;
}

/** 무료 플랜은 실행 한 번에 바깥 요청 50개. 여유를 둔다 */
export const MAX_PUSHES_PER_RUN = 45;

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  const cors = corsHeaders(origin, env.EXTRA_ORIGINS);
  const reply = (status: number, body?: unknown) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { ...cors, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    });

  // 브라우저가 보낸 요청은 받는 출처만. Origin이 없는 요청(curl 등)은 CORS와 무관하니 그대로 둔다(토큰이 지킨다)
  if (origin !== null && !isAllowedOrigin(origin, env.EXTRA_ORIGINS)) return reply(403, { error: 'origin' });

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');

  if (request.method === 'OPTIONS') return reply(204);
  if (request.method === 'GET' && path === '') return reply(200, { ok: true });

  if (path === '/subscriptions' && (request.method === 'POST' || request.method === 'PUT')) {
    return upsert(request, env, reply);
  }
  const match = /^\/subscriptions\/([^/]+)$/.exec(path);
  if (match !== null && request.method === 'DELETE') {
    return remove(decodeURIComponent(match[1] ?? ''), request, env, reply);
  }
  return reply(404, { error: 'not found' });
}

type Reply = (status: number, body?: unknown) => Response;

async function readLimitedText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) return null;
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_BODY_BYTES ? null : text;
}

async function upsert(request: Request, env: Env, reply: Reply): Promise<Response> {
  const text = await readLimitedText(request);
  if (text === null) return reply(413, { error: 'too large' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, { error: 'json' });
  }
  const checked = validateSubscription(body, { allowLocal: env.ALLOW_LOCAL_ENDPOINTS === 'true' });
  if (!checked.ok) return reply(400, { error: checked.error });
  const input = checked.value;

  const tokenHash = await sha256b64url(input.token);
  const existing = await readSubscription(env.SUBSCRIPTIONS, input.id);
  if (existing !== null && existing.value.tokenHash !== tokenHash) return reply(403, { error: 'token' });

  const now = new Date().toISOString();
  // 주소가 같으면 마지막 발송일을 이어 간다(요일만 고쳤는데 같은 날 또 오지 않게)
  const keepLast = existing !== null && existing.value.endpoint === input.endpoint ? (existing.meta?.l ?? null) : null;
  await writeSubscription(
    env.SUBSCRIPTIONS,
    input.id,
    { endpoint: input.endpoint, tokenHash, createdAt: existing?.value.createdAt ?? now, updatedAt: now },
    { w: input.weekdays, t: input.time, m: input.timing, z: input.timeZone, l: keepLast },
  );
  return reply(existing === null ? 201 : 200, { ok: true });
}

async function remove(id: string, request: Request, env: Env, reply: Reply): Promise<Response> {
  if (!ID_PATTERN.test(id)) return reply(400, { error: 'id' });
  const auth = request.headers.get('Authorization') ?? '';
  const token = /^Bearer (.+)$/.exec(auth)?.[1];
  if (token === undefined || token.length > 128) return reply(401, { error: 'token' });
  const existing = await readSubscription(env.SUBSCRIPTIONS, id);
  if (existing === null) return reply(204);
  if (existing.value.tokenHash !== (await sha256b64url(token))) return reply(403, { error: 'token' });
  await env.SUBSCRIPTIONS.delete(keyOf(id));
  return reply(204);
}

export interface RunResult {
  due: number;
  sent: number;
  removed: number;
  failed: number;
  deferred: number;
  error?: string;
}

export async function runSchedule(env: Env, now: Date, fetcher: typeof fetch = fetch): Promise<RunResult> {
  const result: RunResult = { due: 0, sent: 0, removed: 0, failed: 0, deferred: 0 };
  const due: { id: string; meta: StoredMeta; date: string }[] = [];
  for await (const { id, meta } of listSubscriptions(env.SUBSCRIPTIONS)) {
    if (meta === null) continue;
    const date = dueDate(toSchedule(meta), now);
    if (date !== null) due.push({ id, meta, date });
  }
  result.due = due.length;
  if (due.length === 0) return result;

  if (!env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT)
    return { ...result, error: 'VAPID_PRIVATE_KEY·VAPID_SUBJECT가 없어요' };
  const keys = await loadVapidKeys(env.VAPID_PRIVATE_KEY, env.VAPID_PUBLIC_KEY);
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const jwtCache = new Map<string, string>();

  for (const [i, item] of due.entries()) {
    if (i >= MAX_PUSHES_PER_RUN) {
      result.deferred += 1;
      continue;
    }
    const stored = await readSubscription(env.SUBSCRIPTIONS, item.id);
    if (stored === null) continue;
    const { result: outcome } = await sendEmptyPush(
      stored.value.endpoint,
      keys,
      env.VAPID_SUBJECT,
      nowSeconds,
      jwtCache,
      fetcher,
    );
    if (outcome === 'gone') {
      await env.SUBSCRIPTIONS.delete(keyOf(item.id));
      result.removed += 1;
    } else if (outcome === 'sent') {
      // 값을 다시 쓰면서 메타데이터에 오늘 날짜. 방금 읽은 메타데이터를 써서 사이에 고친 요일·시각을 덮지 않는다
      await writeSubscription(env.SUBSCRIPTIONS, item.id, stored.value, {
        ...(stored.meta ?? item.meta),
        l: item.date,
      });
      result.sent += 1;
    } else {
      result.failed += 1;
    }
  }
  return result;
}
