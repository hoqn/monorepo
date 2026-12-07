#!/usr/bin/env node
/**
 * 8라운드(디자인 라운드 6: apple-design 기준 점검) 전후 스크린샷과 수치. 375×812.
 *
 *   node scripts/shoot-r8.mjs before|after [기준 주소]   # docs/design-pass/r8-<before|after>-*.png
 *   node scripts/shoot-r8.mjs motion [기준 주소]         # 흐름 들어가기·다음 단계 움직임 수치와 중간 프레임(1/10 속도),
 *                                                       # 시트 끌어 닫기(빠르게 튕김) 실측. r8-frames-*.png
 *
 * 수치(콘솔)
 * - 이번 주 본문 전체 높이와 첫 화면(Dock 위)에 들어오는 덩어리
 * - 영상: 재생 요청부터 덮개가 걷힐 때까지 무엇이 보이는지(0.5·2·4초)
 * - 시트: 손으로 끌어 닫을 수 있는지(purpose), 닫힘 곡선
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const MODE = process.argv[2] ?? 'after';
const BASE = (process.argv[3] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const TODAY = iso(new Date());

const guide = (techniqueId, index = 0) => ({ kind: 'guide', techniqueId, field: 'trigger', index, sourceIds: ['x'] });
const MOVE_PLAN = {
  id: 'plan-move',
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'o-uchi-gari',
  trigger: { text: '다리 넓게 벌어지면', origin: guide('o-uchi-gari') },
  cue: { text: '깊이 디뎌 크게 후리기', origin: { ...guide('o-uchi-gari'), field: 'cue' } },
  sentence: '다리 넓게 벌어지면 안다리',
  isEdited: false,
  createdAt: daysAgo(20).toISOString(),
  origin: 'builder',
  status: 'active',
  windowStart: iso(daysAgo(20)),
  questionIds: [],
};
const SEOI_PLAN = {
  ...MOVE_PLAN,
  id: 'plan-seoi',
  techniqueId: 'seoi-nage',
  trigger: { text: '앞으로 끌려 나오면', origin: guide('seoi-nage') },
  cue: { text: '쓰리테 위팔은 어깨 높이', origin: { ...guide('seoi-nage'), field: 'cue' } },
  sentence: '앞으로 끌려 나오면 업어치기',
};
const check = (id, planId, n, reach, sessionId = `s-${id}`) => ({
  id,
  planId,
  sessionId,
  date: iso(daysAgo(n)),
  reach,
  blankMoments: [],
  editedIn: 'quick-log',
});
const pending = { id: 's-today', date: TODAY, techniqueIds: ['o-uchi-gari'], unknownNotes: [] };
const organized = (s) => ({ ...s, sessions: s.sessions.map((x) => ({ ...x, unknownNotes: [], organizedAt: x.date })) });

const states = {
  observe: () => fixtureState(),
  none: () => ({ ...fixtureState(), plans: [{ ...MOVE_PLAN, status: 'graduated', endedAt: iso(daysAgo(1)) }] }),
  plan: () => ({ ...fixtureState(), plans: [MOVE_PLAN], planChecks: [check('c1', 'plan-move', 3, 'tried-blocked')] }),
  next: () => ({
    ...fixtureState(),
    plans: [MOVE_PLAN],
    planChecks: [check('c1', 'plan-move', 8, 'tried'), check('c2', 'plan-move', 3, 'tried')],
  }),
  'organize-easier': () => {
    const s = organized(fixtureState());
    return {
      ...s,
      sessions: [...s.sessions, { ...pending, techniqueIds: ['seoi-nage'] }],
      plans: [SEOI_PLAN],
      planChecks: [check('c1', 'plan-seoi', 8, 'missed')],
    };
  },
  'organize-next': () => {
    const s = organized(fixtureState());
    return {
      ...s,
      sessions: [...s.sessions, pending],
      plans: [MOVE_PLAN],
      planChecks: [check('c1', 'plan-move', 8, 'tried'), check('c2', 'plan-move', 0, 'tried-blocked', 's-today')],
    };
  },
  /** 정리할 것이 없고 복습만 있는 사용자 */
  organized: () => ({ ...organized(fixtureState()), plans: [MOVE_PLAN], planChecks: [] }),
};

const browser = await launch();
const notes = [];

async function open(stateName, hash = '#/', opts = {}) {
  const p = await browser.newPage({ width: 375, height: 812, ...opts });
  await seed(p, BASE, states[stateName]());
  await p.goto(`${BASE}/${hash}`, 1200);
  return p;
}

async function shoot(p, name) {
  const file = `r8-${MODE}-${name}.png`;
  await p.screenshot(join(OUT, file));
  console.log(file);
}

async function type(p, selector, text) {
  await p.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
}

/** 이번 주 본문: 전체 높이, Dock 위 첫 화면 높이, 덩어리별 위쪽 y(본문 스크롤 0 기준) */
const weekLayout = (p) =>
  p.eval(`(() => {
    const footer = document.querySelector('.astryx-layout-footer');
    const fold = footer ? Math.round(footer.getBoundingClientRect().top) : innerHeight;
    const scroller = [...document.querySelectorAll('*')].find((e) => {
      const c = getComputedStyle(e);
      return /(auto|scroll)/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1;
    });
    const top = scroller ? scroller.getBoundingClientRect().top : 0;
    const st = scroller ? scroller.scrollTop : 0;
    const heads = [...document.querySelectorAll('h2, h3')]
      .filter((h) => h.closest('dialog') === null)
      .map((h) => ({ text: h.textContent.trim().slice(0, 14), top: Math.round(h.getBoundingClientRect().top - top + st) }));
    return { total: scroller ? scroller.scrollHeight : fold, view: scroller ? scroller.clientHeight : fold, heads };
  })()`);

const ANIMS = `document.getAnimations().map((a) => {
  const e = a.effect;
  const kf = (e?.getKeyframes?.() ?? []).map((k) => [k.opacity, k.transform].filter((v) => v !== undefined).join(' ')).join(' → ');
  const t = e?.getTiming?.() ?? {};
  return { duration: t.duration, easing: t.easing, kf };
})`;

/** 시트 손잡이를 아래로 빠르게 끈다(손가락 흉내: 포인터 이벤트 터치). 닫히면 true */
async function flickDown(p) {
  const at = await p.eval(`(() => {
    const d = [...document.querySelectorAll('dialog')].find((x) => x.open);
    const h = d?.querySelector('[style*="grab"]') ?? d?.querySelector('.astryx-bottom-sheet');
    const r = h.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + 6 };
  })()`);
  await p.cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
  for (let i = 1; i <= 6; i += 1) {
    await p.cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + i * 30 }] });
    await sleep(12);
  }
  await p.cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(700);
  return p.eval(`![...document.querySelectorAll('dialog')].some((x) => x.open)`);
}

if (MODE === 'motion') {
  try {
    // 흐름 들어가기: Dock 「정리하기」 → 정리(rise). 1/10 속도로 중간 프레임
    const p = await open('organize-easier');
    await p.cdp('Animation.enable');
    await p.cdp('Animation.setPlaybackRate', { playbackRate: 0.1 });
    await p.eval(`[...document.querySelectorAll('.astryx-layout-footer button')][0].click(); true`);
    await sleep(40);
    notes.push(`흐름 들어가기: ${JSON.stringify(await p.eval(ANIMS))}`);
    for (const t of [300, 900]) {
      await sleep(t === 300 ? 260 : 600);
      await p.screenshot(join(OUT, `r8-frames-flow-rise-${t / 10}ms.png`));
      console.log(`r8-frames-flow-rise-${t / 10}ms.png`);
    }
    await p.cdp('Animation.setPlaybackRate', { playbackRate: 1 });
    await sleep(400);
    // 다음 단계: 기술 정리 → 계획 돌아보기(next)
    await type(p, 'textarea', '안쪽으로 깊이 디뎠어요');
    await p.cdp('Animation.setPlaybackRate', { playbackRate: 0.1 });
    await p.eval(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '정리 끝내기').click(); true`);
    await sleep(40);
    notes.push(`다음 단계: ${JSON.stringify(await p.eval(ANIMS))}`);
    await sleep(500);
    await p.screenshot(join(OUT, 'r8-frames-flow-next-50ms.png'));
    console.log('r8-frames-flow-next-50ms.png');
    await p.close();

    // 시트 끌어 닫기
    for (const [state, hash, label, pick] of [
      ['plan', '#/plan/change', '계획 바꾸기(목록)', null],
      ['plan', '#/log', '빠른 기록(빈 상태)', null],
      ['plan', '#/log', '빠른 기록(칩 고름)', '안다리후리기'],
    ]) {
      const q = await open(state, hash);
      await sleep(1000);
      if (pick !== null) await q.click(pick, 300);
      await q.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      const closed = await flickDown(q);
      notes.push(`시트 끌어 닫기 · ${label}: ${closed ? '닫힘' : '안 닫힘'}`);
      await q.close();
    }
  } finally {
    await browser.close();
  }
  console.log('\n수치');
  notes.forEach((n) => console.log(`  ${n}`));
  process.exit(0);
}

try {
  // ── 1. 이번 주 ──
  for (const name of ['observe', 'plan', 'next', 'none']) {
    const p = await open(name);
    await shoot(p, `week-${name}`);
    const l = await weekLayout(p);
    notes.push(`이번 주(${name}) 본문 높이 ${l.total}px, 보이는 본문 ${l.view}px · ${l.heads.map((h) => `${h.text}@${h.top}`).join(' · ')}`);
    if (name === 'plan') {
      await p.scrollTo('사범님께 물을 것');
      await shoot(p, 'week-questions');
    }
    await p.close();
  }

  // ── 2. 계획 만들기 첫 단계 · 바꾸기 시트 ──
  {
    const p = await open('none');
    await p.click('대련 계획 세우기 · 약 1분', 1200);
    await shoot(p, 'builder-p1');
    await p.close();
    const c = await open('plan');
    await c.click('바꾸기', 1500);
    await shoot(c, 'change-sheet');
    await c.close();
  }

  // ── 3. 빠른 기록 ──
  {
    const p = await open('plan', '#/log');
    await p.click('안다리후리기', 300);
    await p.click('한 번 걸어 봤어요', 300);
    await shoot(p, 'quicklog');
    await p.close();
  }

  // ── 4. 정리 → 회고 → 다음 계획 ──
  {
    const p = await open('organize-easier', '#/organize');
    await shoot(p, 'organize');
    await type(p, 'textarea', '안쪽으로 깊이 디뎠어요');
    await p.click('정리 끝내기', 900);
    await shoot(p, 'reflect');
    await p.click('신호가 안 보였어요', 400);
    await p.click('다음', 900);
    await shoot(p, 'next-plan-easier');
    await p.close();
    const q = await open('organize-next', '#/organize');
    await type(q, 'textarea', '안쪽으로 깊이 디뎠어요');
    await q.click('정리 끝내기', 900);
    await q.click('다음', 900);
    await shoot(q, 'next-plan-next');
    await q.close();
  }

  // ── 5. 복습 ──
  {
    const p = await open('organized', '#/review', {});
    await sleep(500);
    await shoot(p, 'review');
    await p.close();
  }

  // ── 6. 기술 ──
  {
    const p = await open('plan', '#/tech');
    await shoot(p, 'tech');
    await p.close();
    const d = await open('plan', '#/tech/o-soto-gari');
    await sleep(300);
    await shoot(d, 'detail-video-loading');
    await sleep(6500);
    await shoot(d, 'detail-video-playing');
    await d.scrollTo('가이드');
    await shoot(d, 'detail-guide');
    await d.close();
    const s = await open('plan', '#/tech/seoi-nage');
    await shoot(s, 'detail-seoi');
    await s.close();
  }

  // ── 7. 톱니 시트 ──
  {
    const p = await open('plan', '#/settings', {});
    await sleep(600);
    await shoot(p, 'settings');
    const sheets = await p.eval(`[...document.querySelectorAll('dialog')].map((d) => ({ label: d.getAttribute('aria-label'), open: d.open }))`);
    notes.push(`시트: ${JSON.stringify(sheets)}`);
    await p.close();
  }
} finally {
  await browser.close();
}

console.log('\n수치');
notes.forEach((n) => console.log(`  ${n}`));
