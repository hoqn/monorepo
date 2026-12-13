#!/usr/bin/env node
/**
 * 화면을 옮기면 맨 위에서, 뒤로 가면 보던 자리에서(`lib/scroll-memory.ts`). 375×812에서 본문을 스크롤한 뒤 옮겨 scrollTop을 잰다.
 *   node scripts/check-scroll.mjs [주소]
 * 기대와 다르면 실패로 끝난다. 앞으로 가기, 앱 뒤로 버튼, history.back, 탭 바꾸기, 시트 열고 닫기, 흐름 안 다음 단계를 본다.
 */
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const MAIN = `[...document.querySelectorAll('.astryx-layout-content')].filter((e) => e.clientHeight > 0 && e.closest('[role="dialog"]') === null).at(-1)`;
const top = (p) => p.eval(`Math.round(${MAIN}?.scrollTop ?? -1)`);
async function scroll(p, y) {
  await p.eval(`(${MAIN}).scrollTop = ${y}; true`);
  await sleep(250);
  return top(p);
}
/** 스크롤을 건드리지 않고 누른다(cdp의 click은 누를 것을 가운데로 스크롤한다) */
async function press(p, text, waitMs = 700) {
  const ok = await p.eval(`(() => {
    const want = ${JSON.stringify(text)};
    const nodes = [...document.querySelectorAll('button, a, [role="button"], [role="tab"], [role="radio"], li')].filter((n) => n.getBoundingClientRect().height > 0);
    const hit = nodes.find((n) => (n.getAttribute('aria-label') ?? '').trim() === want) ?? nodes.find((n) => n.textContent.trim() === want) ?? nodes.find((n) => n.textContent.trim().startsWith(want));
    if (!hit) return false;
    hit.click();
    return true;
  })()`);
  if (!ok) throw new Error(`누를 것을 못 찾았어요: ${text}`);
  await sleep(waitMs);
}

try {
  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, fixtureState({ autoplayVideo: false }));
  await p.goto(`${BASE}/#/`, 1500);

  // 이번 주 → (Dock) 기술: 앞으로
  const weekAt = await scroll(p, 300);
  await press(p, '기술');
  expect((await top(p)) === 0, `이번 주(${weekAt})에서 Dock 「기술」 → 기술 맨 위 (${await top(p)})`);
  // 기술 → 뒤로(history.back) → 이번 주 보던 자리
  await p.eval('history.back(); true');
  await sleep(900);
  expect(Math.abs((await top(p)) - weekAt) <= 1, `history.back → 이번 주 보던 자리 ${weekAt} (${await top(p)})`);

  // 기술 목록 중간 → 상세: 앞으로, 앱 뒤로 버튼 → 목록 자리
  await p.goto(`${BASE}/#/`, 1200);
  await press(p, '기술', 900);
  await press(p, '메치기', 900);
  const listAt = await scroll(p, 700);
  const name = await p.eval(`(() => { const r = (${MAIN}).getBoundingClientRect(); const li = [...document.querySelectorAll('li')].find((n) => { const b = n.getBoundingClientRect(); return b.top > r.top + 100 && b.bottom < r.bottom - 100 && n.textContent.trim() !== ''; }); const target = li?.querySelector('button, a, [role="button"]') ?? li; target?.click(); return li?.textContent.trim().slice(0, 12); })()`);
  await sleep(1200);
  expect((await p.eval('location.hash')).startsWith('#/tech/') && (await top(p)) === 0, `기술 목록(${listAt})에서 「${name}」 상세 → 맨 위 (${await p.eval('location.hash')} ${await top(p)})`);
  // 상세 안: 탭 바꾸기·시트 열고 닫기는 움직이지 않는다
  const detailAt = await scroll(p, 500);
  await press(p, '내 메모', 500);
  const room = await p.eval(`(${MAIN}).scrollHeight - (${MAIN}).clientHeight`);
  expect((await top(p)) === Math.min(detailAt, room), `상세 탭 「내 메모」로 바꿔도 맨 위로 가지 않는다(짧아진 만큼만) (${detailAt} → ${await top(p)}, 끝 ${room})`);
  await press(p, '자세히', 500);
  const beforeSheet = await top(p);
  await press(p, '설정', 900);
  expect((await p.eval('location.hash')) === '#/settings' && (await top(p)) === beforeSheet, `톱니 시트를 열어도 본문은 그대로 (${beforeSheet} → ${await top(p)})`);
  await p.eval('history.back(); true');
  await sleep(900);
  expect((await top(p)) === beforeSheet, `시트를 닫아도 본문은 그대로 (${await top(p)})`);
  // 앱 뒤로 버튼 「기술」
  await p.eval(`[...document.querySelectorAll('nav button')].find((b) => b.textContent.trim() === '기술').click(); true`);
  await sleep(1000);
  expect((await p.eval('location.hash')) === '#/tech', `앱 뒤로 버튼으로 기술 목록 (${await p.eval('location.hash')})`);
  expect(Math.abs((await top(p)) - listAt) <= 1, `앱 뒤로 버튼 「기술」 → 목록 보던 자리 ${listAt} (${await top(p)})`);

  // 상세 → 다른 기술 상세(앞으로) → 다시 뒤로
  await p.goto(`${BASE}/#/tech/o-soto-gari`, 2000);
  const osotoAt = await scroll(p, 600);
  await p.eval(`location.hash = '#/tech/seoi-nage'; true`);
  await sleep(1200);
  expect((await top(p)) === 0, `상세에서 다른 상세로 → 맨 위 (${await top(p)})`);
  await p.eval('history.back(); true');
  await sleep(1500);
  expect(Math.abs((await top(p)) - osotoAt) <= 1, `history.back → 밭다리후리기 보던 자리 ${osotoAt} (${await top(p)})`);

  // 이번 주 스크롤 → 정리(흐름) 시작: 맨 위, 「나중에」 → 이번 주 보던 자리
  await p.goto(`${BASE}/#/`, 1500);
  const weekAt2 = await scroll(p, 250);
  await press(p, '정리하기', 1000);
  expect((await top(p)) === 0, `정리 시작 → 맨 위 (${await top(p)})`);
  await press(p, '나중에', 1000);
  expect(Math.abs((await top(p)) - weekAt2) <= 1, `「나중에」 → 이번 주 보던 자리 ${weekAt2} (${await top(p)})`);
  await p.close();

  // 흐름 안 다음 단계(주소 그대로): 정리 화면이 812에서는 스크롤할 만큼 길지 않아 375×568에서 본다
  const q = await browser.newPage({ width: 375, height: 568 });
  await seed(q, BASE, fixtureState({ autoplayVideo: false }));
  await q.goto(`${BASE}/#/organize`, 1500);
  if ((await q.eval('document.body.innerText')).includes('모르겠어요, 넘어갈게요')) await press(q, '모르겠어요, 넘어갈게요', 900);
  await q.eval(`(() => { const el = document.querySelector('textarea'); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set; set.call(el, '깃을 당겨요'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(300);
  const was = await scroll(q, 400);
  await press(q, '다음 기술', 900);
  expect(was > 0 && (await top(q)) === 0, `정리 다음 기술 → 맨 위 (${was} → ${await top(q)})`);
  await q.close();
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
