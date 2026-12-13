#!/usr/bin/env node
/**
 * 스펙 8 「첫 주 흐름」 스크린샷(375×812, 넘침은 320×568도). docs/design-pass/first-week-*.png
 *   node scripts/shoot-first-week.mjs [주소]
 * 기대와 다르면 실패로 끝난다. 완료 확인 1~10을 화면에서 본다(5·8은 테스트가 주로 맡고 여기서는 화면만).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const ONLY = process.argv[3];
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const TODAY = day(0);

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');
const dock = (p) => p.eval(`[...document.querySelectorAll('[aria-label="주요 행동"] button')].map((b) => b.textContent.trim()).join(' | ')`);
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const shot = (p, name) => p.screenshot(join(OUT, `first-week-${name}.png`));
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
/** 처음 연 사람: 저장값 없이 */
async function fresh(size = { width: 375, height: 812 }) {
  const p = await browser.newPage(size);
  await p.goto(`${BASE}/#/`, 300);
  await p.eval('localStorage.clear(); true');
  await p.goto(`${BASE}/#/`, 1500);
  return p;
}
/** 누르는 것 44px 이상(보이는 버튼·칩) */
const small = (p) =>
  p.eval(`[...document.querySelectorAll('button, [role="button"], [role="radio"], [role="checkbox"], a')]
    .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.height < 43.5 && n.closest('[aria-hidden="true"]') === null; })
    .map((n) => (n.textContent.trim() || n.getAttribute('aria-label')) + ' ' + Math.round(n.getBoundingClientRect().height))`);
async function narrow(name, act) {
  const p = await fresh({ width: 320, height: 568 });
  await act(p);
  const o = await p.overflow();
  expect(o.ok, `320×568 ${name} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `first-week-320-${name}.png`));
  await p.close();
}
const step = (name) => ONLY === undefined || ONLY === name;

async function firstLog(p) {
  await p.click('첫 기록 남기기 · 30초', 900);
  await p.click('업어치기', 300);
  await p.click('밭다리후리기', 300);
}

try {
  if (step('first')) {
    // ── 완료 확인 1·2 ──
    const p = await fresh();
    const text = await body(p);
    expect(text.includes('처음이에요') && text.includes('도장에서 배운 기술을 내 복습 카드로'), '1 「처음이에요」 카드');
    expect(text.includes('도장 가는 요일을 알려 주세요') && text.includes('수련 전날 그 기술부터 복습해요. 몰라도 돼요'), '1 요일 줄(바뀐 말)');
    expect((await dock(p)).startsWith('첫 기록 남기기 · 30초'), `1 Dock 「첫 기록 남기기 · 30초」 (${await dock(p)})`);
    expect(!text.includes('대련 목표') && !text.includes('대련 계획') && !/복습 \\d+장/.test(text), '1 대련 목표 카드·「복습 N장」 없음');
    expect(!text.includes('이번 주 할 일 끝') && !text.includes('오늘 도장 다녀왔어요'), '1 「할 일 끝」·「오늘 도장 다녀왔어요」 줄 없음');
    expect((await small(p)).length === 0, `10 44px 미만 없음 ${JSON.stringify(await small(p))}`);
    await shot(p, '1-first');
    await p.click('배운 기술 찾아보기', 900);
    expect((await p.eval('location.hash')) === '#/tech' && (await body(p)).includes('입문'), '처음이에요 「배운 기술 찾아보기」 → 기술 「입문 먼저」');
    await p.eval('history.back(); true');
    await sleep(800);

    await firstLog(p);
    const sheet = await body(p);
    expect(!sheet.includes('얼어붙') && !sheet.includes('어디까지 갔어요'), '2 첫 기록 시트에 대련 칩 질문 없음');
    await shot(p, '2-first-log');
    await p.click('저장', 1000);
    const after = await body(p);
    expect(!after.includes('처음이에요') && !after.includes('대련 목표'), '2 저장하면 맨 위 카드가 사라진다(계획 카드도 아직)');
    expect((await dock(p)).startsWith('정리하기 · 약 5분'), `2 Dock 「정리하기 · 약 5분」 (${await dock(p)})`);
    expect(after.includes('오늘 기록 고치기'), '2 「오늘 기록 고치기」 줄');
    expect((await stored(p)).firstLogDate === TODAY, '2 firstLogDate 저장');
    await shot(p, '3-after-log');

    // ── 완료 확인 3·4 ──
    await p.click('정리하기 · 약 5분', 1000);
    const org = await body(p);
    expect(org.includes('정리 1 / 3 · 업어치기'), `3 진행 「정리 1 / 3 · 업어치기」(돌아보기까지)`);
    await shot(p, '4-organize-1');
    await type(p, 'textarea', '등을 상대 배에 붙여요');
    await p.click('다음 기술', 900);
    expect((await body(p)).includes('정리 2 / 3 · 밭다리후리기'), '3 진행 「정리 2 / 3 · 밭다리후리기」');
    await type(p, 'textarea', '뒤꿈치로 후려요');
    await p.click('다음', 900);
    const reflect = await body(p);
    expect(reflect.includes('정리 3 / 3 · 대련 돌아보기') && reflect.includes('건너뛰기'), '3 빠른 기록에서 안 물었으니 돌아보기 「정리 3 / 3 · 대련 돌아보기」 + 「건너뛰기」');
    await shot(p, '5-reflect');
    await p.click('건너뛰기', 1000);
    const handoff = await body(p);
    expect(handoff.includes('카드 4장이 생겼어요') && handoff.includes('내일 복습에 먼저 나와요'), '3 정리 끝 「카드 4장이 생겼어요 / 내일 복습에 먼저 나와요」');
    expect(!handoff.includes('어떤 계획으로') && !handoff.includes('다음 계획'), '3 다음 계획 화면이 끼지 않는다');
    expect(!/이어서 복습/.test(handoff), '5 첫 기록한 날은 기본 카드가 없어 「이어서 복습」도 없다');
    await shot(p, '6-handoff');
    await p.click('이번 주로', 1000);
    const week = await body(p);
    expect(week.includes('어디서 얼어붙는지 봐 두기') && week.includes('대련 목표 · 봐 두기'), '4 첫 정리 뒤 대련 목표 카드 「어디서 얼어붙는지 봐 두기」');
    expect(week.includes('대련 뒤에 기록할 때 하나만 물어볼게요'), '4 카드 설명 바뀐 말');
    expect(week.includes('도장 간 주 · 지금까지 1주'), '6 리듬 「도장 간 주 · 지금까지 1주」');
    await shot(p, '7-after-organize');
    await p.close();

    await narrow('first', async () => {});
    await narrow('organize', async (q) => {
      await firstLog(q);
      await q.click('저장', 1000);
      await q.click('정리하기 · 약 5분', 1000);
    });
  }

  if (step('existing')) {
    // ── 완료 확인 9: 기록이 이미 있는 데이터는 지금과 같은 화면(C단계) ──
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/`, 1500);
    const text = await body(p);
    expect(!text.includes('처음이에요'), '9 기존 사용자: 「처음이에요」 없음');
    expect(text.includes('대련 목표'), '9 기존 사용자: 대련 목표 카드 그대로(정리 전 기록이 있어도)');
    expect(!(await dock(p)).startsWith('첫 기록'), `9 기존 사용자 Dock 그대로 (${await dock(p)})`);
    expect(!('firstLogDate' in (await stored(p))), '9 기존 저장값에 새 키를 만들지 않는다');
    await shot(p, '9-existing');
    await p.close();
  }

  if (step('debug')) {
    // ── 완료 확인 6: 검증 데이터는 ?debug에서만 ──
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/settings`, 1500);
    expect(!(await body(p)).includes('검증 데이터'), '6 톱니 시트에 검증 데이터 없음');
    await p.goto(`${BASE}/?debug#/settings`, 1500);
    expect((await body(p)).includes('검증 데이터'), '6 ?debug면 검증 데이터');
    await p.close();
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
