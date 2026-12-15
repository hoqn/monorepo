#!/usr/bin/env node
/**
 * 디자인 개편 기준 캡처. 홈·기술 목록·기술 상세(업어치기)·용어 풀이를 폭 320(×568)·390(×844)으로,
 * 보이는 화면(`<화면>-<폭>.png`)과 전체 페이지(`<화면>-<폭>-full.png`)를 찍는다.
 *
 *   node scripts/shoot-redesign.mjs [기준 주소] [폴더 이름]   # docs/captures/<폴더 이름>/ (기본 redesign-before)
 *
 * 영상은 자동 재생을 끄고 찍는다(정지 화면만). 영상 칸 위치는 `video-rects.json`에 남긴다(비교에서 따로 적기).
 * 320·390 모든 캡처에서 문서 scrollWidth <= clientWidth를 보고, 넘치면 실패로 끝난다. 안쪽 스크롤 상자(overflow auto)가
 * 가로로 넘치면 경고로 적는다(2026-12-15 main: 상세의 영상 막대가 재생 전 표시 점을 화면 밖에 두어 본문이 옆으로 밀린다).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const DIR = process.argv[3] ?? 'redesign-before';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'captures', DIR); // 절대 경로면 그대로
mkdirSync(OUT, { recursive: true });

const SCREENS = [
  ['home', '#/'],
  ['tech', '#/tech'],
  ['detail-seoi-nage', '#/tech/seoi-nage'],
  ['glossary', '#/tech/glossary'],
];
const SIZES = [
  [320, 568],
  [390, 844],
];
// 같은 날짜로 고정(이번 주 계산이 날짜를 따른다). 전후를 같은 날 찍으면 같다.
const state = fixtureState({ autoplayVideo: false });

/** 가장 많이 스크롤되는 상자(앱은 Layout 본문이 스크롤한다)의 넘치는 높이 */
const extra = (p) =>
  p.eval(`(() => {
    const all = [document.scrollingElement, ...document.querySelectorAll('body *')];
    let best = 0;
    for (const el of all) {
      const s = getComputedStyle(el);
      if (el !== document.scrollingElement && !/(auto|scroll)/.test(s.overflowY)) continue;
      best = Math.max(best, el.scrollHeight - el.clientHeight);
    }
    return best;
  })()`);
const widthCheck = (p) =>
  p.eval(`(() => {
    const d = document.documentElement;
    const bad = [...document.querySelectorAll('*')].filter((el) => {
      const s = getComputedStyle(el);
      return /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth;
    }).map((el) => el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' ' + el.scrollWidth + '/' + el.clientWidth);
    return { sw: d.scrollWidth, cw: d.clientWidth, ok: d.scrollWidth <= d.clientWidth, bad };
  })()`);
const videoRects = (p) =>
  p.eval(`[...document.querySelectorAll('[data-video-stage]')].map((n) => { const r = n.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })`);

const browser = await launch();
let failed = 0;
const rects = {};
try {
  for (const [width, height] of SIZES) {
    for (const [name, hash] of SCREENS) {
      const p = await browser.newPage({ width, height });
      await seed(p, BASE, state);
      await p.goto(`${BASE}/${hash}`, 2500);
      const w1 = await widthCheck(p);
      rects[`${name}-${width}`] = await videoRects(p);
      await p.screenshot(join(OUT, `${name}-${width}.png`));

      const more = await extra(p);
      await p.cdp('Emulation.setDeviceMetricsOverride', { width, height: height + more, deviceScaleFactor: 2, mobile: true });
      await sleep(1200);
      const w2 = await widthCheck(p);
      rects[`${name}-${width}-full`] = await videoRects(p);
      await p.screenshot(join(OUT, `${name}-${width}-full.png`));

      const ok = w1.ok && w2.ok;
      if (!ok) failed += 1;
      const inner = [...new Set([...w1.bad, ...w2.bad])];
      console.log(`${ok ? '  ok  ' : '실패  '}${name}-${width} scrollWidth ${w1.sw}/${w1.cw} · 전체 ${height + more}px ${w2.sw}/${w2.cw}${inner.length > 0 ? ` · 경고(안쪽 스크롤 상자 가로 넘침): ${inner.join(' ')}` : ''}`);
      await p.close();
    }
  }
  writeFileSync(join(OUT, 'video-rects.json'), `${JSON.stringify(rects, null, 2)}\n`);
} finally {
  await browser.close();
}
if (failed > 0) {
  console.log(`실패 ${failed}`);
  process.exit(1);
}
