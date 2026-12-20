import { b64urlDecode, b64urlEncode, utf8b64url } from './b64';

/**
 * VAPID(RFC 8292). JWT를 ES256으로 서명한다(WebCrypto, 외부 라이브러리 없음).
 *
 * 비밀키(VAPID_PRIVATE_KEY)는 두 꼴을 받는다.
 * - JWK JSON(`{"kty":"EC","crv":"P-256","x":…,"y":…,"d":…}`). `scripts/gen-vapid.mjs`가 이 꼴로 만든다. 공개키는 x·y로 안다
 * - base64url 32바이트 d(`npx web-push generate-vapid-keys` 꼴). 이때는 VAPID_PUBLIC_KEY도 있어야 한다
 */

export interface VapidKeys {
  privateKey: CryptoKey;
  /** 비압축 공개키 65바이트 base64url. 앱의 applicationServerKey와 같아야 한다 */
  publicKey: string;
}

interface EcJwk {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
  d: string;
}

function jwkFrom(privateKeyText: string, publicKeyText: string | undefined): EcJwk {
  const text = privateKeyText.trim();
  if (text.startsWith('{')) {
    const jwk = JSON.parse(text) as Partial<EcJwk>;
    if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y || !jwk.d)
      throw new Error('VAPID_PRIVATE_KEY JWK가 P-256 EC 비밀키가 아니에요');
    return { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d };
  }
  if (publicKeyText === undefined || publicKeyText.trim() === '') {
    throw new Error('VAPID_PRIVATE_KEY가 JWK가 아니면 VAPID_PUBLIC_KEY도 있어야 해요');
  }
  const pub = b64urlDecode(publicKeyText.trim());
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC_KEY가 비압축 P-256 공개키(65바이트)가 아니에요');
  if (b64urlDecode(text).length !== 32) throw new Error('VAPID_PRIVATE_KEY가 32바이트가 아니에요');
  return { kty: 'EC', crv: 'P-256', x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)), d: text };
}

export async function loadVapidKeys(privateKeyText: string, publicKeyText?: string): Promise<VapidKeys> {
  const jwk = jwkFrom(privateKeyText, publicKeyText);
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    { ...jwk, ext: true },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const raw = new Uint8Array(65);
  raw[0] = 4;
  raw.set(b64urlDecode(jwk.x), 1);
  raw.set(b64urlDecode(jwk.y), 33);
  return { privateKey, publicKey: b64urlEncode(raw) };
}

/** 푸시 서비스 주소의 출처(https://fcm.googleapis.com 등)가 aud다 */
export function audienceOf(endpoint: string): string {
  return new URL(endpoint).origin;
}

/** 서명한 JWT. exp는 24시간을 넘으면 안 된다(RFC 8292 2장). 12시간으로 둔다 */
export async function signVapidJwt(
  keys: VapidKeys,
  audience: string,
  subject: string,
  nowSeconds: number,
  ttlSeconds = 12 * 3600,
): Promise<string> {
  const header = utf8b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = utf8b64url(JSON.stringify({ aud: audience, exp: nowSeconds + ttlSeconds, sub: subject }));
  const unsigned = `${header}.${claims}`;
  // WebCrypto ECDSA 서명은 r||s 64바이트(IEEE P1363) 그대로라 JWS ES256 꼴과 같다
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keys.privateKey,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${b64urlEncode(signature)}`;
}

export function vapidAuthorization(jwt: string, publicKey: string): string {
  return `vapid t=${jwt}, k=${publicKey}`;
}
