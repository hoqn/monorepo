#!/usr/bin/env node
/**
 * 9라운드(막는 법 · 계획 심상 카드) 스크린샷과 확인. 375×812, 그리고 320×568 가로 넘침.
 *
 *   node scripts/shoot-r9.mjs [기준 주소]     # docs/design-pass/r9-*.png
 *
 * 수련 요일은 「내일」로 맞춰서 언제 돌려도 전날 화면이 나온다. 기대와 다르면 실패로 끝난다.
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
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

/** U5 전에 저장된 모양 그대로(계획에 cardId가 없고 카드도 없다) */
const PLAN = {
  id: 'plan-move',
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'seoi-nage',
  trigger: {
    text: '앞으로 끌려 나오면',
    origin: { kind: 'guide', techniqueId: 'seoi-nage', field: 'trigger', index: 0, sourceIds: ['ijf-seoi-nage'] },
  },
  cue: {
    text: '쓰리테 위팔은 어깨 높이',
    origin: { kind: 'guide', techniqueId: 'seoi-nage', field: 'cue', index: 0, sourceIds: ['deguchi-2013-seoi'] },
  },
  sentence: '앞으로 끌려 나오면 업어치기',
  isEdited: false,
  createdAt: day(-20).toISOString(),
  origin: 'builder',
  status: 'active',
  windowStart: iso(day(-20)),
  questionIds: [],
};

function eveState(extra = {}) {
  const s = fixtureState({ questions: false });
  return {
    ...s,
    sessions: s.sessions.map((x) => ({ ...x, unknownNotes: [], organizedAt: x.date })),
    settings: { trainingWeekdays: [day(1).getDay()], autoplayVideo: false },
    checkins: [{ date: iso(day(-6)), answer: 'missed' }],
    plans: [PLAN],
    ...extra,
  };
}

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};

async function run(width, height, withShots) {
  const p = await browser.newPage({ width, height });
  const shot = async (name) => {
    if (withShots) await p.screenshot(join(OUT, `r9-${name}.png`));
    const o = await p.overflow();
    expect(o.ok && o.offenders.length === 0, `${width}px ${name} 가로 넘침 없음 ${o.offenders.join(' ')}`);
  };
  const body = () => p.eval('document.body.innerText');
  const has = async (text, what = text) => expect((await body()).includes(text), `${width}px ${what}`);
  const saved = () => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);

  // ── 막는 법 ──
  await seed(p, BASE, eveState());
  await p.goto(`${BASE}/#/plan?moment=defend`, 1500);
  await p.click('밭다리후리기');
  await has('밭다리 오면 오른발 뒤로 빼기', '기본 문장은 출처 있는 대응');
  await shot('defend-osoto');
  await p.scrollTo('언제 알아채요?');
  await shot('defend-osoto-signals');
  await p.click('뒤꿈치에 체중 실리면');
  await p.scrollTo('내 계획');
  await has('신호는 사범님 확인 전이에요');
  await shot('defend-osoto-mirrored');
  for (const [i, title] of ['알아채는 신호', '막는 법 · 피하는 법', '낙법으로 받을 때 · 안전', '피한 뒤 내가 거는 되치기', '어떤 기술이든, 막을 때 원칙'].entries()) {
    await p.click(title);
    await p.scrollTo(title);
    await shot(`defend-osoto-notes-${i + 1}`);
    await p.click(title);
  }
  await p.scrollTo('내 계획');
  await p.click('업어치기');
  await has('「머리로 버티지 않기」는 막는 동작이 아니라 하지 말 것이에요');
  await shot('defend-seoi');
  await p.click('안다리후리기');
  await p.click('상대 오른발이 다리 사이로 오면');
  await shot('defend-ouchi-longest');

  // ── 계획 심상 카드 ── 카드 없이 저장된 계획에서 시작한다
  const hasNot = async (text, what) => expect(!(await body()).includes(text), `${width}px ${what}`);
  const planCards = (s) => s.cards.filter((c) => c.planId !== undefined);
  await seed(p, BASE, eveState({ cards: [] }));
  await p.goto(`${BASE}/`, 1500);
  await has('계획 떠올리기 · 30초', '카드가 계획뿐이면 Dock 이름');
  expect(planCards(await saved()).length <= 1, `${width}px 카드는 한 장`);
  await shot('plan-card-dock');

  await seed(p, BASE, eveState());
  await p.goto(`${BASE}/`, 1500);
  await p.goto(`${BASE}/`, 1500);
  await p.click('복습 ');
  await has('판이 시작되는 장면부터 세 번 그려 보세요', '계획 카드가 맨 앞');
  await shot('plan-card-front');
  await p.click('다 그렸어요');
  await has('힘은 · 쓰리테', '뒷면에 힘 줄 곳');
  await hasNot('기억나요', '평가 버튼 없음');
  await shot('plan-card-back');
  const before = await saved();
  await p.goto(`${BASE}/`, 1500);
  await p.click('복습 ');
  await has('판이 시작되는 장면부터 세 번 그려 보세요', '「다 그렸어요」까지만이면 다시 열어도 그 카드');
  await p.click('다 그렸어요');
  await p.click('다음');
  const after = await saved();
  expect(planCards(after).length === 1 && planCards(after)[0].rehearsedAt === iso(day(0)), `${width}px 오늘 봤다고 남는다`);
  expect(after.reviewLog.length === before.reviewLog.length, `${width}px 평가 기록은 그대로`);
  await p.goto(`${BASE}/`, 1500);
  await p.click('이어서 ');
  await hasNot('판이 시작되는 장면부터', '「다음」 뒤에는 다시 열어도 안 나온다');
  await has('2 / ', '하던 자리부터 이어진다');
  await p.close();
}

try {
  await run(375, 812, true);
  await run(320, 568, false);
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`기대와 다른 것 ${failed}개`);
  process.exit(1);
}
