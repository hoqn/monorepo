#!/usr/bin/env node
/**
 * 본문 글 말줄임 검사(Z씨 결정). 화면마다 말줄임 스타일(text-overflow: ellipsis, line-clamp)이 걸린 요소를 모두 찾아
 * 한 줄이어야 하는 자리(단추·칩·탭·입력·뒤로 단추·토큰)인지, 읽어야 하는 설명인지 나눈다.
 *   node scripts/check-ellipsis.mjs [주소] [--list]
 * 설명 글에 말줄임 스타일이 있거나 글이 잘리면(scrollWidth > clientWidth) 실패로 끝난다. --list면 찾은 것을 모두 적는다.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const LIST = process.argv.includes('--list');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
/** 말줄임을 없애 글이 줄바꿈된 화면: 그 글로 스크롤해 찍는다(docs/design-pass/wrap-*.png) */
const CAPTURES = [
  ['week', '#/', '앞당겼어요'],
  ['detail-compare-row', '#/tech/seoi-nage', '나란히 보기'],
  ['basics-steps', '#/tech/basics', '충격을 분산시킵니다'],
  ['basics-tips', '#/tech/basics', '연습할 때 이것만은'],
  ['settings', '#/settings', '파일 하나로 저장해요'],
];
const browser = await launch();
let failed = 0;

/** 화면: 주소와(필요하면) 연 뒤 할 일 */
const SCREENS = [
  ['이번 주', '#/'],
  ['기술 목록', '#/tech'],
  ['기술 상세(가이드, 모두 펼침)', '#/tech/seoi-nage', 'expand'],
  ['기술 상세(가이드 없음)', '#/tech/kata-guruma'],
  ['기초', '#/tech/basics'],
  ['용어', '#/tech/glossary'],
  ['헷갈리는 기술 시트', '#/tech/seoi-nage/vs'],
  ['복습(답)', '#/review', 'reveal'],
  ['빠른 기록', '#/log'],
  ['설정', '#/settings'],
  ['리듬', '#/rhythm'],
  ['목표', '#/plan'],
  ['목표 바꾸기', '#/plan/change'],
];

const SCAN = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none' ? cs.webkitLineClamp : null;
    const ellipsis = cs.textOverflow === 'ellipsis';
    if (!clamp && !ellipsis) continue;
    const text = el.textContent.trim();
    if (text === '') continue;
    const control = el.closest('button, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], input, textarea, select, label, [aria-label="주 메뉴"]');
    const inRow = el.closest('[role="listitem"], li');
    // 토큰(이름표): 배경과 둥근 모서리가 있는 작은 상자 안의 한 줄 글
    let token = false;
    for (let a = el, i = 0; a !== null && i < 3 && !token; a = a.parentElement, i += 1) {
      const s = getComputedStyle(a);
      const bg = s.backgroundColor;
      // 테두리만 있는 꼬리표(상세 「내 기록 N번」, 2차 손질)도 토큰이다
      token = a.classList.contains('astryx-token') || (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && s.borderRadius !== '0px' && a.getBoundingClientRect().height < 40);
    }
    // 출처 원 제목: 스펙 7-2(S씨)에서 「작은 글씨 한 줄 말줄임」으로 정한 자리. 바꾸지 않고 「애매」로 둔다(Guide.tsx 출처 전체)
    const sourceTitle = el.parentElement?.firstElementChild?.matches('a[target="_blank"]') === true;
    out.push({
      exempt: control ? 'control' : token ? 'token' : sourceTitle ? 'source-title' : null,
      text: text.slice(0, 40),
      cut: el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight + 1,
      kind: clamp ? 'line-clamp ' + clamp : 'ellipsis',
      control: control ? (control.getAttribute('role') ?? control.tagName.toLowerCase()) : null,
      row: inRow !== null,
      tag: el.tagName.toLowerCase(),
    });
  }
  return out;
})()`;

/** 목록 줄(`[role=listitem]`, li)의 글 요소마다 폭 */
async function rowFit(width, height) {
  const out = [];
  for (const [name, hash, act] of SCREENS) {
    const p = await browser.newPage({ width, height });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/${hash}`, 1500);
    if (act === 'expand') {
      await p.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].forEach((b) => b.click())`);
      await sleep(900);
    }
    const rows = await p.eval(`[...document.querySelectorAll('[role="listitem"] span, li span')]
      .filter((n) => n.getBoundingClientRect().height > 0 && n.children.length === 0 && n.textContent.trim() !== '')
      .map((n) => ({ text: n.textContent.trim().slice(0, 30), sw: n.scrollWidth, cw: n.clientWidth }))`);
    for (const r of rows) out.push({ screen: name, ...r });
    await p.close();
  }
  return out;
}

/** 기술 목록 위 고르기 칸(내 기술 · 입문 · 메치기 · 굳히기) 글자가 다 보이는지(Z씨 결정: 「입문 먼저」→「입문」). 단추와 그 안 모든 글 요소 */
async function segmentFit(width, height) {
  const p = await browser.newPage({ width, height });
  await seed(p, BASE, fixtureState({ autoplayVideo: false }));
  await p.goto(`${BASE}/#/tech`, 1500);
  const items = JSON.parse(await p.eval(`JSON.stringify([...document.querySelectorAll('[role="radiogroup"] [role="radio"], .astryx-segmented-control-item')].filter((e, i, a) => a.indexOf(e) === i).map((b) => {
    const els = [b, ...b.querySelectorAll('*')];
    const worst = els.reduce((m, e) => Math.max(m, e.scrollWidth - e.clientWidth), -Infinity);
    const inner = els.filter((e) => e.children.length === 0 && e.textContent.trim() !== '').map((e) => [e.scrollWidth, e.clientWidth]);
    return { t: b.textContent.trim(), sw: b.scrollWidth, cw: b.clientWidth, inner, over: worst };
  }))`));
  await p.eval(`document.querySelector('.astryx-segmented-control-item')?.scrollIntoView({ block: 'center' })`);
  await sleep(400);
  await p.screenshot(join(OUT, `segment-tech-${width}.png`));
  await p.close();
  return items;
}

/** 이름이 가장 긴 기술(8자 다섯, 시합 금지 중 가장 긴 것)에 두 자리 기록 수를 붙인 데이터(Z씨 결정: 「N회」→「기록 N번」) */
const LONG_IDS = ['sode-tsurikomi-goshi', 'yoko-otoshi', 'tani-otoshi', 'ude-hishigi-ude-gatame', 'ude-hishigi-waki-gatame', 'ashi-garami'];
function longNameState() {
  const s = fixtureState({ autoplayVideo: false });
  s.sessions.push({ id: 's-long', date: s.sessions[1].date, techniqueIds: LONG_IDS, unknownNotes: [], organizedAt: s.sessions[1].date });
  for (const id of LONG_IDS) s.reps[id] = 12;
  return s;
}

/**
 * 기술 목록 「내 기술」에서 긴 이름 줄의 이름·설명·「기록 N번」이 잘리지 않는지. 글 요소마다 scrollWidth/clientWidth와 줄 수.
 * 이름은 말줄임 없이 두 줄까지 된다(스펙 10 2-3: 이름 18px이라 320에서 여덟 글자 이름은 두 줄). 「기록 N번」은 한 줄.
 */
async function longRowFit(width, height) {
  const p = await browser.newPage({ width, height });
  await seed(p, BASE, longNameState());
  await p.goto(`${BASE}/#/tech`, 1500);
  const rows = JSON.parse(await p.eval(`(() => {
    const names = ${JSON.stringify(['소매들어허리채기', '옆으로떨어뜨리기', '오금대떨어뜨리기', '어깨대팔꿈치꺾기', '겨드랑이대팔꺾기', '다리얽어비틀기'])};
    const leaves = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.getBoundingClientRect().height > 0);
    const lines = (e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    };
    return JSON.stringify(names.map((name) => {
      const label = leaves.find((e) => e.textContent.trim() === name);
      const row = label?.closest('li');
      if (!row) return { name, missing: true };
      const rr = row.getBoundingClientRect();
      // 블록 상자는 scrollWidth/clientWidth, 글은 줄 수와 줄 안에 있는지
      const boxes = [row, ...row.querySelectorAll('*')].filter((e) => e.clientWidth > 0);
      const over = boxes.reduce((m, e) => Math.max(m, e.scrollWidth - e.clientWidth), 0);
      const parts = [...row.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim() !== '').map((e) => {
        const b = e.getBoundingClientRect();
        return { t: e.textContent.trim(), w: Math.round(b.width), left: Math.round(b.left), right: Math.round(b.right), lines: lines(e), inside: b.left >= rr.left - 0.5 && b.right <= rr.right + 0.5 };
      });
      const lab = parts.find((x) => x.t === name);
      // 이름 글자부터 줄 상자까지 말줄임 스타일(text-overflow: ellipsis, line-clamp)이 걸린 곳이 있는지
      let ellipsis = false;
      for (let e = label; e !== null && e !== row.parentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp !== undefined && cs.webkitLineClamp !== 'none')) ellipsis = true;
      }
      if (lab) lab.ellipsis = ellipsis;
      const count = parts.find((x) => /^기록 \\d+번$/.test(x.t));
      return { name, over, gap: count && lab ? count.left - lab.right : null, parts };
    }));
  })()`));
  await p.eval(`(() => { const e = [...document.querySelectorAll('body *')].find((n) => n.children.length === 0 && n.textContent.trim() === '겨드랑이대팔꺾기'); e?.scrollIntoView({ block: 'center' }); return true; })()`);
  await sleep(500);
  await p.screenshot(join(OUT, `long-names-records-${width}.png`));
  await p.close();
  return rows;
}

async function run(width, height) {
  const found = [];
  for (const [name, hash, act] of SCREENS) {
    const p = await browser.newPage({ width, height });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/${hash}`, 1500);
    if (act === 'expand') {
      await p.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].forEach((b) => b.click())`);
      await sleep(900);
    }
    if (act === 'reveal') {
      const t = await p.eval('document.body.innerText');
      if (t.includes('답 확인')) await p.click('답 확인', 600);
    }
    for (const f of await p.eval(SCAN)) found.push({ screen: name, ...f });
    await p.close();
  }
  return found;
}

try {
  for (const [w, h] of [[375, 812], [320, 568]]) {
    for (const [slug, hash, text] of CAPTURES) {
      const p = await browser.newPage({ width: w, height: h });
      await seed(p, BASE, fixtureState({ autoplayVideo: false }));
      await p.goto(`${BASE}/${hash}`, 1500);
      await p.eval(`(() => {
        const hit = [...document.querySelectorAll('body *')].find((n) => n.children.length === 0 && n.textContent.includes(${JSON.stringify(text)}) && n.getBoundingClientRect().height > 0);
        hit?.scrollIntoView({ block: 'center' });
        return hit !== undefined;
      })()`);
      await sleep(500);
      await p.screenshot(join(OUT, `wrap-${slug}-${w}.png`));
      await p.close();
    }
    const found = await run(w, h);
    const body = found.filter((f) => f.exempt === null);
    if (LIST) for (const f of found) console.log(`  ${w} ${f.screen} | ${f.kind} | ${f.exempt ?? (f.row ? '목록 줄' : '글')} | 잘림 ${f.cut ? '예' : '아니오'} | ${f.text}`);
    const bad = body;
    const ok = bad.length === 0;
    console.log(`${ok ? '  ok  ' : '실패  '}${w}×${h} 본문 설명 글에 말줄임 스타일 없음 ${ok ? '' : JSON.stringify(bad.map((b) => `${b.screen}: ${b.text}`))}`);
    if (!ok) failed += 1;
    // 본문 설명 글(목록 줄 이름·설명, 기초 순서·이것만은)이 잘리지 않는다
    const rows = await rowFit(w, h);
    const cut = rows.filter((r) => r.sw > r.cw + 0.5);
    console.log(`${cut.length === 0 ? '  ok  ' : '실패  '}${w}×${h} 목록 줄 글 scrollWidth <= clientWidth (${rows.length}줄) ${cut.length ? JSON.stringify(cut.slice(0, 5)) : ''}`);
    if (cut.length > 0) failed += 1;
    const seg = await segmentFit(w, h);
    const segCut = seg.filter((x) => x.over > 0.5 || x.inner.some(([sw, cw]) => sw > cw + 0.5));
    const segOk = seg.length === 4 && segCut.length === 0 && seg.some((x) => x.t === '입문');
    console.log(`${segOk ? '  ok  ' : '실패  '}${w}×${h} 기술 고르기 칸 scrollWidth <= clientWidth ${seg.map((x) => `${x.t} ${x.sw}/${x.cw}${x.inner.map(([a, b]) => ` (글 ${a}/${b})`).join('')}`).join(' · ')}`);
    if (!segOk) failed += 1;
    const longRows = await longRowFit(w, h);
    const longBad = longRows.filter((r) => r.missing || r.over > 0.5 || !(r.gap > 0) || r.parts.some((x) => !x.inside) || !r.parts.some((x) => x.t === r.name && x.lines <= 2 && x.ellipsis === false) || !r.parts.some((x) => x.t === '기록 12번' && x.lines === 1));
    console.log(`${longBad.length === 0 ? '  ok  ' : '실패  '}${w}×${h} 긴 이름 + 「기록 12번」 줄: scrollWidth <= clientWidth, 이름 말줄임 없이 두 줄까지·기록 수 한 줄, 겹치지 않음`);
    for (const r of longRows) console.log(`        ${r.name}: 넘침 ${r.over} · 이름과 기록 수 사이 ${r.gap} · ${(r.parts ?? []).map((x) => `${x.t} ${x.w}px ${x.lines}줄${x.ellipsis ? ' 말줄임' : ''}`).join(' · ')}`);
    if (longBad.length > 0) failed += 1;
    const exempt = found.filter((f) => f.exempt !== null && f.exempt !== 'control' && f.cut);
    if (exempt.length > 0) console.log(`  정보 ${w} 한 줄로 둔 곳 중 잘리는 것: ${[...new Set(exempt.map((f) => `${f.exempt}:${f.text.slice(0, 20)}`))].join(', ')}`);
    const chips = found.filter((f) => f.exempt === 'control' && f.cut);
    if (chips.length > 0) console.log(`  정보 ${w} 단추·칩 중 잘리는 것: ${[...new Set(chips.map((f) => `${f.screen}:${f.text}`))].join(', ')}`);
  }
} finally {
  await browser.close();
}
if (failed > 0) process.exit(1);
