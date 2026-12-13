#!/usr/bin/env node
/**
 * 「영상 준비 중」이 긴 이유 측정(스펙 7-3 질문 1·2). 데스크톱 Chrome 헤드리스 + 모바일 흉내 + 네트워크 제한.
 * 결과로 동작을 바꾸지 않는다(측정만). 결론은 HANDOFF 「측정」.
 *
 *   node scripts/measure-video-ready.mjs [기준 주소] [반복 수]   # 표준 출력에 TSV, MEASURE_OUT 폴더에 JSON
 *
 * 한 번 = 새 탭에서 기술 목록(#/tech)을 띄우고 2초 뒤 업어치기 상세로 해시 이동. 그때를 0으로
 *   api     window.YT.Player가 생긴 때(IFrame API 스크립트 + www-widgetapi)
 *   ready   플레이어가 명령을 받는 때(YT.get(iframe.id).getPlayerState가 생긴 때)
 *   playing 처음 재생 상태(1)가 된 때 ← 여기까지가 「불러오기」
 *   reveal  덮개가 걷힌 때(정지 화면 층 opacity 0) ← playing부터 여기까지가 「덮개」(REVEAL_AFTER_PLAYING_MS)
 * 칸: 네트워크(fast3g·wifi) × 미리 불러오기(none·preload: 목록에서 iframe_api를 미리 넣고 YT.Player가 생길 때까지 기다림)
 *    × 캐시(cold: 캐시 끔 = 처음 여는 사람, warm: 캐시 켬 + 같은 브라우저에서 한 번 미리 연 뒤).
 *
 * 한계: 데스크톱 CPU를 4배 느리게 할 뿐 실제 휴대전화가 아니다. iOS Safari(WebKit)는 재지 못한다.
 * YouTube iframe이 같은 프로세스에서 돌도록 사이트 격리를 끈다(그래야 iframe 요청에도 네트워크 제한이 걸린다).
 * 안드로이드 저사양 기기도 사이트 격리를 일부만 쓰지만, 데스크톱과는 다르다.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const REPS = Number(process.argv[3] ?? 4);
const OUT = process.env.MEASURE_OUT ?? '/tmp/judo-measure';
mkdirSync(OUT, { recursive: true });

const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
/** DevTools 「Fast 3G」 값 그대로, 와이파이는 DevTools에 없어 흔한 집 와이파이 값으로 */
const NETWORKS = {
  fast3g: { latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 },
  wifi: { latency: 20, downloadThroughput: 3750000, uploadThroughput: 1875000 },
};

const PROBE_INSTALL = `(() => {
  const t0 = performance.now();
  const m = { api: null, ready: null, playing: null, reveal: null };
  window.__m = m;
  const id = setInterval(() => {
    const now = performance.now() - t0;
    if (m.api === null && window.YT && window.YT.Player) m.api = now;
    const f = document.querySelector('[data-video-stage] iframe');
    let pl = null;
    try { pl = f && window.YT && YT.get ? YT.get(f.id) : null; } catch {}
    if (m.ready === null && pl && typeof pl.getPlayerState === 'function') m.ready = now;
    if (m.playing === null && pl && typeof pl.getPlayerState === 'function' && pl.getPlayerState() === 1) m.playing = now;
    const img = document.querySelector('[data-video-stage] img');
    if (m.reveal === null && img && img.parentElement.style.opacity === '0') m.reveal = now;
    if (m.reveal !== null || now > 90000) clearInterval(id);
  }, 16);
  location.hash = '#/tech/seoi-nage';
  return true;
})()`;

const PRELOAD = `(async () => {
  if (!(window.YT && window.YT.Player)) {
    await new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
      const id = setInterval(() => { if (window.YT && window.YT.Player) { clearInterval(id); resolve(); } }, 20);
    });
  }
  return true;
})()`;

const browser = await launch({ args: ['--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process'] });
const rows = [];
const startedAt = new Date().toISOString();

async function once({ net, preload, cache }) {
  const p = await browser.newPage({ width: 375, height: 812 });
  await p.cdp('Emulation.setUserAgentOverride', { userAgent: ANDROID_UA, platform: 'Android' });
  await p.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.cdp('Emulation.setCPUThrottlingRate', { rate: 4 });
  await seed(p, BASE, fixtureState({ autoplayVideo: true }));
  await p.cdp('Network.setCacheDisabled', { cacheDisabled: cache === 'cold' });
  await p.goto(`${BASE}/#/tech`, 1500);
  // 앱 번들은 제한 없이 받고(측정 밖), 상세로 가기 직전부터 제한한다. 미리 불러오기는 제한 아래에서
  await p.cdp('Network.emulateNetworkConditions', { offline: false, ...NETWORKS[net] });
  if (preload) await p.eval(PRELOAD);
  await sleep(2000);
  const wall = new Date().toISOString();
  await p.eval(PROBE_INSTALL);
  const end = Date.now() + 90000;
  let m = null;
  while (Date.now() < end) {
    m = await p.eval('window.__m');
    if (m.reveal !== null) break;
    await sleep(250);
  }
  await p.close();
  return { net, preload: preload ? 'preload' : 'none', cache, wall, ...m };
}

try {
  // warm 칸을 위해 한 번 미리 연다(측정하지 않음)
  await once({ net: 'wifi', preload: false, cache: 'warm' });
  const cells = [];
  for (const net of ['wifi', 'fast3g'])
    for (const cache of ['cold', 'warm'])
      for (const preload of [false, true]) cells.push({ net, preload, cache });
  console.log(['net', 'cache', 'preload', 'rep', 'wall', 'api', 'ready', 'playing', 'reveal', 'loading', 'cover'].join('\t'));
  // 칸을 번갈아 돈다(시간에 따른 네트워크 흔들림이 한 칸에 몰리지 않게)
  for (let rep = 1; rep <= REPS; rep += 1) {
    for (const cell of cells) {
      const r = await once(cell);
      const loading = r.playing;
      const cover = r.reveal !== null && r.playing !== null ? r.reveal - r.playing : null;
      rows.push({ ...r, rep, loading, cover });
      const f = (v) => (v === null ? '-' : (v / 1000).toFixed(2));
      console.log([r.net, r.cache, r.preload, rep, r.wall, f(r.api), f(r.ready), f(r.playing), f(r.reveal), f(loading), f(cover)].join('\t'));
    }
  }
} finally {
  await browser.close();
  writeFileSync(join(OUT, 'video-ready.json'), JSON.stringify({ startedAt, endedAt: new Date().toISOString(), base: BASE, rows }, null, 2));
}
