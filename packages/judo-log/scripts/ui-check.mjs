#!/usr/bin/env node
/**
 * 레이아웃 회귀 확인(헤드리스 Chrome). vitest에는 레이아웃 엔진이 없어서 실제 브라우저로 잰다.
 *
 *   node scripts/ui-check.mjs [기준 주소]      # 기본 http://localhost:5180 (dev 서버)
 *
 * 1. 가로 넘침: 폭 320·375·768·1280에서 주요 화면마다 `scrollWidth <= innerWidth`.
 * 2. 영상 상자: 같은 폭에서 재생 전(정지 화면)과 재생 후(iframe) 모두 높이 = 폭 × 9/16 (±2px),
 *    iframe이 상자와 같은 크기·같은 자리. 자동 재생 켬/끔 두 경우 모두.
 *    (4라운드 제보: iframe이 150px로 납작해져 2.75:1, 좌우 검은 띠, 아래 빈 칸)
 *
 * 실패가 하나라도 있으면 종료 코드 1. YouTube에 닿지 못하면(오프라인) 재생 후 검사는 건너뛴다고 알린다.
 */
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const WIDTHS = [320, 375, 768, 1280];
const ROUTES = [
  '#/',
  '#/tech',
  '#/tech/o-soto-gari',
  '#/tech/seoi-nage',
  '#/tech/de-ashi-harai',
  '#/tech/ashi-garami',
  '#/tech/glossary',
  '#/tech/basics',
  '#/settings',
  // 6라운드: 대련 계획 만들기(P1, 순간별 P2)
  '#/plan',
  '#/plan?moment=grip',
  '#/plan?moment=move',
  '#/plan?moment=chain',
  '#/plan?moment=defend',
];
const TOLERANCE = 2;

const failures = [];
const notes = [];
const fail = (msg) => {
  failures.push(msg);
  console.log(`  ✗ ${msg}`);
};
const pass = (msg) => console.log(`  ✓ ${msg}`);

async function videoBox(page) {
  return page.eval(`(() => {
    const stage = document.querySelector('[data-video-stage]');
    if (!stage) return null;
    const s = stage.getBoundingClientRect();
    const iframe = stage.querySelector('iframe');
    const f = iframe ? iframe.getBoundingClientRect() : null;
    return {
      stage: { w: s.width, h: s.height, x: s.left, y: s.top },
      iframe: f ? { w: f.width, h: f.height, x: f.left, y: f.top } : null,
    };
  })()`);
}

function checkRatio(label, box) {
  const want = (box.w * 9) / 16;
  if (Math.abs(box.h - want) > TOLERANCE) fail(`${label}: ${Math.round(box.w)}×${Math.round(box.h)} (16:9면 높이 ${Math.round(want)})`);
  else pass(`${label}: ${Math.round(box.w)}×${Math.round(box.h)}`);
}

async function waitForIframe(page, ms = 12000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const box = await videoBox(page);
    if (box?.iframe && box.iframe.h > 0) return box;
    await sleep(300);
  }
  return videoBox(page);
}

async function checkVideo(browser, width, autoplay) {
  const page = await browser.newPage({ width, height: 812 });
  try {
    await seed(page, BASE, fixtureState({ autoplayVideo: autoplay }));
    await page.goto(`${BASE}/#/tech/o-soto-gari`, autoplay ? 400 : 1200);
    const tag = `${width}px 자동재생 ${autoplay ? '켬' : '끔'}`;

    const before = await videoBox(page);
    if (before === null) {
      fail(`${tag}: 영상 상자를 못 찾았어요`);
      return;
    }
    checkRatio(`${tag} 재생 전 상자`, before.stage);

    if (!autoplay) await page.click('재생', 300);
    const after = await waitForIframe(page);
    if (!after?.iframe) {
      notes.push(`${tag}: iframe이 안 생겼어요(YouTube 연결 확인). 재생 후 검사를 건너뜀`);
      return;
    }
    checkRatio(`${tag} 재생 후 iframe`, after.iframe);
    const same =
      Math.abs(after.iframe.w - after.stage.w) <= TOLERANCE &&
      Math.abs(after.iframe.h - after.stage.h) <= TOLERANCE &&
      Math.abs(after.iframe.x - after.stage.x) <= TOLERANCE &&
      Math.abs(after.iframe.y - after.stage.y) <= TOLERANCE;
    if (same) pass(`${tag} iframe이 상자를 그대로 채움`);
    else fail(`${tag}: iframe ${JSON.stringify(after.iframe)} ≠ 상자 ${JSON.stringify(after.stage)}`);

    const o = await page.overflow();
    if (o.ok) pass(`${tag} 재생 후 가로 넘침 없음`);
    else fail(`${tag} 재생 후 가로 넘침 ${o.sw} > ${o.vw}: ${o.offenders.join(', ')}`);
  } finally {
    await page.close();
  }
}

async function checkOverflow(browser, width) {
  const page = await browser.newPage({ width, height: 812 });
  try {
    await seed(page, BASE, fixtureState({ autoplayVideo: false }));
    await page.goto(`${BASE}/#/`, 800);
    for (const route of ROUTES) {
      await page.hash(route, 700);
      const o = await page.overflow();
      if (o.ok) pass(`${width}px ${route} 가로 넘침 없음`);
      else fail(`${width}px ${route} 가로 넘침 ${o.sw} > ${o.vw}: ${o.offenders.join(', ')}`);
    }
  } finally {
    await page.close();
  }
}

const browser = await launch();
try {
  for (const width of WIDTHS) {
    console.log(`\n[${width}px]`);
    await checkOverflow(browser, width);
    await checkVideo(browser, width, true);
    await checkVideo(browser, width, false);
  }
} finally {
  await browser.close();
}

notes.forEach((n) => console.log(`  · ${n}`));
console.log(failures.length === 0 ? '\n통과' : `\n실패 ${failures.length}건`);
process.exit(failures.length === 0 ? 0 : 1);
