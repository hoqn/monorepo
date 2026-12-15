#!/usr/bin/env node
/**
 * 스펙 6 「첫 주 흐름 1 · 내 카드를 복습에 먼저」 스크린샷. 375×812, 넘침은 320×568도 본다.
 *
 *   node scripts/shoot-my-cards.mjs [기준 주소]   # docs/design-pass/my-cards-*.png
 *
 * 기대와 다르면 실패로 끝난다: 정리 끝 문구(계획 있을 때도 정리 끝으로 바로, 스펙 8-2), 이번 주 「내 카드 4장부터」, 다음 날 복습 8장(기본 카드는 절반까지) 중 1~4번째가
 * 내 카드이고 기본 카드에만 「기본 카드」 표시, 복습 끝 「… 복습 N장이 기다려요」(가장 가까운 다음 복습), 이미 있던 카드의 복습일이 그대로인지.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const TODAY = day(0);

const NAMES = ['오금대돌리기', '허벅다리걸기', '모두걸기', '발목받치기', '안뒤축후리기', '밖뒤축후리기', '허리후리기', '빗당겨치기', '배대뒤치기', '어깨로메치기', '안오금띄기', '나오는발차기', '띄어치기', '곁누르기'];
const seedCard = (i, dueDate) => ({ id: `seed-${i}`, type: '명칭', front: `이 기술 이름은? (${i + 1})`, back: NAMES[i % NAMES.length], step: 0, dueDate, isSeed: true });
const ownCard = (id, techniqueId, type, back, extra = {}) => ({
  id,
  techniqueId,
  type,
  front: type === '내 메모' ? '지난번에 뭐가 중요했어요?' : '순서를 떠올려 보세요',
  back,
  step: 0,
  dueDate: TODAY,
  organizedAt: day(-1),
  ...extra,
});
const base = (extra) => ({
  schemaVersion: 2,
  notes: {},
  reps: {},
  reviewLog: [],
  settings: { trainingWeekdays: [], autoplayVideo: false },
  reviewProgress: null,
  checkins: [],
  questions: [],
  plans: [],
  planChecks: [],
  restWeeks: [],
  ...extra,
});

const pending = { id: 's-today', date: TODAY, techniqueIds: ['seoi-nage', 'o-soto-gari'], unknownNotes: [] };
const PLAN = {
  id: 'plan-move',
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'o-uchi-gari',
  trigger: { text: '다리 넓게 벌어지면', origin: { kind: 'guide', techniqueId: 'o-uchi-gari', field: 'trigger', index: 0, sourceIds: ['x'] } },
  cue: { text: '깊이 디뎌 크게 후리기', origin: { kind: 'guide', techniqueId: 'o-uchi-gari', field: 'cue', index: 0, sourceIds: ['x'] } },
  sentence: '다리 넓게 벌어지면 안다리',
  isEdited: false,
  createdAt: new Date(Date.now() - 20 * 864e5).toISOString(),
  origin: 'builder',
  status: 'active',
  windowStart: day(-20),
  questionIds: [],
};

const states = {
  /** 오늘 기록 하나(업어치기·밭다리후리기)를 정리할 차례, 계획 없음 → 정리 끝(Handoff) */
  'organize-handoff': () => base({ sessions: [pending], cards: Array.from({ length: 30 }, (_, i) => seedCard(i, day(Math.floor(i / 10)))) }),
  /** 같은 기록, 활성 계획과 이 기록의 회고(빠른 기록에서 답함)가 있음 → 돌아보기·다음 계획 없이 정리 끝(스펙 8-2) */
  'organize-plan': () =>
    base({
      sessions: [pending],
      cards: Array.from({ length: 30 }, (_, i) => seedCard(i, day(Math.floor(i / 10)))),
      plans: [PLAN],
      planChecks: [{ id: 'c1', planId: PLAN.id, sessionId: pending.id, date: TODAY, reach: 'tried', blankMoments: [], editedIn: 'quick-log' }],
    }),
  /** 정리한 다음 날: 내 카드 4장 + 복습일이 된 기본 카드 14장, 예전 규칙(3일 뒤)으로 잡힌 내 카드 하나 */
  'next-day': () => {
    // 계획 키를 비워 두면 앱이 첫 사용처럼 관찰 계획을 깐다(키 단위 복구). 「대련 계획 세우기」가 주 버튼을 차지하지 않게
    const { plans: _plans, planChecks: _checks, ...rest } = base({
      sessions: [{ id: 's-1', date: day(-1), techniqueIds: ['seoi-nage', 'o-soto-gari'], unknownNotes: [], organizedAt: day(-1) }],
      cards: [
        ...Array.from({ length: 14 }, (_, i) => seedCard(i, i < 4 ? day(-1) : TODAY)),
        ...Array.from({ length: 16 }, (_, i) => seedCard(14 + i, day(1))),
        ownCard('m-seoi', 'seoi-nage', '내 메모', '등을 상대 배에 붙여요', { sessionId: 's-1', memoDate: day(-1) }),
        ownCard('m-seoi-step', 'seoi-nage', '순서', '잡기 → 돌기 → 업기'),
        ownCard('m-osoto', 'o-soto-gari', '내 메모', '뒤꿈치로 후려요', { sessionId: 's-1', memoDate: day(-1) }),
        ownCard('m-osoto-step', 'o-soto-gari', '순서', '끌기 → 디딤 → 후리기'),
        ownCard('m-old', 'kesa-gatame', '내 메모', '다리 넓게', { step: 1, dueDate: day(2), organizedAt: day(-1) }),
      ],
    });
    return rest;
  },
};

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};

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

const body = (p) => p.eval('document.body.innerText');
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);

/** 같은 상태·같은 동작을 320×568에서 다시 열어 가로 넘침을 본다 */
async function narrow(stateName, hash, act, label = stateName) {
  const p = await browser.newPage({ width: 320, height: 568 });
  await seed(p, BASE, states[stateName]());
  await p.goto(`${BASE}/${hash}`, 1500);
  await act(p);
  const o = await p.overflow();
  expect(o.ok, `320×568 ${label} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `my-cards-320-${label}.png`));
  await p.close();
}

async function open(stateName, hash) {
  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, states[stateName]());
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}
const shot = (p, name) => p.screenshot(join(OUT, `my-cards-${name}.png`));

async function organizeTwo(p) {
  await type(p, 'textarea', '등을 상대 배에 붙여요');
  await p.click('다음 기술', 900);
  await type(p, 'textarea', '뒤꿈치로 후려요');
  await p.click('정리 끝내기', 1200);
}

try {
  // ── 1. 정리 끝, 계획 없음(Handoff) ──
  {
    const p = await open('organize-handoff', '#/organize');
    await organizeTwo(p);
    const text = await body(p);
    expect(text.includes('카드 4장이 생겼어요'), 'Handoff 「카드 4장이 생겼어요」');
    expect(text.includes('내일 복습에 먼저 나와요'), 'Handoff 「내일 복습에 먼저 나와요」');
    const s = await stored(p);
    const made = s.cards.filter((c) => c.isSeed !== true);
    expect(made.length === 4 && made.every((c) => c.dueDate === day(1) && c.step === 0), `새 카드 4장 모두 내일·step 0 (${made.map((c) => `${c.dueDate}/${c.step}`).join(', ')})`);
    await shot(p, 'organize-handoff');
    await p.close();
    await narrow('organize-handoff', '#/organize', organizeTwo);
  }

  // ── 2. 정리 끝, 계획이 있어도 정리 끝으로 바로(스펙 8-2) ──
  {
    const p = await open('organize-plan', '#/organize');
    await organizeTwo(p);
    const text = await body(p);
    expect(text.includes('카드 4장이 생겼어요') && text.includes('내일 복습에 먼저 나와요'), '계획이 있어도 바로 정리 끝 「카드 4장이 생겼어요」');
    expect(!text.includes('대련 돌아보기') && !text.includes('어떤 계획으로'), '돌아보기(이미 답함)·다음 계획이 끼지 않는다');
    await shot(p, 'organize-plan-handoff');
    await p.close();
    await narrow('organize-plan', '#/organize', organizeTwo, 'organize-plan');
  }

  // ── 3. 다음 날: 이번 주 할 일 줄 → 복습 → 복습 끝 ──
  {
    const p = await open('next-day', '#/');
    const before = (await stored(p)).cards;
    const week = await body(p);
    expect(/약 \d+분 · 내 카드 4장부터/.test(week), '이번 주 할 일 줄 「약 N분 · 내 카드 4장부터」');
    expect(week.includes('복습 8장'), '이번 주 「복습 8장」(내 카드 4 + 기본 카드 4, 절반까지)');
    await shot(p, 'week');
    await narrow('next-day', '#/', async () => {}, 'week');

    await p.click('복습 8장', 1200);
    const s = await stored(p);
    const queue = s.reviewProgress?.queue ?? [];
    const own = new Set(['m-seoi', 'm-seoi-step', 'm-osoto', 'm-osoto-step']);
    expect(queue.length === 8, `오늘 복습 8장 (${queue.length})`);
    expect(queue.slice(0, 4).every((id) => own.has(id)), `1~4번째가 내 카드 (${queue.slice(0, 4).join(', ')})`);
    expect(!(await body(p)).includes('기본 카드'), '내 카드에는 「기본 카드」 표시가 없다');
    await shot(p, 'review-own');
    for (let i = 0; i < 4; i += 1) {
      await p.click('답 확인', 500);
      await p.click('기억나요', 700);
    }
    expect((await body(p)).includes('기본 카드'), '5번째(기본 카드)에 「기본 카드」 표시');
    await shot(p, 'review-seed');
    await narrow('next-day', '#/review', async (q) => {
      for (let i = 0; i < 4; i += 1) {
        await q.click('답 확인', 400);
        await q.click('기억나요', 600);
      }
    }, 'review-seed');
    for (let i = 0; i < 4; i += 1) {
      await p.click('답 확인', 500);
      await p.click('기억나요', 700);
    }
    const done = await body(p);
    const back = new Date(`${day(3)}T00:00:00`);
    const backWord = `${back.getMonth() + 1}월 ${back.getDate()}일(${'일월화수목금토'[back.getDay()]})`;
    // 복습 끝은 가장 가까운 다음 복습을 말한다(6차 써 보기). 내 카드만 남았으면 3일 뒤 날짜, 그 전에 다른 카드가 있으면 그날
    expect(/(내일|\d+월 \d+일\([일월화수목금토]\)) 복습 \d+장이 기다려요/.test(done) && !done.includes('내 카드는'), `복습 끝 「… 복습 N장이 기다려요」 (${done.split('\n').find((l) => l.includes('기다려요')) ?? '없음'}, 내 카드는 ${backWord})`);
    await shot(p, 'review-done');

    const after = (await stored(p)).cards;
    const old = (cards) => cards.find((c) => c.id === 'm-old');
    expect(JSON.stringify(old(after)) === JSON.stringify(old(before)), '이미 있던 카드(m-old)의 복습일·단계가 그대로');
    const deferred = after.filter((c) => c.isSeed && c.dueDate <= TODAY).length;
    expect(deferred === 10, `못 본 기본 카드 10장은 복습일이 지난 채 남는다 (${deferred})`);
    await p.close();
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
