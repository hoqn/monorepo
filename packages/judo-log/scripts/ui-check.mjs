#!/usr/bin/env node
/**
 * 레이아웃 회귀 확인(헤드리스 Chrome). vitest에는 레이아웃 엔진이 없어서 실제 브라우저로 잰다.
 *
 *   node scripts/ui-check.mjs [기준 주소]      # 기본 http://localhost:5180 (dev 서버)
 *
 * 1. 가로 넘침: 폭 320·375·768·1280에서 주요 화면마다 `scrollWidth <= innerWidth`.
 * 2. 영상 상자: 같은 폭에서 재생 전(정지 화면)과 재생 후(iframe) 모두 높이 = max(폭 × 9/16, 200) (±2px, YouTube 최소 200×200),
 *    iframe이 상자와 같은 크기·같은 자리. 자동 재생 켬/끔 두 경우 모두.
 *    (4라운드 제보: iframe이 150px로 납작해져 2.75:1, 좌우 검은 띠, 아래 빈 칸)
 *
 * 3. 7라운드 회고 연결: 계획이 있는 빠른 기록 시트, 정리 「계획 돌아보기」(RP), 정리 끝도 1과 같이 잰다.
 *
 * 4. 누르는 것 높이(스펙 11 3장): 폭 320·375에서 주요 화면과 설정 확인 시트의 단추·탭·라디오가 모두 44px 이상.
 *    ClickableCard의 보이지 않는 1px 단추는 카드 전체를 재고 건너뛴다(`small-targets.mjs`). 건너뛴 목록은 따로 찍고,
 *    「기본기 보기」「용어 보기」 말고 다른 것이 끼면 실패.
 *
 * 실패가 하나라도 있으면 종료 코드 1. YouTube에 닿지 못하면(오프라인) 재생 후 검사는 건너뛴다고 알린다.
 */
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';
import { smallTargets } from './small-targets.mjs';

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
  // 7라운드: 빠른 기록(관찰 계획 칩), 검증 데이터가 있는 톱니 시트
  '#/log',
];
const TOLERANCE = 2;
/** 누르는 높이를 재는 폭 */
const TARGET_WIDTHS = [320, 375];
/** 건너뛰어도 되는 1px 단추(ClickableCard). 다른 것이 생기면 실패 */
const KNOWN_PROXIES = ['ClickableCard: 기본기 보기 ', 'ClickableCard: 용어 보기 ', 'DateInput: 달력 열기 '];
const skippedProxies = new Set();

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
  // YouTube API 최소 크기 200×200(docs/content/youtube-policy-check.md). 16:9 높이가 모자라면 200
  const want = Math.max((box.w * 9) / 16, 200);
  if (Math.abs(box.h - want) > TOLERANCE) fail(`${label}: ${Math.round(box.w)}×${Math.round(box.h)} (기대 높이 ${Math.round(want)})`);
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
      if (TARGET_WIDTHS.includes(width)) await checkTargets(page, `${width}px ${route}`);
    }
  } finally {
    await page.close();
  }
}

async function checkTargets(page, label) {
  const { small, skipped } = await smallTargets(page);
  skipped.forEach((s) => skippedProxies.add(s.replace(/ \d+×\d+$/, '')));
  const unknown = skipped.filter((s) => !KNOWN_PROXIES.some((k) => s.startsWith(k)));
  if (small.length === 0 && unknown.length === 0) pass(`${label} 누르는 것 44px 이상`);
  else fail(`${label} 작은 단추 ${JSON.stringify([...small, ...unknown])}`);
}

/** 설정의 두 확인(백업 가져오기는 파일이 있어야 떠서 지우기만): 시트로 뜨고 단추 44px(스펙 11 3-3) */
async function checkSettingsConfirm(browser, width) {
  const page = await browser.newPage({ width, height: 812 });
  try {
    await seed(page, BASE, fixtureState({ autoplayVideo: false }));
    await page.goto(`${BASE}/#/settings`, 900);
    await page.click('모든 데이터 지우기', 700);
    const sheet = await page.eval(`(() => {
      const d = [...document.querySelectorAll('[role="alertdialog"]')].find((n) => n.textContent.includes('모든 데이터를 지울까요?'));
      if (!d) return null;
      return [...d.querySelectorAll('button')].map((b) => [b.textContent.trim(), Math.round(b.getBoundingClientRect().height)]);
    })()`);
    if (sheet === null) fail(`${width}px 설정 지우기 확인이 안 떴어요`);
    else if (sheet.every(([, h]) => h >= 44)) pass(`${width}px 설정 지우기 확인 단추 ${JSON.stringify(sheet)}`);
    else fail(`${width}px 설정 지우기 확인 단추가 작아요 ${JSON.stringify(sheet)}`);
  } finally {
    await page.close();
  }
}

/** 계획이 있는 사용자: 오늘 기록 하나가 정리 전이고, 탈의실에서 칩을 골랐다 */
function planState() {
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ago = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  };
  const base = fixtureState({ autoplayVideo: false });
  const today = iso(new Date());
  const plan = {
    id: 'plan-seoi',
    kind: 'moment',
    moment: 'move',
    shape: 'full',
    techniqueId: 'seoi-nage',
    trigger: { text: '앞으로 끌려 나오면', origin: { kind: 'guide', techniqueId: 'seoi-nage', field: 'trigger', index: 0, sourceIds: ['x'] } },
    sentence: '앞으로 끌려 나오면 업어치기',
    isEdited: false,
    createdAt: ago(20).toISOString(),
    origin: 'builder',
    status: 'active',
    windowStart: iso(ago(20)),
    questionIds: [],
  };
  const check = (id, n, reach, sessionId) => ({ id, planId: plan.id, sessionId, date: iso(ago(n)), reach, blankMoments: [], editedIn: 'quick-log' });
  return {
    ...base,
    sessions: [
      ...base.sessions.map((x) => ({ ...x, unknownNotes: [], organizedAt: x.date })),
      { id: 's-today', date: today, techniqueIds: ['seoi-nage'], unknownNotes: [] },
    ],
    plans: [plan],
    planChecks: [check('c1', 8, 'missed', 's-old'), check('c2', 0, 'missed', 's-today')],
  };
}

/** 흐름 화면(주소만으로 못 가는 곳): 빠른 기록(계획 칩), 정리 RP, R4 */
async function checkPlanFlows(browser, width) {
  const page = await browser.newPage({ width, height: 812 });
  const check = async (label) => {
    const o = await page.overflow();
    if (o.ok) pass(`${width}px ${label} 가로 넘침 없음`);
    else fail(`${width}px ${label} 가로 넘침 ${o.sw} > ${o.vw}: ${o.offenders.join(', ')}`);
  };
  try {
    await seed(page, BASE, planState());
    await page.goto(`${BASE}/#/log`, 1000);
    await check('빠른 기록(계획 칩)');
    await page.goto(`${BASE}/#/organize`, 1000);
    await page.eval(`(() => {
      const el = document.querySelector('textarea');
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, '메모');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await sleep(300);
    await page.click('정리 끝내기', 900);
    await check('정리 계획 돌아보기');
    // 정리는 늘 「정리 끝」(Handoff)에서 끝난다. 다음 계획(R4)은 정리 흐름에서 뺐다(스펙 8-2)
    const done = await page.eval(`document.body.innerText.includes('이번 주로')`);
    if (!done) fail(`${width}px 정리 끝 화면이 안 나왔어요`);
    await check('정리 끝');
  } finally {
    await page.close();
  }
}

const browser = await launch();
try {
  for (const width of WIDTHS) {
    console.log(`\n[${width}px]`);
    await checkOverflow(browser, width);
    await checkPlanFlows(browser, width);
    if (TARGET_WIDTHS.includes(width)) await checkSettingsConfirm(browser, width);
    await checkVideo(browser, width, true);
    await checkVideo(browser, width, false);
  }
} finally {
  await browser.close();
}

console.log(`\n건너뛴 덧단추(부모를 잼): ${[...skippedProxies].join(', ') || '없음'}`);
notes.forEach((n) => console.log(`  · ${n}`));
console.log(failures.length === 0 ? '\n통과' : `\n실패 ${failures.length}건`);
process.exit(failures.length === 0 ? 0 : 1);
