#!/usr/bin/env node
/**
 * VAPID 키 한 쌍을 만든다(Node 내장 WebCrypto, 설치할 것 없음). 결과를 저장소에 커밋하지 말 것.
 *   node scripts/gen-vapid.mjs
 * - VAPID_PRIVATE_KEY: JWK JSON 한 줄 → npx wrangler secret put VAPID_PRIVATE_KEY 에 붙여 넣는다
 * - 공개키(base64url) → GitHub Actions 변수 VITE_VAPID_PUBLIC_KEY
 */
const { privateKey, publicKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
]);
const jwk = await crypto.subtle.exportKey('jwk', privateKey);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', publicKey));
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
console.log('VAPID_PRIVATE_KEY (비밀, wrangler secret put):');
console.log(JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }));
console.log('');
console.log('공개키 (VITE_VAPID_PUBLIC_KEY):');
console.log(b64url(raw));
