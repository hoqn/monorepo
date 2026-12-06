#!/usr/bin/env node
/**
 * 6라운드(대련 한 장 계획) 스크린샷과 탭 수 실측. 375×812.
 *
 *   node scripts/shoot-r6.mjs [기준 주소]     # docs/design-pass/r6-*.png, 콘솔에 경로별 탭 수
 *
 * 탭 수는 이번 주 화면에서 확정까지 실제로 누른 횟수다(설계 5-1: 처음 5탭 이하, 이어받기 1~2탭).
 * 누른 뒤 저장된 계획 문장을 localStorage에서 읽어 함께 적는다(눌렀는데 저장이 안 되면 실패로 끝난다).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

const MOVE_PLAN = {
  id: 'plan-move',
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'o-uchi-gari',
  trigger: {
    text: '다리 넓게 벌어지면',
    origin: { kind: 'guide', techniqueId: 'o-uchi-gari', field: 'trigger', index: 0, sourceIds: ['ijf-o-uchi-gari'] },
  },
  cue: {
    text: '깊이 디뎌 크게 후리기',
    origin: { kind: 'guide', techniqueId: 'o-uchi-gari', field: 'cue', index: 0, sourceIds: ['ijf-o-uchi-gari'] },
  },
  sentence: '다리 넓게 벌어지면 안다리',
  isEdited: false,
  createdAt: daysAgo(10).toISOString(),
  origin: 'builder',
  status: 'active',
  windowStart: iso(daysAgo(10)),
  questionIds: [],
};

const check = (id, planId, n, reach) => ({
  id,
  planId,
  sessionId: `s-${id}`,
  date: iso(daysAgo(n)),
  reach,
  blankMoments: [],
  editedIn: 'quick-log',
});

const states = {
  /** 첫 사용과 같은 관찰 계획(계획 키 없음 → 관찰 계획) */
  observe: () => fixtureState(),
  /** 계획을 끝내고 다음 계획을 안 고른 상태(Dock 순위 4) */
  none: () => ({
    ...fixtureState(),
    plans: [{ ...MOVE_PLAN, status: 'graduated', endedAt: iso(daysAgo(1)) }],
    planChecks: [],
  }),
  /** 이번 주는 계획 없이 */
  off: () => {
    const monday = new Date();
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return {
      ...fixtureState(),
      plans: [{ ...MOVE_PLAN, status: 'replaced', endedAt: iso(new Date()) }],
      planOffWeeks: [iso(monday)],
    };
  },
  /** 계획 있음, 회고 1번(제안 없음) */
  plan: () => ({ ...fixtureState(), plans: [MOVE_PLAN], planChecks: [check('c1', 'plan-move', 3, 'tried-blocked')] }),
  /** 3일 중 2일 걸어 봤어요 → 다음 순간 제안 */
  next: () => ({
    ...fixtureState(),
    plans: [MOVE_PLAN],
    planChecks: [check('c1', 'plan-move', 8, 'tried'), check('c2', 'plan-move', 3, 'tried-blocked')],
  }),
  /** 2일 연속 못 들어갔어요 → 쉽게 제안 */
  easier: () => ({
    ...fixtureState(),
    plans: [MOVE_PLAN],
    planChecks: [check('c1', 'plan-move', 8, 'froze'), check('c2', 'plan-move', 3, 'froze')],
  }),
};

const browser = await launch();
const taps = [];

async function open(stateName, hash = '#/') {
  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, states[stateName]());
  await p.goto(`${BASE}/${hash}`, 1200);
  return p;
}

async function shoot(p, name) {
  const file = `r6-${name}.png`;
  await p.screenshot(join(OUT, file));
  console.log(file);
}

/** 이번 주에서 시작해 누른 횟수를 세고, 저장된 활성 계획 문장을 돌려준다 */
async function measure(label, stateName, steps) {
  const p = await open(stateName);
  let n = 0;
  for (const step of steps) {
    await p.click(step, 700);
    n += 1;
  }
  const sentence = await p.eval(`(() => {
    const s = JSON.parse(localStorage.getItem('judo-log:state:v2'));
    const active = [...s.plans].reverse().find((x) => x.status === 'active');
    return active ? active.sentence : null;
  })()`);
  taps.push({ label, taps: n, sentence, steps: steps.join(' → ') });
  await p.close();
}

/** React가 관리하는 입력창에 글자를 넣는다 */
async function type(p, selector, text) {
  await p.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await new Promise((r) => setTimeout(r, 500));
}

try {
  // ── 이번 주 ──
  for (const name of ['observe', 'none', 'off', 'plan', 'next', 'easier']) {
    const p = await open(name);
    await shoot(p, `week-${name}`);
    await p.close();
  }

  // ── 바꾸기 시트 ──
  {
    const p = await open('plan');
    await p.click('바꾸기', 1500);
    await shoot(p, 'change-sheet');
    await p.close();
  }

  // ── 계획 만들기 단계 ──
  {
    const p = await open('observe');
    await p.click('대련 계획 세우기 · 약 1분', 1200);
    await shoot(p, 'builder-p1');
    await p.click('잡기 싸움', 700);
    await shoot(p, 'builder-grip-empty');
    await p.click('깃 먼저', 500);
    await shoot(p, 'builder-grip');
    await p.click('다른 순간 고르기', 500);
    await p.click('잡고 움직일 때', 700);
    await shoot(p, 'builder-move-empty');
    await p.click('업어치기', 600);
    await shoot(p, 'builder-move-two-signals');
    await p.click('앞으로 끌려 나오면', 500);
    await shoot(p, 'builder-move');
    await p.click('더 보기', 500);
    await p.click('허벅다리걸기', 600);
    await p.click('몸이 앞으로 숙여지면', 500);
    await p.scrollTo('내 계획');
    await shoot(p, 'builder-risk-warning');
    // 가이드 없는 기술(검색)
    await p.click('다른 기술', 900);
    await type(p, 'input[aria-label="기술 검색"], input[placeholder^="안다리"]', '발뒤축후리기');
    await shoot(p, 'builder-search');
    await p.click('발뒤축후리기', 900);
    await p.scrollTo('내 계획');
    await shoot(p, 'builder-no-guide');
    await p.click('다른 순간 고르기', 500);
    await p.click('기술이 막혔을 때', 700);
    await p.click('안다리후리기', 600);
    await shoot(p, 'builder-chain');
    await p.click('업어치기', 600);
    await shoot(p, 'builder-chain-ask');
    await p.click('다른 순간 고르기', 500);
    await p.click('상대가 공격해 올 때', 700);
    await p.click('업어치기', 600);
    await shoot(p, 'builder-defend-ask');
    await p.click('문장 고치기', 900);
    await shoot(p, 'builder-edit-sheet');
    await p.close();
  }

  // ── 탭 수 ──
  await measure('처음 · 잡기 싸움', 'observe', [
    '대련 계획 세우기 · 약 1분',
    '잡기 싸움',
    '깃 먼저',
    '이 문장으로 갈게요',
  ]);
  await measure('처음 · 잡고 움직일 때(신호 1개)', 'observe', [
    '대련 계획 세우기 · 약 1분',
    '잡고 움직일 때',
    '안다리후리기',
    '이 문장으로 갈게요',
  ]);
  await measure('처음 · 잡고 움직일 때(신호 2개)', 'observe', [
    '대련 계획 세우기 · 약 1분',
    '잡고 움직일 때',
    '업어치기',
    '앞으로 끌려 나오면',
    '이 문장으로 갈게요',
  ]);
  await measure('처음 · 기술이 막혔을 때(직전 move 계획 있음)', 'plan', [
    '바꾸기',
    '처음부터 다시 고르기',
    '기술이 막혔을 때',
    '이 문장으로 갈게요',
  ]);
  await measure('처음 · 상대가 공격해 올 때', 'observe', [
    '대련 계획 세우기 · 약 1분',
    '상대가 공격해 올 때',
    '업어치기',
    '이 문장으로 갈게요',
  ]);
  await measure('관찰만 하기', 'none', ['대련 계획 세우기 · 약 1분', '아직 모르겠어요 · 하얘지는 곳만 봐 두기']);
  await measure('이어받기 · 다음 순간 제안 수락', 'next', ['다음 순간으로', '이 문장으로 갈게요']);
  await measure('이어받기 · 쉽게 제안 수락', 'easier', ['한 단계 쉽게', '이 문장으로 갈게요']);
  await measure('직접 넘기기 · 바꾸기 시트', 'plan', ['바꾸기', '다음 순간으로', '이 문장으로 갈게요']);
} finally {
  await browser.close();
}

console.log('\n탭 수(이번 주 → 확정)');
taps.forEach((t) => console.log(`  ${t.taps}탭  ${t.label}  →  「${t.sentence}」\n        ${t.steps}`));
const over = taps.filter((t) => t.taps > 5 || t.sentence === null);
if (over.length > 0) {
  console.log(`\n목표 밖 ${over.length}건`);
  process.exit(1);
}
