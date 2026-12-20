import { describe, expect, it } from 'vitest';
import { b64urlDecode, b64urlEncode } from '../src/b64';
import { audienceOf, loadVapidKeys, signVapidJwt, vapidAuthorization } from '../src/vapid';

async function makeKeys() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  const raw = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  return { pair, jwk, publicB64: b64urlEncode(raw) };
}

const decodeJson = (part: string) => JSON.parse(new TextDecoder().decode(b64urlDecode(part)));

describe('VAPID JWT', () => {
  it('ES256으로 서명하고 공개키로 검증된다', async () => {
    const { pair, jwk, publicB64 } = await makeKeys();
    const keys = await loadVapidKeys(JSON.stringify({ kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }));
    expect(keys.publicKey).toBe(publicB64);

    const jwt = await signVapidJwt(keys, 'https://fcm.googleapis.com', 'mailto:owner@example.com', 1_800_000_000);
    const [h = '', c = '', s = ''] = jwt.split('.');
    expect(decodeJson(h)).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(decodeJson(c)).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: 1_800_000_000 + 12 * 3600,
      sub: 'mailto:owner@example.com',
    });
    const sig = b64urlDecode(s);
    expect(sig.length).toBe(64);
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pair.publicKey,
      sig,
      new TextEncoder().encode(`${h}.${c}`),
    );
    expect(ok).toBe(true);
  });

  it('d만 있는 꼴(web-push CLI)은 공개키와 함께 받는다', async () => {
    const { pair, jwk, publicB64 } = await makeKeys();
    const keys = await loadVapidKeys(jwk.d ?? '', publicB64);
    expect(keys.publicKey).toBe(publicB64);
    const jwt = await signVapidJwt(keys, 'https://web.push.apple.com', 'mailto:a@b.c', 1);
    const [h, c, s] = jwt.split('.');
    expect(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        pair.publicKey,
        b64urlDecode(s ?? ''),
        new TextEncoder().encode(`${h}.${c}`),
      ),
    ).toBe(true);
    await expect(loadVapidKeys(jwk.d ?? '')).rejects.toThrow();
  });

  it('잘못된 키는 거절', async () => {
    await expect(loadVapidKeys('{"kty":"RSA"}')).rejects.toThrow();
    await expect(loadVapidKeys('abc', 'BAAA')).rejects.toThrow();
  });

  it('aud는 푸시 주소의 출처, Authorization 꼴', () => {
    expect(audienceOf('https://fcm.googleapis.com/fcm/send/abc?x=1')).toBe('https://fcm.googleapis.com');
    expect(vapidAuthorization('a.b.c', 'PUB')).toBe('vapid t=a.b.c, k=PUB');
  });
});
