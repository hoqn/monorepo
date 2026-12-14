#!/usr/bin/env node
/**
 * 새 버전이 첫 실행부터 보이는지(서비스 워커 갱신) 헤드리스로 본다. 375×812, GitHub Pages와 같은 주소(/monorepo/judo-log/).
 *
 *   BASE_PATH=/monorepo/judo-log/ pnpm exec vite build --outDir /tmp/old   # 옛 빌드
 *   (글 하나를 바꿔) BASE_PATH=/monorepo/judo-log/ pnpm exec vite build --outDir /tmp/new   # 새 빌드
 *   node scripts/check-sw-update.mjs /tmp/old /tmp/new
 *
 * 이 스크립트가 띄우는 작은 정적 서버가 배포를 흉내 낸다: 폴더를 통째로 바꿔 끼우면 「배포」다.
 * 캐시 헤더는 GitHub Pages처럼 `max-age=600`. 버전은 index.html이 부르는 `assets/index-*.js` 이름으로 가린다.
 *
 * 확인 세 가지
 *   A. 옛 버전으로 열린 적이 있는 상태에서 새 버전을 배포하고 다시 열면, 손대기 전에 새 버전이 되는가(새로고침은 한 번까지)
 *   B. 입력 중에 새 버전이 오면 바로 새로고침하지 않고(입력이 남는다), 뒤로 갔다 오면(hidden) 새 버전인가
 *   C. 서버가 꺼져도(오프라인) 열리는가
 *   D. 빠른 기록 시트에서 칩을 고른 채 새 버전이 오면 hidden→visible이어도 새로고침하지 않고 칩이 남는가.
 *      시트를 닫은 뒤의 hidden에는 새 버전이 되는가(저장하지 않은 입력, lib/unsaved-input.ts)
 * B는 저장하지 않은 입력으로 치지 않는 칸(기술 찾기)이라 「입력이 없을 때는 hidden에 바뀐다」도 함께 본다.
 * 기대와 다르면 실패로 끝난다. `--report`면 실패해도 끝까지 돌고 결과만 적는다(고치기 전 코드 기록용).
 */
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const [OLD, NEW] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const REPORT_ONLY = process.argv.includes('--report');
if (OLD === undefined || NEW === undefined) {
  console.error('쓰는 법: node scripts/check-sw-update.mjs <옛 빌드 폴더> <새 빌드 폴더> [--report]');
  process.exit(2);
}
const BASE = '/monorepo/judo-log/';
const PORT = 5199;
const ORIGIN = `http://localhost:${PORT}`;
const URL_ = `${ORIGIN}${BASE}`;

const versionOf = (dir) => readFileSync(join(dir, 'index.html'), 'utf8').match(/assets\/index-[^"']+\.js/)?.[0];
const V_OLD = versionOf(OLD);
const V_NEW = versionOf(NEW);
if (V_OLD === undefined || V_NEW === undefined || V_OLD === V_NEW) {
  console.error(`두 빌드의 버전이 달라야 해요: ${V_OLD} / ${V_NEW}`);
  process.exit(2);
}
const label = (v) => (v === undefined ? '없음' : v.includes(V_NEW) ? '새 버전' : v.includes(V_OLD) ? '옛 버전' : v);

// ── 배포 흉내 ──
const served = mkdtempSync(join(tmpdir(), 'judo-log-sw-'));
const deploy = (dir) => {
  rmSync(served, { recursive: true, force: true });
  cpSync(dir, served, { recursive: true });
};
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const sockets = new Set();
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (!path.startsWith(BASE)) {
    res.writeHead(404).end();
    return;
  }
  let file = normalize(join(served, path.slice(BASE.length)));
  if (!file.startsWith(served)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'max-age=600',
  });
  res.end(readFileSync(file));
});
server.on('connection', (s) => {
  sockets.add(s);
  s.on('close', () => sockets.delete(s));
});
const listen = () => new Promise((resolve) => server.listen(PORT, resolve));
const stop = () =>
  new Promise((resolve) => {
    sockets.forEach((s) => s.destroy());
    server.close(() => resolve());
  });

// ── 결과 ──
let failed = 0;
const results = [];
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  results.push({ ok, what });
  if (!ok) failed += 1;
};

/** 문서가 새로 뜰 때마다 센다(같은 탭 sessionStorage). 새로고침이 되풀이되는지 본다 */
const COUNT_LOADS = `(() => { const n = Number(sessionStorage.getItem('__loads') ?? '0') + 1; sessionStorage.setItem('__loads', String(n)); })()`;

async function open(browser) {
  const p = await browser.newPage({ width: 375, height: 812 });
  await p.cdp('Page.addScriptToEvaluateOnNewDocument', { source: COUNT_LOADS });
  return p;
}
const go = async (p, waitMs) => {
  await p.cdp('Page.navigate', { url: URL_ });
  await sleep(waitMs);
};
const version = (p) =>
  p
    .eval(`document.querySelector('script[type="module"][src*="assets/index-"]')?.getAttribute('src') ?? null`)
    .then((src) => src?.match(/assets\/index-[^"']+\.js/)?.[0] ?? null)
    .catch(() => null);
const loads = (p) => p.eval(`Number(sessionStorage.getItem('__loads') ?? '0')`).catch(() => -1);
/** 처음 깔기: 서비스 워커가 이 페이지를 맡을 때까지(처음 연 페이지는 맡지 않을 수 있어 한 번 새로 연다) */
async function install(p) {
  await go(p, 2500);
  await p.eval(`navigator.serviceWorker.ready.then(() => true)`);
  await sleep(800);
  if (!(await p.eval(`navigator.serviceWorker.controller !== null`))) await go(p, 2500);
  return p.eval(`navigator.serviceWorker.controller !== null`);
}
const setVisibility = (p, state) =>
  p.eval(`(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => ${JSON.stringify(state)} });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${state === 'hidden'} });
    document.dispatchEvent(new Event('visibilitychange'));
    return true;
  })()`);

await listen();
try {
  // ── A. 다시 열면 새 버전 ──
  {
    console.log('A. 옛 버전을 쓰던 사람이 배포 뒤 다시 연다');
    const browser = await launch();
    try {
      deploy(OLD);
      const p1 = await open(browser);
      expect(await install(p1), 'A 옛 버전 서비스 워커가 페이지를 맡았다');
      expect((await version(p1)) === V_OLD, `A 처음에는 옛 버전 (${label(await version(p1))})`);
      await p1.close();

      deploy(NEW);
      const p2 = await open(browser);
      await go(p2, 400);
      const first = await version(p2);
      await sleep(7000);
      const settled = await version(p2);
      const n = await loads(p2);
      console.log(`     첫 그림: ${label(first)} → 손대지 않고 7초 뒤: ${label(settled)} · 문서 ${n}번 뜸`);
      expect(settled === V_NEW, `A 손대기 전에 새 버전이 된다 (${label(settled)})`);
      expect(n <= 2, `A 새로고침은 한 번까지 (문서 ${n}번)`);
      await sleep(3000);
      expect((await loads(p2)) === n, 'A 그 뒤 더 새로고침하지 않는다');
      await p2.close();

      // ── C. 오프라인 ──
      console.log('C. 서버를 끄고 연다');
      await stop();
      const p3 = await open(browser);
      await go(p3, 2500);
      const text = await p3.eval('document.body.innerText').catch(() => '');
      const v3 = await version(p3);
      expect(text.length > 20 && v3 !== null, `C 오프라인에서도 열린다 (${label(v3)}, 글 ${text.length}자)`);
      await p3.close();
      await listen();
    } finally {
      await browser.close();
    }
  }

  // ── B. 입력 중에는 바로 새로고침하지 않는다 ──
  {
    console.log('B. 입력하는 중에 새 버전이 온다');
    const browser = await launch();
    try {
      deploy(OLD);
      const p = await open(browser);
      expect(await install(p), 'B 옛 버전 서비스 워커가 페이지를 맡았다');
      // 기술 찾기 칸에 적는다(진짜 입력: 포인터와 글자)
      await p.eval(`location.hash = '#/tech'; true`);
      await sleep(900);
      const box = await p.eval(`(() => { const r = document.querySelector('input[type="search"], input')?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
      if (box !== null) {
        await p.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
        await p.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
      }
      await p.cdp('Input.insertText', { text: '안다리' });
      await sleep(300);
      const before = await loads(p);
      deploy(NEW);
      // 앱이 다시 앞으로 왔다(visible) → 새 버전이 있는지 확인한다
      await setVisibility(p, 'visible');
      await sleep(7000);
      const typed = await p.eval(`document.querySelector('input[type="search"], input')?.value ?? null`).catch(() => null);
      const vTyping = await version(p);
      console.log(`     입력 뒤 새 버전 배포·visible 7초: ${label(vTyping)} · 입력 「${typed}」 · 문서 ${await loads(p)}번`);
      expect((await loads(p)) === before && typed === '안다리', 'B 입력 중에는 새로고침하지 않고 적던 글이 남는다');
      const waiting = await p.eval(`navigator.serviceWorker.getRegistration().then((r) => r?.waiting !== null && r?.waiting !== undefined)`);
      console.log(`     새 서비스 워커 대기 중: ${waiting}`);
      // 뒤로 갔다 온다
      await setVisibility(p, 'hidden');
      await sleep(4000);
      const vBack = await version(p);
      console.log(`     hidden 뒤: ${label(vBack)} · 문서 ${await loads(p)}번`);
      expect(vBack === V_NEW, `B 뒤로 갔다 오면 새 버전 (${label(vBack)})`);
      expect((await loads(p)) <= before + 1, 'B 새로고침은 한 번까지');
      await p.close();
    } finally {
      await browser.close();
    }
  }

  // ── D. 저장하지 않은 입력(빠른 기록 시트) ──
  {
    console.log('D. 빠른 기록 시트에서 칩을 고른 채 새 버전이 온다');
    const browser = await launch();
    try {
      deploy(OLD);
      const p = await open(browser);
      expect(await install(p), 'D 옛 버전 서비스 워커가 페이지를 맡았다');
      await p.eval(`location.hash = '#/log'; true`);
      await sleep(1200);
      const chip = await p.eval(`(() => { const b = [...document.querySelectorAll('button[aria-pressed]')].find((x) => x.getAttribute('aria-label') === '업어치기'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      if (chip !== null) {
        await p.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: chip.x, y: chip.y, button: 'left', clickCount: 1 });
        await p.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: chip.x, y: chip.y, button: 'left', clickCount: 1 });
      }
      await sleep(400);
      const pressed = () =>
        p.eval(`[...document.querySelectorAll('button[aria-pressed]')].find((x) => x.getAttribute('aria-label') === '업어치기')?.getAttribute('aria-pressed') ?? null`).catch(() => null);
      expect((await pressed()) === 'true', 'D 칩 「업어치기」를 골랐다');
      const before = await loads(p);
      deploy(NEW);
      await setVisibility(p, 'visible');
      await sleep(7000);
      await setVisibility(p, 'hidden');
      await sleep(3000);
      await setVisibility(p, 'visible');
      await sleep(1500);
      const kept = await pressed();
      console.log(`     시트를 연 채 새 버전 배포 → visible → hidden → visible: ${label(await version(p))} · 칩 ${kept} · 문서 ${await loads(p)}번`);
      expect((await loads(p)) === before && kept === 'true', 'D 시트를 연 채면 hidden→visible에도 새로고침하지 않고 칩이 남는다');
      // 닫는다(「나중에」) → 다음 hidden에 바뀐다
      await p.click('나중에', 900);
      await setVisibility(p, 'hidden');
      await sleep(4000);
      const vAfter = await version(p);
      console.log(`     시트를 닫고 hidden: ${label(vAfter)} · 문서 ${await loads(p)}번`);
      expect(vAfter === V_NEW && (await loads(p)) === before + 1, `D 시트를 닫은 뒤의 hidden에는 새 버전 (${label(vAfter)})`);
      await p.close();
    } finally {
      await browser.close();
    }
  }
} finally {
  await stop().catch(() => undefined);
  rmSync(served, { recursive: true, force: true });
}

if (failed > 0) {
  console.error(`실패 ${failed}개`);
  if (!REPORT_ONLY) process.exit(1);
}
