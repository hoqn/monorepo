import { describe, expect, it } from 'vitest';
import { handleRequest, runSchedule, type Env } from '../src/app';
import { keyOf } from '../src/store';
import { asKV, MemoryKV } from './memory-kv';
import { validBody } from './fixtures';

async function makeEnv() {
  const kv = new MemoryKV();
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  const env: Env = {
    SUBSCRIPTIONS: asKV(kv),
    VAPID_PRIVATE_KEY: JSON.stringify({ kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }),
    VAPID_SUBJECT: 'mailto:owner@example.com',
  };
  return { kv, env };
}

const req = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://push.example.workers.dev${path}`, {
    method,
    headers: { Origin: 'https://hoqn.github.io', 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('구독 API', () => {
  it('등록하면 토큰은 해시로만, 스케줄은 메타데이터로 저장', async () => {
    const { kv, env } = await makeEnv();
    const res = await handleRequest(req('POST', '/subscriptions', validBody()), env);
    expect(res.status).toBe(201);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://hoqn.github.io');
    const stored = kv.data.get(keyOf('dev_abcdefghijklmnop'));
    expect(stored?.value).not.toContain('tok_');
    expect(stored?.value).not.toContain('p256dh');
    expect(stored?.metadata).toEqual({ w: [2, 4], t: '07:30', m: 'day', z: 'Asia/Seoul', l: null });
  });

  it('다른 토큰으로는 고치거나 지울 수 없다', async () => {
    const { kv, env } = await makeEnv();
    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    const other = validBody({ token: 'x'.repeat(40) });
    expect((await handleRequest(req('PUT', '/subscriptions', other), env)).status).toBe(403);
    expect(
      (
        await handleRequest(
          req('DELETE', '/subscriptions/dev_abcdefghijklmnop', undefined, {
            Authorization: `Bearer ${'x'.repeat(40)}`,
          }),
          env,
        )
      ).status,
    ).toBe(403);
    expect(kv.data.size).toBe(1);
  });

  it('같은 토큰으로 PUT하면 고치고, DELETE하면 지운다', async () => {
    const { kv, env } = await makeEnv();
    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    const put = await handleRequest(
      req('PUT', '/subscriptions', validBody({ weekdays: [1], timing: 'eve', time: '21:00' })),
      env,
    );
    expect(put.status).toBe(200);
    expect(kv.data.get(keyOf('dev_abcdefghijklmnop'))?.metadata).toMatchObject({ w: [1], m: 'eve', t: '21:00' });
    const del = await handleRequest(
      req('DELETE', '/subscriptions/dev_abcdefghijklmnop', undefined, {
        Authorization: `Bearer tok_${'a'.repeat(40)}`,
      }),
      env,
    );
    expect(del.status).toBe(204);
    expect(kv.data.size).toBe(0);
  });

  it('다른 출처·큰 본문·잘못된 본문은 거절', async () => {
    const { env } = await makeEnv();
    expect(
      (await handleRequest(req('POST', '/subscriptions', validBody(), { Origin: 'https://evil.example.com' }), env))
        .status,
    ).toBe(403);
    expect(
      (await handleRequest(req('POST', '/subscriptions', { ...validBody(), pad: 'x'.repeat(5000) }), env)).status,
    ).toBe(413);
    expect((await handleRequest(req('POST', '/subscriptions', validBody({ time: '07:31' })), env)).status).toBe(400);
  });

  it('preflight', async () => {
    const { env } = await makeEnv();
    const res = await handleRequest(req('OPTIONS', '/subscriptions'), env);
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('DELETE');
  });
});

describe('runSchedule', () => {
  const monday2230Z = new Date('2026-12-21T22:30:00Z'); // 서울 화 07:30

  it('보낼 차례인 구독에만 빈 푸시, 보낸 날을 적어 같은 날 다시 안 보낸다', async () => {
    const { kv, env } = await makeEnv();
    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    await handleRequest(req('POST', '/subscriptions', validBody({ id: 'dev_wednesday_only00', weekdays: [3] })), env);
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;

    const first = await runSchedule(env, monday2230Z, fetcher);
    expect(first).toMatchObject({ due: 1, sent: 1, removed: 0, failed: 0 });
    expect(calls).toHaveLength(1);
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.TTL).toBe('14400');
    expect(headers.Authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
    expect(calls[0]?.init.body).toBeUndefined();
    expect(kv.data.get(keyOf('dev_abcdefghijklmnop'))?.metadata).toMatchObject({ l: '2026-12-22' });

    const again = await runSchedule(env, new Date('2026-12-21T22:35:00Z'), fetcher);
    expect(again.due).toBe(0);
    expect(calls).toHaveLength(1);
  });

  it('404·410이면 구독을 지운다, 5xx면 남긴다', async () => {
    const { kv, env } = await makeEnv();
    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    const gone = (async () => new Response(null, { status: 410 })) as unknown as typeof fetch;
    expect(await runSchedule(env, monday2230Z, gone)).toMatchObject({ removed: 1 });
    expect(kv.data.size).toBe(0);

    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    const down = (async () => new Response(null, { status: 503 })) as unknown as typeof fetch;
    expect(await runSchedule(env, monday2230Z, down)).toMatchObject({ failed: 1 });
    expect(kv.data.get(keyOf('dev_abcdefghijklmnop'))?.metadata).toMatchObject({ l: null });
  });

  it('VAPID 비밀값이 없으면 보내지 않고 알린다', async () => {
    const { env } = await makeEnv();
    await handleRequest(req('POST', '/subscriptions', validBody()), env);
    const r = await runSchedule({ ...env, VAPID_PRIVATE_KEY: undefined }, monday2230Z);
    expect(r.sent).toBe(0);
    expect(r.error).toBeDefined();
  });
});
