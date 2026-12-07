#!/usr/bin/env node
/**
 * 7라운드(회고 연결 U4 · 용어 풀이) 스크린샷과 탭 수 실측. 375×812.
 *
 *   node scripts/shoot-r7.mjs [기준 주소]     # docs/design-pass/r7-*.png, 콘솔에 탭 수
 *
 * 끝에서 끝까지 한 번: 계획 + 회고 1번인 상태에서 빠른 기록에 칩 하나를 골라 저장하면 이번 주 카드에
 * 다음 순간 제안이 떠야 한다(안 뜨면 실패). 탭 수는 실제로 누른 횟수다(빠른 기록은 시트를 연 뒤부터, 여는 1탭은 같다).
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
const TODAY = iso(new Date());

const guide = (techniqueId, index = 0) => ({
  kind: 'guide',
  techniqueId,
  field: 'trigger',
  index,
  sourceIds: ['x'],
});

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

/** 업어치기: 가이드 신호가 둘이라 「같은 기술의 다른 신호」가 나온다. 힘 줄 곳에 「쓰리테」가 있다 */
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

/** 정리할 기록 하나(오늘). 이름 없는 메모가 없어서 바로 기술 정리로 간다 */
const pending = { id: 's-today', date: TODAY, techniqueIds: ['o-uchi-gari'], unknownNotes: [] };
const organized = (s) => ({ ...s, sessions: s.sessions.map((x) => ({ ...x, unknownNotes: [], organizedAt: x.date })) });

const states = {
  /** 관찰 계획(첫 사용과 같음) */
  observe: () => fixtureState(),
  /** 계획 없음(끝냄) */
  none: () => ({ ...fixtureState(), plans: [{ ...MOVE_PLAN, status: 'graduated', endedAt: iso(daysAgo(1)) }] }),
  /** 계획 있음, 회고 1번 */
  plan: () => ({ ...fixtureState(), plans: [MOVE_PLAN], planChecks: [check('c1', 'plan-move', 8, 'tried')] }),
  /** 정리: 오늘 기록에 탈의실에서 「걸었는데 막혔어요」를 골랐고, 그 앞에 한 번 걸어 봤어요 → R4 next */
  'organize-next': () => {
    const s = organized(fixtureState());
    return {
      ...s,
      sessions: [...s.sessions, pending],
      plans: [MOVE_PLAN],
      planChecks: [check('c1', 'plan-move', 8, 'tried'), check('c2', 'plan-move', 0, 'tried-blocked', 's-today')],
    };
  },
  /** 정리: 탈의실을 건너뜀. 앞에 「신호가 안 보였어요」 한 번 → RP에서 한 번 더 고르면 R4 easier(다른 신호) */
  'organize-easier': () => {
    const s = organized(fixtureState());
    return {
      ...s,
      sessions: [...s.sessions, { ...pending, techniqueIds: ['seoi-nage'] }],
      plans: [SEOI_PLAN],
      planChecks: [check('c1', 'plan-seoi', 8, 'missed')],
    };
  },
  /** 정리: 회고 1번째 → R4 그대로 */
  'organize-keep': () => {
    const s = organized(fixtureState());
    return {
      ...s,
      sessions: [...s.sessions, pending],
      plans: [MOVE_PLAN],
      planChecks: [check('c2', 'plan-move', 0, 'tried', 's-today')],
    };
  },
  /** 기술 상세·계획 카드 용어 풀이 확인용 */
  seoi: () => ({ ...fixtureState(), plans: [SEOI_PLAN], planChecks: [] }),
};

const browser = await launch();
const taps = [];
const failures = [];

async function open(stateName, hash = '#/', width = 375) {
  const p = await browser.newPage({ width, height: 812 });
  await seed(p, BASE, states[stateName]());
  await p.goto(`${BASE}/${hash}`, 1200);
  return p;
}

async function shoot(p, name) {
  const file = `r7-${name}.png`;
  await p.screenshot(join(OUT, file));
  console.log(file);
}

/** 선택 카드(SelectableCard)처럼 버튼 역할이 없는 것: 글자가 맞는 요소를 누른다(클릭이 카드까지 올라간다) */
async function clickCard(p, text, waitMs = 500) {
  const ok = await p.eval(`(() => {
    const want = ${JSON.stringify(text)};
    // SelectableCard는 역할 없는 div가 클릭을 받는다. 글자 요소를 누르면 거기까지 올라간다.
    const hit = [...document.querySelectorAll('*')].find((n) => n.childElementCount === 0 && n.textContent.trim() === want);
    if (!hit) return false;
    hit.scrollIntoView({ block: 'center' });
    hit.click();
    return true;
  })()`);
  if (!ok) throw new Error(`카드를 못 찾았어요: ${text}`);
  await new Promise((r) => setTimeout(r, waitMs));
}

async function type(p, selector, text) {
  await p.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await new Promise((r) => setTimeout(r, 400));
}

const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const hasText = (p, text) => p.eval(`document.body.innerText.includes(${JSON.stringify(text)})`);

/** 정리 흐름에서 기술 메모를 적고 넘긴다(탭 수에 넣지 않는다: 이 라운드가 바꾼 부분이 아니다) */
async function organizeMemo(p) {
  await type(p, 'textarea', '안쪽으로 깊이 디뎠어요');
  await p.click('정리 끝내기', 900);
}

try {
  // ── 1. 빠른 기록 ──
  for (const [name, label] of [
    ['plan', 'quicklog-plan'],
    ['observe', 'quicklog-observe'],
    ['none', 'quicklog-none'],
  ]) {
    const p = await open(name, '#/log', 375);
    await p.click('안다리후리기', 300);
    if (name === 'plan') await p.click('한 번 걸어 봤어요', 300);
    if (name === 'observe') await p.click('잡기 싸움에서', 300);
    await shoot(p, label);
    await p.close();
  }

  // 탭 수: 빠른 기록(계획 없음 = 칩 추가 전과 같은 화면) / 계획 있음
  {
    const p = await open('none', '#/log');
    let n = 0;
    for (const t of ['안다리후리기', '저장 · 1개']) {
      await p.click(t, 700);
      n += 1;
    }
    taps.push({ label: '빠른 기록 · 계획 없음(칩 추가 전과 같음)', taps: n });
    await p.close();
  }
  {
    // 끝에서 끝까지: 회고 1번 + 빠른 기록에서 「한 번 걸어 봤어요」 → 이번 주에 다음 순간 제안
    const p = await open('plan');
    if (await hasText(p, '두 번 걸어 봤어요')) failures.push('기록 전에 이미 제안이 떠 있어요');
    await p.hash('#/log', 1200);
    let n = 0;
    for (const t of ['안다리후리기', '한 번 걸어 봤어요', '저장 · 1개']) {
      await p.click(t, 700);
      n += 1;
    }
    taps.push({ label: '빠른 기록 · 계획 있음(기술 1 + 계획 칩 1)', taps: n });
    const s = await stored(p);
    const check = s.planChecks.find((c) => c.date === TODAY);
    if (check?.reach !== 'tried') failures.push(`빠른 기록 칩이 회고로 안 남았어요: ${JSON.stringify(check)}`);
    await new Promise((r) => setTimeout(r, 1500)); // 토스트가 걷히길
    if (!(await hasText(p, '두 번 걸어 봤어요'))) failures.push('빠른 기록 뒤 이번 주에 다음 순간 제안이 안 떴어요');
    await shoot(p, 'week-suggested');
    await p.close();
  }

  // ── 2. 정리 RP와 R4 ──
  {
    // next: 탈의실 답이 골라진 채로 RP → 다음 → R4(다음 순간이 기본) → 확정
    const p = await open('organize-next', '#/organize');
    await organizeMemo(p);
    await shoot(p, 'reflect');
    await p.click('다음', 900);
    await shoot(p, 'next-plan-next');
    let n = 0;
    await p.click('이 계획으로', 1000);
    n += 1;
    const s = await stored(p);
    const active = [...s.plans].reverse().find((x) => x.status === 'active');
    if (active?.sentence !== '안다리 막히면 밭다리로') failures.push(`R4 다음 순간 확정 실패: ${active?.sentence}`);
    taps.push({ label: 'R4 다음 계획 · 기본 선택 그대로 확정', taps: n, sentence: active?.sentence });
    await p.close();
  }
  {
    // easier: 탈의실을 건너뛴 기록 → RP에서 처음 칩을 고름 → R4 쉽게(다른 신호)
    const p = await open('organize-easier', '#/organize');
    await organizeMemo(p);
    await shoot(p, 'reflect-empty');
    let n = 0;
    await p.click('신호가 안 보였어요', 400);
    n += 1;
    await p.click('다음', 900);
    n += 1;
    await shoot(p, 'next-plan-easier');
    await p.click('이 계획으로', 1000);
    n += 1;
    const s = await stored(p);
    const active = [...s.plans].reverse().find((x) => x.status === 'active');
    if (active?.sentence !== '왼발로 체중 옮길 때 업어치기') failures.push(`R4 쉽게(다른 신호) 확정 실패: ${active?.sentence}`);
    taps.push({ label: 'RP 칩 처음 고름 → R4 쉽게 기본 확정', taps: n, sentence: active?.sentence });
    await p.close();
  }
  {
    // keep: 그대로가 기본. 다른 카드를 고르면 2탭
    const p = await open('organize-keep', '#/organize');
    await organizeMemo(p);
    await p.click('다음', 900);
    await shoot(p, 'next-plan-keep');
    let n = 0;
    await clickCard(p, '처음부터 다시 고르기');
    n += 1;
    await p.click('계획 고르러 가기', 1000);
    n += 1;
    const onBuilder = await hasText(p, '이번 주엔 어느 순간 하나만 잡을까요?');
    if (!onBuilder) failures.push('R4 직접 고르기 → 계획 만들기로 안 갔어요');
    taps.push({ label: 'R4 다른 선택지(직접 고르기) → 계획 만들기', taps: n });
    await p.close();
  }
  {
    // 그대로 확정 1탭
    const p = await open('organize-keep', '#/organize');
    await organizeMemo(p);
    await p.click('다음', 900);
    let n = 0;
    await p.click('이 계획으로', 1000);
    n += 1;
    const s = await stored(p);
    const active = [...s.plans].reverse().find((x) => x.status === 'active');
    if (active?.id !== 'plan-move') failures.push('R4 그대로인데 계획이 바뀌었어요');
    taps.push({ label: 'R4 그대로 확정', taps: n, sentence: active?.sentence });
    await p.close();
  }

  // ── 3. 검증 데이터 ──
  {
    const p = await open('organize-next', '#/settings');
    await p.click('검증 데이터', 600);
    await p.scrollTo('검증 데이터');
    await shoot(p, 'settings-metrics');
    await p.close();
  }

  // ── 4. 용어 풀이 ──
  {
    const p = await open('seoi', '#/');
    await shoot(p, 'gloss-plan-card');
    await p.close();
    const d = await open('seoi', '#/tech/seoi-nage');
    await d.scrollTo('가이드');
    await shoot(d, 'gloss-guide');
    await d.close();
    const b = await open('seoi', '#/plan?moment=move');
    await b.click('업어치기', 600);
    await shoot(b, 'gloss-builder');
    await b.close();
  }
} finally {
  await browser.close();
}

console.log('\n탭 수');
taps.forEach((t) => console.log(`  ${t.taps}탭  ${t.label}${t.sentence ? `  →  「${t.sentence}」` : ''}`));
if (failures.length > 0) {
  console.log(`\n실패 ${failures.length}건`);
  failures.forEach((f) => console.log(`  ✗ ${f}`));
  process.exit(1);
}
console.log('\n통과');
