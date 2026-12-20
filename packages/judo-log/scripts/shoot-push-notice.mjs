#!/usr/bin/env node
/**
 * 설정 시트 「도장 가는 날 알림」 켜기 전·켠 뒤(docs/design-pass/push-notice-*.png). 375×812.
 *   node scripts/shoot-push-notice.mjs [주소]
 * 알림 서버 설정을 넣은 빌드를 띄운 주소로(서비스 워커가 있어야 해서 dev가 아니라 build + preview):
 *   VITE_PUSH_API_URL=http://127.0.0.1:8799 VITE_VAPID_PUBLIC_KEY=<공개키> npx vite build --outDir /tmp/x && npx vite preview --outDir /tmp/x --port 5191
 *   (알림 서버는 packages/judo-push 에서 npx wrangler dev --port 8799)
 * 헤드리스 Chrome에 푸시 서비스가 없으면 진짜 구독은 실패한다. 그때는 켠 상태를 저장값으로 넣어 화면만 찍고 그렇다고 알린다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5191').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');

try {
  const p = await browser.newPage({ width: 375, height: 812 });
  await p
    .cdp('Browser.grantPermissions', { origin: BASE, permissions: ['notifications'] })
    .catch((e) => console.log(`권한 미리 주기 실패: ${e.message}`));
  await seed(p, BASE, fixtureState());
  await p.goto(`${BASE}/#/`, 1500);
  // 서비스 워커가 맡을 때까지
  await p.eval(`navigator.serviceWorker.ready.then(() => true)`);
  await p.goto(`${BASE}/#/settings`, 1500);
  let t = await body(p);
  expect(t.includes('도장 가는 날 알림'), '알림 설정 줄이 보인다(설정 있는 빌드)');
  expect(t.includes('알림 시각·요일·시간대만 알림 서버에 저장해요'), '무엇을 저장하는지 한 줄');
  await p.scrollTo('도장 가는 요일', 400);
  await p.screenshot(join(OUT, 'push-notice-375-off.png'));

  await p.click('알림 켜기', 4000);
  t = await body(p);
  let real = t.includes('켜져 있어요');
  if (!real) {
    const err = await p.eval(
      `navigator.serviceWorker.ready.then((r) => r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ${JSON.stringify(process.env.VAPID_PUBLIC_KEY ?? '')} || undefined })).then(() => 'ok', (e) => e.name + ': ' + e.message)`,
    );
    console.log(`  진짜 구독 실패(헤드리스): ${err}. 켠 상태를 저장값으로 넣어 찍는다`);
    await p.eval(
      `localStorage.setItem('judo-log:push', JSON.stringify({ id: 'shot_device_000001', token: 'x'.repeat(43), timing: 'day', time: '07:30', weekdays: [2, 4], endpoint: 'https://fcm.googleapis.com/fcm/send/shot' })); true`,
    );
    await p.goto(`${BASE}/#/settings`, 1500);
    t = await body(p);
  }
  expect(t.includes('켜져 있어요 · 화·목 당일 오전 7:30'), `켠 뒤 상태 문구${real ? '' : '(저장값)'}`);
  expect(t.includes('알림 끄기'), '끄기 단추');
  const o = await p.overflow();
  expect(o.ok, `넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.scrollTo('도장 가는 요일', 400);
  await p.screenshot(join(OUT, 'push-notice-375-on.png'));
  console.log(real ? '  진짜 구독으로 켰다' : '  (켠 화면은 저장값으로)');
  await sleep(100);
} finally {
  await browser.close();
}
process.exit(failed === 0 ? 0 : 1);
