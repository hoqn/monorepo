#!/usr/bin/env node
/**
 * 9차 써 보기 1: 영상이 「준비 중…」일 때 장면 칩을 누르면, 다시 누르지 않아도 준비되는 대로 그 자리로 간다(실제 YouTube).
 *   node scripts/check-pending-scene.mjs [주소]
 * 스미가에시 상세를 열고 머리말이 「준비 중…」인 동안 「짓기」를 누른 뒤 기다린다. 막대 손잡이가 짓기 자리(±1초)에 서고
 * 「준비 중…」이 걷히면 통과. 누른 직후·간 뒤 화면을 pending-scene-*.png로 찍는다. 다르면 실패.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });
// 실제 영상 시각을 읽으려고 iframe 안 <video>에 닿게 한다(확인용 브라우저에서만)
const browser = await launch({ args: ['--disable-web-security', '--disable-site-isolation-trials', '--user-data-dir=/tmp/judo-pending-scene'] });
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const chips = `[...document.querySelectorAll('[role="group"][aria-label="바로 가기"] button')]`;
const read = (p) =>
  p.eval(`(() => {
    const s = document.querySelector('[role="slider"]');
    const status = document.querySelector('[data-mark-status]');
    return {
      pos: s ? Number(s.getAttribute('aria-valuenow')) : null,
      video: (() => { try { const v = document.querySelector('iframe')?.contentDocument?.querySelector('video'); return v ? { t: Math.round(v.currentTime * 10) / 10, paused: v.paused } : null; } catch (e) { return 'x'; } })(),
      preparing: status ? getComputedStyle(status).visibility === 'visible' : false,
      pressed: ${chips}.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()),
    };
  })()`);
try {
  for (const [label, delay] of (process.env.DELAYS ?? '300,2500').split(',').map((d, i) => [i === 1 ? 'late' : `d${d}`, Number(d)])) {
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: true }));
    // 느린 망(DevTools 「Fast 3G」): 재생은 시작했는데 화면이 늦게 따라오는 동안 누르는 경우
    if (process.env.SLOW === '1') await p.cdp('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1024 * 1024) / 8 * 0.9, uploadThroughput: (750 * 1024) / 8 * 0.9 });
    if (process.env.HALF === '1') await p.eval(`localStorage.setItem('judo-log:video-half-speed', 'true'); true`);
    await p.goto(`${BASE}/#/tech/sumi-gaeshi`, 200);
    // 칩이 생길 때까지
    for (let i = 0; i < 50 && !(await p.eval(`${chips}.length > 0`)); i += 1) await sleep(100);
    if (process.env.SCROLL !== undefined) {
      // 「들은 답」에서 들어와 아래로 내렸다가 다시 올라와 누르는 경우(S씨 9차): 영상이 화면 밖에서 멈췄다 돌아온다
      const [down, up] = process.env.SCROLL.split(':').map(Number);
      await sleep(down);
      await p.eval(`(() => { const el = [...document.querySelectorAll('.astryx-layout-content')].find((e) => e.clientHeight > 0); el.scrollTop = el.scrollHeight; return true; })()`);
      await sleep(up);
      await p.eval(`(() => { const el = [...document.querySelectorAll('.astryx-layout-content')].find((e) => e.clientHeight > 0); el.scrollTop = 0; return true; })()`);
    }
    await sleep(delay);
    const before = await read(p);
    const at = await p.eval(`(() => { const b = ${chips}.find((n) => n.textContent.trim() === '짓기'); b.click(); return true; })()`);
    await sleep(200);
    const pressedNow = await read(p);
    if (label === 'late') await p.screenshot(join(OUT, 'pending-scene-1-pressed.png'));
    let last = pressedNow;
    const started = Date.now();
    while (Date.now() - started < Number(process.env.WAIT ?? 20000)) {
      await sleep(500);
      last = await read(p);
      if (!last.preparing && last.video?.t !== undefined && Math.abs(last.video.t - 17) < 1.5) break;
    }
    await sleep(800);
    last = await read(p);
    if (label === 'late') await p.screenshot(join(OUT, 'pending-scene-2-arrived.png'));
    console.log(label, JSON.stringify({ before, pressedNow, last, at }));
    expect(before.preparing, `${label}: 누를 때 「준비 중…」`);
    expect(pressedNow.pressed.includes('짓기'), `${label}: 누른 칩이 눌린 표시로 기다림`);
    expect(!last.preparing && last.video?.t !== undefined && Math.abs(last.video.t - 17) < 1.5 && last.video.paused, `${label}: 다시 안 눌러도 짓기 자리로 (영상 ${JSON.stringify(last.video)}, 손잡이 ${last.pos})`);
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
