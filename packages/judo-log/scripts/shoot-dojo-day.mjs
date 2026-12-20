#!/usr/bin/env node
/**
 * 「도장 가는 날」 카드(질문 알림 1단계) 화면 확인. 375×812로 찍는다(docs/design-pass/dojo-day-*.png).
 *   node scripts/shoot-dojo-day.mjs [주소]
 * 오늘 요일을 수련 요일로 둔 저장 상태로 연다. 기대와 다르면 실패로 끝난다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');
const SIZE = { width: 375, height: 812 };
/** 오늘을 수련일로. 오늘 기록이 없게 fixture 기록(3일 전·8일 전)은 그대로 */
const dojoToday = (questions) => {
  const state = fixtureState({ questions });
  state.settings.trainingWeekdays = [new Date().getDay()];
  return state;
};
async function open(state) {
  const p = await browser.newPage(SIZE);
  await seed(p, BASE, state);
  await p.goto(`${BASE}/#/`, 1500);
  return p;
}
/** 본문 스크롤 상자 안에서 「사범님께 물을 것」 머리가 맨 위 근처인가 */
const questionHeadTop = (p) =>
  p.eval(`(() => {
    const sc = [...document.querySelectorAll('.astryx-layout-content')].filter((el) => el.clientHeight > 0 && !el.closest('[role="dialog"]')).at(-1);
    const h = [...document.querySelectorAll('h3')].find((n) => n.textContent.trim() === '사범님께 물을 것');
    return Math.round(h.getBoundingClientRect().top - sc.getBoundingClientRect().top);
  })()`);

try {
  // ── 당일 · 물을 것 2개 ──
  {
    const p = await open(dojoToday(true));
    let t = await body(p);
    expect(t.includes('오늘 도장 가는 날 · 사범님께 물을 것 2개'), '당일 카드 문구');
    const o = await p.overflow();
    expect(o.ok, `넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
    await p.screenshot(join(OUT, 'dojo-day-375-today.png'));
    await p.click('오늘 도장 가는 날 · 사범님께 물을 것 2개', 600);
    const top = await questionHeadTop(p);
    expect(top >= 0 && top < 60, `누르면 물을 것 머리가 맨 위(${top})`);
    t = await body(p);
    expect(t.includes('업어치기가 막혔을 때'), '물을 것 펼친 상태');
    await p.screenshot(join(OUT, 'dojo-day-375-today-open.png'));
    await p.click('오늘은 그만 보기', 400);
    t = await body(p);
    expect(!t.includes('오늘 도장 가는 날 ·'), '「오늘은 그만 보기」를 누르면 사라짐');
    await p.goto(`${BASE}/#/`, 1200);
    t = await body(p);
    expect(!t.includes('오늘 도장 가는 날 ·'), '다시 열어도 그날은 안 보임');
  }
  // ── 접어 둔 목록 + 카드 탭 → 펼치고, 펼친 것을 기억(7차 써 보기 8) ──
  {
    const p = await open(dojoToday(true));
    await p.eval(`localStorage.setItem('judo-log:questions-collapsed', 'true'); true`);
    await p.goto(`${BASE}/#/`, 1200);
    let t = await body(p);
    expect(!t.includes('업어치기가 막혔을 때'), '접어 둔 목록은 접혀 있음');
    await p.click('오늘 도장 가는 날 · 사범님께 물을 것 2개', 600);
    const top = await questionHeadTop(p);
    t = await body(p);
    expect(t.includes('업어치기가 막혔을 때') && top >= 0 && top < 60, `접어 둔 목록도 카드를 누르면 펼치고 머리가 맨 위(${top})`);
    const pref = await p.eval(`localStorage.getItem('judo-log:questions-collapsed')`);
    expect(pref === null, `카드로 펼친 것도 기억(접음 표시 지움: ${pref})`);
    await p.goto(`${BASE}/#/tech`, 800);
    await p.goto(`${BASE}/#/`, 1200);
    expect((await body(p)).includes('업어치기가 막혔을 때'), '다시 와도 펼친 채');
  }
  // ── 당일 · 물을 것 0개 ──
  {
    const p = await open(dojoToday(false));
    let t = await body(p);
    expect(t.includes('오늘 도장 가는 날') && t.includes('물어볼 것 적어 두기'), '0개 문구');
    await p.screenshot(join(OUT, 'dojo-day-375-empty.png'));
    await p.click('오늘 도장 가는 날', 900);
    const sheet = await p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
    expect(sheet.includes('도장에서 물어볼 걸 짧게 적어요.'), '0개면 질문 적기 시트가 열림');
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.log(`실패 ${failed}개`);
  process.exit(1);
}
