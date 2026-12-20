#!/usr/bin/env node
/**
 * 복습·정리 흐름 고침(S씨 일주일 써 보기, 2026-12-16) 화면 확인과 캡처. 375×812, 끝에 320×568 넘침.
 *
 *   node scripts/shoot-review-flow.mjs [기준 주소]   # docs/redesign-2/review-flow-*.png. 기대와 다르면 실패
 *
 * 1 오늘 몫(20장)을 끝내면 「이번 주」도 끝: 「복습 20장」·「밀린 카드」가 없고 끝 화면이 「나머지 23장은 내일」을 말한다
 * 2 다음 복습 날: 정리 끝 「내일 복습에 먼저 나와요」, 복습 끝은 가장 가까운 다음 복습 「내일 복습 N장이 기다려요」(6차 써 보기),
 *   왼쪽 위 「닫기」. 방금 정리로 만든 카드가 내일이면 오늘 본 카드가 7일 뒤여도 「내일」
 * 9 마지막 카드(N/N)에는 「여기서 끊어도 돼요」가 없다(6/7에는 있다)
 * 3 내 카드가 기본 카드보다 먼저, 기본 카드는 절반 이하
 * 4 글을 적으면 「이 기술은 건너뛰기」 없이 「다음」만
 * 5 기록 고치기로 더한 기술만 물을 때 「업어치기는 전에 정리했어요」
 * 6 정리 끝 「내 문장 1장 · 단계 1장」, 왼쪽 위 「닫기」
 * 7 알림은 머리 바로 아래(아래쪽 「내 메모」·입력칸을 가리지 않음), 3초 뒤 사라짐
 * 8 「오금」 밑줄 → 풀이, 「장심」 줄에 읽는 법
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'redesign-2');
mkdirSync(OUT, { recursive: true });

let failed = 0;
const expect = (ok, label) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '  ok  ' : '실패  '}${label}`);
};

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const TODAY = new Date();
const day = (n) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + n);
  return d;
};
const W = ['일', '월', '화', '수', '목', '금', '토'];
const dayWord = (n) => (n <= 1 ? '내일' : `${day(n).getMonth() + 1}월 ${day(n).getDate()}일(${W[day(n).getDay()]})`);

const base = (extra) => ({
  schemaVersion: 2,
  sessions: [{ id: 's-old', date: iso(day(-3)), techniqueIds: ['o-soto-gari'], unknownNotes: [], organizedAt: iso(day(-3)) }],
  notes: {},
  reps: { 'o-soto-gari': 1 },
  reviewLog: [],
  settings: { trainingWeekdays: [], autoplayVideo: false },
  reviewProgress: null,
  checkins: [],
  questions: [],
  firstLogDate: iso(day(-3)),
  ...extra,
});
const card = (id, extra = {}) => ({ id, type: '명칭', front: `${id} 질문`, back: `${id} 답`, step: 0, dueDate: iso(TODAY), ...extra });

const browser = await launch();
const body = (p) => p.eval('document.body.innerText');
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const dock = (p) => p.eval(`[...document.querySelectorAll('[aria-label="주요 행동"] button')].map((b) => b.textContent.trim()).join(' | ')`);
const scrollTop = (p) => p.eval(`Math.max(document.scrollingElement.scrollTop, ...[...document.querySelectorAll('*')].filter((n) => n.scrollHeight > n.clientHeight + 2 && getComputedStyle(n).overflowY !== 'visible').map((n) => n.scrollTop))`);
const shot = (p, name) => p.screenshot(join(OUT, `review-flow-${name}.png`));
async function type(p, text) {
  await p.eval(`(() => {
    const el = document.querySelector('textarea');
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
}
async function open(hash, state, size = { width: 375, height: 812 }) {
  const p = await browser.newPage(size);
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}
async function gradeAll(p, grade = '기억나요') {
  for (let i = 0; i < 60; i += 1) {
    const text = await body(p);
    if (text.includes('오늘 몫은 끝났어요')) return i;
    await p.click('답 확인', 250);
    await p.click(grade, 350);
  }
  return -1;
}
/** 보이는 토스트(Astryx `astryx-toast`) 자리 */
const toastRect = (p) =>
  p.eval(`(() => {
    const t = [...document.querySelectorAll('[class*="astryx-toast"], [role="status"]')].filter((n) => n.textContent.trim() !== '' && n.closest('[aria-label="흐름 행동"]') === null).map((n) => n.getBoundingClientRect()).find((r) => r.height > 0 && r.bottom > 0 && r.top < innerHeight);
    return t ? { top: Math.round(t.top), bottom: Math.round(t.bottom) } : null;
  })()`);
/** 맨 위 머리(제목 줄 또는 흐름 머리)의 아래 끝 */
const headBottom = (p) =>
  p.eval(`(() => {
    const h = document.querySelector('[aria-label="흐름 머리"]') ?? document.querySelector('header, nav');
    return h ? Math.round(h.getBoundingClientRect().bottom) : null;
  })()`);

try {
  // ── 1 오늘 몫을 끝내면 「이번 주」도 끝 ──
  {
    const cards = Array.from({ length: 43 }, (_, i) => card(`c${i + 1}`));
    const p = await open('#/', base({ cards }));
    expect((await dock(p)).includes('복습 20장'), `1 시작: Dock 「복습 20장」 (${await dock(p)})`);
    expect((await body(p)).includes('나머지 23장은'), '1 시작: 「밀린 카드 … 나머지 23장은 내일」');
    await p.goto(`${BASE}/#/review`, 1200);
    const n = await gradeAll(p);
    expect(n === 20, `1 20장을 보고 끝 화면 (${n}장)`);
    const done = await body(p);
    expect(done.includes('오늘 몫은 끝났어요') && done.includes('나머지 23장은 내일 이어서 봐요'), '1 끝 화면이 「나머지 23장은 내일 이어서 봐요」');
    expect(!/이어서 복습 \d+장/.test(done), '1 끝 화면에 「이어서 복습」이 없다(오늘 더 볼 카드 없음)');
    await shot(p, '1-review-done');
    await p.click('이번 주로', 1200);
    const week = await body(p);
    expect(!/복습 \d+장/.test(week) && !(await dock(p)).includes('복습'), `1 「이번 주로」 뒤 「복습 N장」 없음 (${await dock(p)})`);
    expect(!week.includes('밀린 카드'), '1 「밀린 카드가 많아서…」 없음');
    expect(week.includes('이번 주 할 일 끝'), '1 「이번 주 할 일 끝」');
    expect((await scrollTop(p)) === 0, '1 화면 이동 뒤 맨 위');
    await shot(p, '1-week-after');
    await p.close();
  }

  // ── 2·3 내 카드 먼저, 기본 카드 절반 이하, 복습 끝 날짜 ──
  {
    const own = [
      card('m1', { techniqueId: 'seoi-nage', type: '내 메모', front: '업어치기 — 내가 적어둔 포인트는?', back: '등을 붙여요', step: 1, organizedAt: iso(day(-3)) }),
      card('m2', { techniqueId: 'o-soto-gari', type: '내 메모', front: '밭다리후리기 — 내가 적어둔 포인트는?', back: '오금으로 오금을', step: 1, organizedAt: iso(day(-3)) }),
    ];
    const seeds = Array.from({ length: 10 }, (_, i) => card(`seed-x${i}`, { isSeed: true, dueDate: iso(day(-5)) }));
    const p = await open('#/', base({ cards: [...seeds, ...own] }));
    expect((await dock(p)).includes('복습 4장'), `3 내 카드 2장 + 기본 카드 2장 = 「복습 4장」 (${await dock(p)})`);
    await p.goto(`${BASE}/#/review`, 1200);
    const first = await body(p);
    expect(!first.includes('기본 카드') && first.includes('1 / 4'), '3 첫 장은 내 카드(「기본 카드」 꼬리표 없음)');
    await shot(p, '3-review-first');
    await gradeAll(p);
    const done = await body(p);
    // 가장 가까운 다음 복습(남은 기본 카드가 내일). 「내 카드는 … 다시 나와요」는 없앴다(6차 써 보기)
    expect(/(내일|\d+월 \d+일\([일월화수목금토]\)) 복습 \d+장이 기다려요/.test(done) && !done.includes('내 카드는'), `2 복습 끝 「… 복습 N장이 기다려요」 (${done.split('\n').find((l) => l.includes('기다려요') || l.includes('나와요'))})`);
    const exit = await p.eval(`document.querySelector('[aria-label="흐름 머리"] button')?.textContent.trim() ?? ''`);
    expect(exit === '닫기', `2 복습 끝 왼쪽 위 「닫기」 (${exit})`);
    await shot(p, '2-review-done-date');
    await p.close();
  }

  // ── 2 방금 정리로 만든 카드가 내일이면 끝 화면도 「내일」(S씨 6차) ──
  {
    const cards = [
      card('m1', { techniqueId: 'seoi-nage', type: '내 메모', front: '업어치기 — 내가 적어둔 포인트는?', back: '등을 붙여요', step: 1, organizedAt: iso(day(-3)) }),
      card('fresh', { techniqueId: 'o-soto-gari', type: '내 메모', front: '밭다리후리기 — 내가 적어둔 포인트는?', back: '오금으로', dueDate: iso(day(1)), organizedAt: iso(TODAY) }),
    ];
    const p = await open('#/review', base({ cards }));
    await gradeAll(p);
    const done = await body(p);
    expect(done.includes('내일 복습 1장이 기다려요') && !done.includes(dayWord(7)), `2 오늘 본 카드는 ${dayWord(7)}, 방금 만든 카드는 내일 → 「내일 복습 1장이 기다려요」 (${done.split('\n').find((l) => l.includes('기다려요') || l.includes('나와요'))})`);
    await shot(p, '2-review-done-tomorrow');
    await p.close();
  }

  // ── 9 마지막 카드에는 「여기서 끊어도 돼요」가 없다 ──
  for (const n of [6, 7]) {
    const cards = Array.from({ length: n }, (_, i) => card(`c${i}`, { techniqueId: 'seoi-nage' }));
    const p = await open('#/review', base({ cards }));
    for (let i = 0; i < 5; i += 1) {
      await p.click('답 확인', 250);
      await p.click('기억나요', 350);
    }
    const text = await body(p);
    const shown = text.includes('여기서 끊어도 돼요');
    expect(text.includes(`6 / ${n}`) && shown === (n !== 6), `9 ${n === 6 ? '6 / 6(마지막)에는 없다' : '6 / 7에는 있다'} (${shown ? '있음' : '없음'})`);
    if (n === 6) {
      await p.click('답 확인', 400);
      await shot(p, '9-last-card');
    }
    await p.close();
  }

  // ── 4·5·6·8 정리: 더한 기술만, 「다음」만, 오금 밑줄, 끝 화면 ──
  {
    const state = base({
      sessions: [
        { id: 's-today', date: iso(TODAY), techniqueIds: ['seoi-nage', 'o-uchi-gari'], unknownNotes: [], organizedTechniqueIds: ['seoi-nage'] },
      ],
      notes: { 'seoi-nage': [{ memo: '등을 붙여요', date: iso(TODAY), sessionId: 's-today' }] },
    });
    const p = await open('#/organize', state);
    const org = await body(p);
    // 진행은 대련 돌아보기까지 센다: 안다리후리기 하나 + 돌아보기
    expect(org.includes('정리 1 / 2 · 안다리후리기'), `5 더한 기술만 묻는다 (${org.split('\n').find((l) => l.startsWith('정리'))})`);
    expect(org.includes('업어치기는 전에 정리했어요'), '5 「업어치기는 전에 정리했어요」');
    expect(org.includes('기억 안 나요'), '4 적기 전 「기억 안 나요」');
    await shot(p, '5-organize-line');
    await type(p, '오른발을 두 발 사이로 깊게');
    const typed = await body(p);
    expect(!typed.includes('이 기술은 건너뛰기') && !typed.includes('기억 안 나요') && (await p.eval(`[...document.querySelectorAll('[aria-label="흐름 행동"] button')].map((b) => b.textContent.trim()).join('|')`)) === '다음', '4 글을 적으면 건너뛰기 없이 「다음」만');
    await shot(p, '4-organize-typed');
    await p.click('다 적었으면 표준 설명과 맞춰 보기', 700);
    const hasOgeum = await p.eval(`(() => { const b = [...document.querySelectorAll('button[data-term="ogeum"]')].find((x) => x.getBoundingClientRect().height > 0); if (!b) return false; b.scrollIntoView({ block: 'center' }); return true; })()`);
    expect(hasOgeum, '8 표준 설명 「오금」 점선 밑줄');
    await shot(p, '8-organize-ogeum');
    await p.eval(`document.querySelector('button[data-term="ogeum"]').click(); true`);
    await sleep(700);
    const sheet = await body(p);
    expect(sheet.includes('무릎 뒤쪽 오목한 곳') && !sheet.includes('용어 전체 보기'), '8 「오금」 → 풀이 시트(흐름 안이라 「용어 전체 보기」 없음)');
    await shot(p, '8-ogeum-sheet');
    await p.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
    await sleep(600);
    await p.click('다음', 1000);
    await p.click('건너뛰기', 1200); // 대련 돌아보기
    const handoff = await body(p);
    expect(handoff.includes('카드 2장이 생겼어요') && handoff.includes('내 문장 1장 · 단계 1장'), '6 「카드 2장이 생겼어요」 + 「내 문장 1장 · 단계 1장」');
    expect(handoff.includes('내일 복습에 먼저 나와요'), '2 정리 끝 「내일 복습에 먼저 나와요」');
    expect(handoff.includes('닫기') && !handoff.includes('나중에'), '6 왼쪽 위 「닫기」');
    expect((await scrollTop(p)) === 0, '6 정리 끝 화면 맨 위');
    await shot(p, '6-handoff');
    await p.click('닫기', 1000);
    expect((await p.eval('location.hash')) === '#/' || (await p.eval('location.hash')) === '', '6 「닫기」 → 이번 주');
    await p.close();
  }

  // ── 7 알림 자리와 3초 ──
  {
    const state = base({
      notes: { 'o-soto-gari': [{ memo: '오금으로 오금을. 끌어당기는 손 놓지 않기', date: iso(day(-3)) }] },
    });
    const p = await open('#/tech/o-soto-gari', state);
    await p.click('내 메모', 700);
    await p.click('고치기', 800);
    await type(p, '오금으로 오금을. 끌어당기는 손은 끝까지');
    await p.click('저장', 600);
    const toast = await toastRect(p);
    const head = await headBottom(p);
    const memo = await p.eval(`(() => { const n = [...document.querySelectorAll('p, span')].find((x) => x.textContent.trim().startsWith('오금으로 오금을. 끌어당기는 손은 끝까지') && x.getBoundingClientRect().height > 0); return n ? Math.round(n.getBoundingClientRect().top) : null; })()`);
    expect(toast !== null && head !== null && toast.top >= head - 1, `7 알림이 머리 아래에 뜬다 (머리 ${head}, 알림 ${JSON.stringify(toast)})`);
    expect(toast !== null && memo !== null && (toast.bottom <= memo || toast.top > memo + 30), `7 알림이 「내 메모」 글을 가리지 않는다 (메모 ${memo})`);
    await shot(p, '7-toast-memo');
    await sleep(3400);
    expect((await toastRect(p)) === null, '7 3초 뒤 저절로 사라진다');
    await p.close();

    // 정리 중 입력칸에 포커스가 있을 때: 알림(질문 담기)은 위에 뜨고 입력칸을 가리지 않는다
    const q = await open('#/', base());
    await q.click('오늘 도장 다녀왔어요', 900);
    // 기술을 고르면 저장 화면으로 바뀐다(8차 써 보기 1). 알림은 다녀온 것만 남길 때
    await q.click('다녀온 것만 남기기', 600);
    const saved = await toastRect(q);
    const qHead = await headBottom(q);
    expect(saved !== null && saved.top >= qHead - 1 && saved.bottom < 812 / 2, `7 기록 저장 알림이 위쪽(머리 아래) (${JSON.stringify(saved)}, 머리 ${qHead})`);
    await shot(q, '7-toast-saved');
    await q.close();
  }

  // ── 8 용어: 장심 읽는 법, 오금 ──
  {
    const p = await open('#/tech/glossary', base());
    const text = await body(p);
    expect(text.includes('土踏まず · tsuchifumazu'), '8 「장심」 줄 「土踏まず · tsuchifumazu」');
    expect(text.includes('오금') && text.includes('무릎 뒤쪽 오목한 곳'), '8 용어에 「오금」');
    await p.scrollTo('장심', 400);
    await shot(p, '8-glossary');
    await p.close();
  }

  // ── 320×568 넘침 ──
  for (const [name, hash, state] of [
    ['organize', '#/organize', base({ sessions: [{ id: 's-today', date: iso(TODAY), techniqueIds: ['seoi-nage', 'o-uchi-gari'], unknownNotes: [], organizedTechniqueIds: ['seoi-nage'] }] })],
    ['review', '#/review', base({ cards: Array.from({ length: 3 }, (_, i) => card(`c${i}`)) })],
  ]) {
    const p = await open(hash, state, { width: 320, height: 568 });
    const o = await p.overflow();
    expect(o.ok, `320×568 ${name} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
    await p.screenshot(join(OUT, `review-flow-320-${name}.png`));
    await p.close();
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
