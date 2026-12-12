#!/usr/bin/env node
/**
 * 스펙 7 「기술 찾아보기」 화면 확인. 375×812로 찍고 넘침은 320×568에서도 본다.
 *
 *   node scripts/shoot-browse.mjs [기준 주소] [부분 …]   # docs/design-pass/browse-*.png
 *   부분: way(가는 길) · explain(설명) · video(영상 도구) · compare(헷갈리는 기술) · scenes(장면 바로 가기). 비우면 전부
 *
 * 기대와 다르면 실패로 끝난다(완료 확인 1~10 중 화면으로 볼 수 있는 것).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const PARTS = new Set(process.argv.slice(3));
const want = (part) => PARTS.size === 0 || PARTS.has(part);
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const shot = (p, name) => p.screenshot(join(OUT, `browse-${name}.png`));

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

/** 375×812(또는 주어진 크기)로 상태를 넣고 연다. 영상은 자동 재생을 끈다(YouTube를 기다리지 않게) */
async function open(hash, { state = fixtureState({ autoplayVideo: false }), width = 375, height = 812 } = {}) {
  const p = await browser.newPage({ width, height });
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}

/** 누르는 것(버튼·탭·링크) 중 높이 44px 미만 */
const smallTargets = (p) =>
  p.eval(`(() => [...document.querySelectorAll('button, [role="button"], [role="tab"], [role="radio"], a[href]')]
    .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && n.closest('[hidden], [inert]') === null; })
    .filter((n) => n.getBoundingClientRect().height < 43.5)
    .map((n) => (n.getAttribute('aria-label') || n.textContent.trim()).slice(0, 20) + ' ' + Math.round(n.getBoundingClientRect().height)))()`);

async function narrow(hash, act, label, state) {
  const p = await open(hash, { width: 320, height: 568, state });
  await act(p);
  const o = await p.overflow();
  expect(o.ok, `320×568 ${label} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `browse-320-${label}.png`));
  await p.close();
}

try {
  // ── 1. 가는 길 ──
  if (want('way')) {
    const p = await open('#/tech');
    let text = await body(p);
    expect(!text.includes('최근 본 기술'), '처음에는 「최근 본 기술」 줄이 없다');
    const placeholder = await p.eval(`document.querySelector('input[aria-label="기술 검색"], input[placeholder]')?.placeholder`);
    expect(placeholder === '기술 이름으로 찾기', `검색 입력칸 문구 「${placeholder}」`);
    const hasIcon = await p.eval(`!!document.querySelector('input[placeholder="기술 이름으로 찾기"]')?.parentElement?.querySelector('svg')`);
    expect(hasIcon, '검색 입력칸에 돋보기');
    for (const id of ['seoi-nage', 'o-soto-gari', 'o-uchi-gari', 'kesa-gatame', 'uchi-mata']) await p.hash(`#/tech/${id}`, 500);
    await p.hash('#/tech', 600);
    text = await body(p);
    const chips = await p.eval(`(() => { const h = [...document.querySelectorAll('h4')].find((n) => n.textContent === '최근 본 기술'); return h ? [...h.parentElement.querySelectorAll('button')].map((b) => b.textContent.trim()) : []; })()`);
    expect(JSON.stringify(chips) === JSON.stringify(['허벅다리걸기', '곁누르기', '안다리후리기', '밭다리후리기']), `최근 본 기술 최근 순 4개 (${chips.join(', ')})`);
    expect(JSON.stringify((await stored(p)).recentViews) === JSON.stringify(['uchi-mata', 'kesa-gatame', 'o-uchi-gari', 'o-soto-gari', 'seoi-nage']), '저장값 recentViews 최근이 앞');
    await shot(p, 'recent');
    await p.click('밭다리후리기', 900);
    expect((await p.eval('location.hash')) === '#/tech/o-soto-gari', '칩을 누르면 상세(탭 2)');
    await p.close();

    // 복습 카드에서
    const reviewState = {
      ...fixtureState({ autoplayVideo: false }),
      cards: [
        { id: 'c-osoto', techniqueId: 'o-soto-gari', type: '내 메모', front: '밭다리후리기에서 뭐가 중요했어요?', back: '오금으로 오금을', step: 1, dueDate: '2000-01-01', memoDate: '2000-01-01' },
        { id: 'c-seoi', techniqueId: 'seoi-nage', type: '내 메모', front: '업어치기에서 뭐가 중요했어요?', back: '등을 붙여요', step: 1, dueDate: '2000-01-01', memoDate: '2000-01-01' },
      ],
      plans: [],
    };
    const r = await open('#/review', { state: reviewState });
    expect(!(await body(r)).includes('영상과 설명 보기'), '답을 열기 전에는 「영상과 설명 보기」가 없다');
    await r.click('답 확인', 600);
    expect((await body(r)).includes('밭다리후리기 영상과 설명 보기'), '답을 연 뒤 「밭다리후리기 영상과 설명 보기」');
    await shot(r, 'review-link');
    await r.click('밭다리후리기 영상과 설명 보기', 900);
    expect((await r.eval('location.hash')) === '#/tech/o-soto-gari', '복습 카드에서 상세로(탭 1)');
    expect((await body(r)).includes('복습'), '상세 위 뒤로 가기 이름 「복습」');
    await shot(r, 'review-detail');
    await r.click('복습', 900);
    const back = await body(r);
    expect((await r.eval('location.hash')) === '#/review', '뒤로 가면 복습');
    expect(back.includes('밭다리후리기에서 뭐가 중요했어요?') && back.includes('오금으로 오금을') && back.includes('기억나요'), '같은 카드, 답이 열린 채');
    await r.close();
    await narrow('#/review', async (q) => { await q.click('답 확인', 500); }, 'review-link', reviewState);

    // 정리에서
    const organizeState = {
      ...fixtureState({ autoplayVideo: false }),
      sessions: [{ id: 's-o', date: '2026-12-01', techniqueIds: ['seoi-nage'], unknownNotes: [] }],
    };
    const o = await open('#/organize', { state: organizeState });
    await type(o, 'textarea', '등을 붙여요');
    await o.click('다 적었으면 표준 설명과 맞춰 보기', 600);
    expect((await body(o)).includes('영상과 설명 보기'), '정리의 표준 설명 자리에 「영상과 설명 보기」');
    await shot(o, 'organize-link');
    await o.click('영상과 설명 보기', 900);
    expect((await o.eval('location.hash')).startsWith('#/tech/'), '정리에서 상세로');
    await o.click('정리', 900);
    const draft = await o.eval(`document.querySelector('textarea')?.value`);
    expect(draft === '등을 붙여요', `돌아오면 쓰던 글이 남아 있다 (${draft})`);
    await o.close();
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
