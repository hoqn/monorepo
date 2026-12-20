#!/usr/bin/env node
/**
 * 8차 써 보기 반영(다녀와서 기록 → 바로 정리). 375×812로 찍고(docs/design-pass/after-dojo-*.png) 320×568 넘침을 본다.
 *   node scripts/shoot-after-dojo.mjs [주소]
 * S씨 흐름 그대로: 밀린 지난 기록(3일 전)이 있고 오늘 어깨로메치기를 배웠다. 어깨로메치기에는 들은 사범님 답이 있다.
 * 요일은 내일을 수련일로 둔다(날짜와 상관없이 돈다). 기대와 다르면 실패로 끝난다.
 *
 * 1 저장 → 시트가 「오늘 배운 어깨로메치기, 지금 정리할까요?」로 바뀜, 「지금 정리하기 · 약 N분」·「나중에」
 * 2 「지금 정리하기」 → 오늘 기록부터, 대련 돌아보기를 다시 묻지 않음(빠른 기록에서 답함), 사범님 답 인용·「이 말 옮겨 쓰기」
 * 3 정리 끝 → 작은 글 「밀린 기록 1개 · 나중에 해도 돼요」(9차) → 밀린 지난 기록(대련 돌아보기 없이 「정리 1 / 2」)
 * 4 「나중에」 → 홈: 도장 가는 날 카드 없음, Dock 「정리하기 · 오늘 · 어깨로메치기」
 * 5 답 저장 알림이 실제 날(오늘 앞당겨지면 「복습에 나와요」)
 * 6 설정 시트 「닫기」·요일 바꾸면 「저장했어요」
 * 7 요일을 오늘 정했으면 지난 수련일을 묻지 않음
 * 8 기록 칩: 물을 것·들은 답 기술이 앞, 찾아서 고른 기술은 목록에 더해짐
 * 9 물을 것 맨 아래 「뺀 질문 N개」 → 뺀 질문이 펼쳐진 시트
 * 10 영상 바로 가기 칩을 바꿔 누를 때 회색 중간색이 없음(실제 YouTube)
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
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
const SIZE = { width: 375, height: 812 };
const SMALL = { width: 320, height: 568 };

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const now = new Date();
const TODAY = iso(now);
const daysAgo = (n) => {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  return iso(d);
};
const TOMORROW_WEEKDAY = (now.getDay() + 1) % 7;
const ANSWER = '무릎을 굽혀 낮게 들어가고, 상대 다리 사이로 머리를 넣어요';

/** S씨 상태: 대련 목표 「소매 먼저 잡기」(열흘 전부터), 밀린 기록 3일 전, 어깨로메치기에 들은 답 하나 */
function afterDojoState() {
  const s = fixtureState({ autoplayVideo: false });
  s.settings.trainingWeekdays = [TOMORROW_WEEKDAY];
  s.plans = [
    {
      id: 'p-grip',
      kind: 'moment',
      moment: 'grip',
      shape: 'full',
      grip: { text: '소매 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-sleeve' } },
      sentence: '소매 먼저 잡기',
      isEdited: false,
      createdAt: `${daysAgo(10)}T09:00:00.000Z`,
      origin: 'builder',
      status: 'active',
      windowStart: daysAgo(10),
      questionIds: [],
    },
  ];
  s.planChecks = [];
  s.questions = [
    ...s.questions,
    {
      id: 'q-kata',
      techniqueId: 'kata-guruma',
      text: '어깨로메치기에서 몸을 얼마나 낮춰요?',
      origin: 'mine',
      addedAt: daysAgo(1),
      answeredAt: TODAY,
      answer: ANSWER,
    },
  ];
  return s;
}

const body = (p) => p.eval('document.body.innerText');
const sheetText = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
/** 맨 위 시트 안의 단추를 누른다 */
async function clickInSheet(p, label, waitMs = 900) {
  const ok = await p.eval(`(() => {
    const ds = [...document.querySelectorAll('dialog[open]')];
    const d = ds[ds.length - 1];
    const want = ${JSON.stringify(label)};
    const all = d ? [...d.querySelectorAll('button, [role="button"], input[type="checkbox"]')] : [];
    const b = all.find((n) => n.textContent.trim() === want) ?? all.find((n) => (n.getAttribute('aria-label') ?? '').trim() === want)
      ?? all.find((n) => n.closest('label')?.textContent.trim() === want);
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  })()`);
  if (!ok) throw new Error(`시트에서 못 찾았어요: ${label}\n${await sheetText(p)}`);
  await sleep(waitMs);
}
async function typeInto(p, selector, text, which = 'last') {
  await p.eval(`(() => {
    const all = document.querySelectorAll(${JSON.stringify(selector)});
    const el = ${JSON.stringify(which)} === 'first' ? all[0] : all[all.length - 1];
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
}
const dockLabel = (p) =>
  p.eval(`(() => { const f = [...document.querySelectorAll('footer, [aria-label="주요 행동"]')].at(-1); return f ? f.querySelector('button')?.textContent.trim() ?? null : null; })()`);
/** 빠른 기록 칩(눌림 단추) 이름들 */
const chipNames = (p) =>
  p.eval(`[...document.querySelectorAll('dialog[open] button[aria-pressed]')].map((b) => (b.getAttribute('aria-label') ?? b.textContent).trim()).filter((t) => !t.includes('대련') && !t.includes('잡') && !t.includes('잊') && !t.includes('얼어') && !t.includes('끊'))`);
const textarea = (p) => p.eval(`document.querySelector('textarea')?.value ?? null`);
const scrollTop = (p) =>
  p.eval(`Math.round(Math.max(0, ...[...document.querySelectorAll('.astryx-layout-content')].filter((el) => el.clientHeight > 0).map((el) => el.scrollTop)))`);
async function overflowAt(state, hash, label, prepare) {
  const p = await browser.newPage(SMALL);
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  if (prepare !== undefined) await prepare(p);
  const o = await p.overflow();
  expect(o.ok, `320 넘침 없음: ${label} ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `after-dojo-320-${label}.png`));
}

/** 기록 시트에서 어깨로메치기 + 대련 칩 하나 고르고 저장 */
async function logToday(p) {
  await p.goto(`${BASE}/#/log`, 1200);
  await clickInSheet(p, '어깨로메치기', 300);
  await clickInSheet(p, '먼저 잡으려고 해 봤어요', 300);
  await clickInSheet(p, '저장 · 1개', 1000);
}

try {
  // ── 1~3 저장 → 지금 정리하기 → 오늘 기술 → 밀린 기록 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, afterDojoState());
    await p.goto(`${BASE}/#/`, 1500);
    await logToday(p);
    let t = await sheetText(p);
    expect(t.includes('저장했어요 · 목표대로 해 봤어요'), '1 저장 화면 맨 위 「저장했어요 · 목표대로 해 봤어요」');
    expect(t.includes('오늘 배운 어깨로메치기, 지금 정리할까요?'), '1 「오늘 배운 어깨로메치기, 지금 정리할까요?」');
    expect(t.includes('지금 정리하기 · 약 3분') && t.includes('나중에'), '1 「지금 정리하기 · 약 3분」·「나중에」');
    expect(t.includes('밀린 지난 기록 1개는 이어서 정리해요'), '1 밀린 기록 한 줄');
    await p.screenshot(join(OUT, 'after-dojo-1-saved.png'));

    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
    t = await body(p);
    expect((await p.eval('location.hash')) === '#/organize', '2 정리 화면으로');
    expect(t.includes('정리 1 / 1 · 어깨로메치기'), '2 오늘 기록부터, 대련 돌아보기 없이 「정리 1 / 1 · 어깨로메치기」');
    expect(t.includes('오늘 배운 기술'), '2 「오늘 배운 기술」');
    expect(t.includes('사범님 답') && t.includes(ANSWER) && t.includes('이 말 옮겨 쓰기'), '2 사범님 답 인용·「이 말 옮겨 쓰기」');
    expect((await scrollTop(p)) === 0, '2 맨 위에서 시작');
    await p.screenshot(join(OUT, 'after-dojo-2-organize.png'));
    await typeInto(p, 'textarea', '어깨에 걸쳐 들어 올렸어요', 'first');
    await p.click('이 말 옮겨 쓰기', 500);
    const v = await textarea(p);
    expect(v === `어깨에 걸쳐 들어 올렸어요\n${ANSWER}`, `2 옮겨 쓰면 다음 줄에 (${JSON.stringify(v)})`);
    t = await body(p);
    expect(t.includes('옮겨 썼어요'), '2 옮긴 뒤 「옮겨 썼어요」');
    await p.screenshot(join(OUT, 'after-dojo-3-copied.png'));

    await p.click('정리 끝내기', 1400);
    t = await body(p);
    // 9차 써 보기 2: 오늘 것을 다 끝냈으면 큰 버튼은 「오늘 만든 카드 N장 보기」, 밀린 기록은 작은 글 단추
    expect(t.includes('오늘 만든 카드 1장 보기') && t.includes('밀린 기록 1개 · 나중에 해도 돼요'), '3 정리 끝: 「오늘 만든 카드 1장 보기」·작은 글 「밀린 기록 1개 · 나중에 해도 돼요」');
    await p.screenshot(join(OUT, 'after-dojo-4-handoff.png'));
    await p.click('밀린 기록 1개 · 나중에 해도 돼요', 1400);
    t = await body(p);
    // 밀린 기록(3일 전)은 이름 맞추기부터
    expect(t.includes('먼저 이름부터 맞춰요'), '3 밀린 지난 기록으로(이름 맞추기)');
    await p.click('모르겠어요, 넘어갈게요', 1200);
    t = await body(p);
    expect(t.includes('정리 1 / 2 · 업어치기'), `3 같은 목표에 오늘 답했으니 대련 돌아보기 없이 「정리 1 / 2」`);
    await p.screenshot(join(OUT, 'after-dojo-5-older.png'));
    await p.close?.();
  }

  // ── 4 「나중에」 → 홈 ──
  {
    const p = await browser.newPage(SIZE);
    const s = afterDojoState();
    await seed(p, BASE, s);
    await p.goto(`${BASE}/#/`, 1500);
    await logToday(p);
    await clickInSheet(p, '나중에', 1000);
    const t = await body(p);
    expect(!t.includes('도장 가는 날'), '4 오늘 기록을 남기면 도장 가는 날 카드 없음');
    const dock = await dockLabel(p);
    expect(dock === '정리하기 · 오늘 · 어깨로메치기', `4 Dock 「정리하기 · 오늘 · 어깨로메치기」 (${dock})`);
    expect(t.includes('약 3분 · 오늘 · 어깨로메치기'), '4 할 일 줄 「약 3분 · 오늘 · 어깨로메치기」');
    await p.screenshot(join(OUT, 'after-dojo-6-home-later.png'));
  }

  // ── 5 답 저장 알림: 내일이 수련일이고 업어치기를 최근에 배웠으니 오늘 복습에 앞당겨진다 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, afterDojoState());
    await p.goto(`${BASE}/#/`, 1500);
    // 물을 것 두 번째 줄(업어치기)의 「답 들었어요」
    await p.eval(`(() => { const b = [...document.querySelectorAll('button')].filter((n) => n.textContent.trim() === '답 들었어요'); b[0].click(); return true; })()`);
    await sleep(900);
    await typeInto(p, 'dialog[open] textarea', '안다리후리기로 이어 가요');
    await clickInSheet(p, '답 저장', 600);
    const t = await body(p);
    expect(t.includes('답을 적었어요. 복습에 나와요'), '5 같은 날 나오는 답은 「답을 적었어요. 복습에 나와요」');
    await p.screenshot(join(OUT, 'after-dojo-7-answer-toast.png'));
  }

  // ── 6 설정 시트 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, afterDojoState());
    await p.goto(`${BASE}/#/settings`, 1500);
    let t = await sheetText(p);
    expect(t.includes('닫기'), '6 설정 시트에 「닫기」');
    expect(!t.includes('저장했어요'), '6 처음엔 「저장했어요」 없음');
    await clickInSheet(p, '월', 250);
    t = await sheetText(p);
    expect(t.includes('저장했어요'), '6 요일을 바꾸면 「저장했어요」');
    await p.screenshot(join(OUT, 'after-dojo-8-settings.png'));
    await sleep(2300);
    t = await sheetText(p);
    expect(!t.includes('저장했어요'), '6 잠깐 뒤 사라짐');
    const saved = await p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2')).settings.weekdaysSetOn`);
    expect(saved === TODAY, `7 요일을 정한 날 저장 (${saved})`);
    await clickInSheet(p, '닫기', 800);
    expect((await p.eval(`document.querySelectorAll('dialog[open]').length`)) === 0, '6 「닫기」로 시트가 닫힘');
  }

  // ── 7 요일을 오늘 정했으면 어제(수련일)를 묻지 않는다 ──
  {
    const yesterdayWeekday = (now.getDay() + 6) % 7;
    const before = afterDojoState();
    before.settings.trainingWeekdays = [yesterdayWeekday];
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, before);
    await p.goto(`${BASE}/#/`, 1500);
    expect((await dockLabel(p)) === '어제 다녀왔어요?', '7 정한 날이 없으면(예전 저장값) 「어제 다녀왔어요?」');
    const after = afterDojoState();
    after.settings.trainingWeekdays = [yesterdayWeekday];
    after.settings.weekdaysSetOn = TODAY;
    await seed(p, BASE, after);
    await p.goto(`${BASE}/#/`, 1500);
    const d = await dockLabel(p);
    expect(d !== '어제 다녀왔어요?', `7 오늘 정했으면 묻지 않음 (${d})`);
  }

  // ── 8 기록 칩 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, afterDojoState());
    await p.goto(`${BASE}/#/log`, 1500);
    const first = await chipNames(p);
    expect(first[0] === '업어치기' && first.includes('어깨로메치기') && first.includes('밭다리후리기'),
      `8 물을 것·들은 답 기술이 앞 (${first.join(', ')})`);
    await clickInSheet(p, '목록에 없어요', 400);
    await typeInto(p, 'dialog[open] input[type="text"], dialog[open] input:not([type])', '허리후리기');
    await sleep(300);
    await p.eval(`(() => { const li = [...document.querySelectorAll('dialog[open] li, dialog[open] [role="button"]')].find((n) => n.textContent.trim().startsWith('허리후리기')); li?.click(); return !!li; })()`);
    await sleep(500);
    const after = await chipNames(p);
    expect(after.length === first.length + 1 && first.every((n) => after.includes(n)) && after[0] === '허리후리기',
      `8 찾아서 고른 기술은 맨 앞에 더해지고 다른 칩은 그대로 (${after.join(', ')})`);
    await p.screenshot(join(OUT, 'after-dojo-9-log-chips.png'));
  }

  // ── 9 뺀 질문 줄 ──
  {
    const s = afterDojoState();
    s.questions.push({ id: 'q-skip', techniqueId: 'o-uchi-gari', text: '안다리후리기 다리는 어디에 걸어요?', origin: 'guide', addedAt: daysAgo(5), answeredAt: daysAgo(1) });
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, s);
    await p.goto(`${BASE}/#/`, 1500);
    let t = await body(p);
    expect(t.includes('뺀 질문 1개') && t.includes('답 없이 목록에서 뺀 질문이에요'), '9 물을 것 맨 아래 「뺀 질문 1개」 줄');
    await p.scrollTo('뺀 질문 1개', 300);
    await p.screenshot(join(OUT, 'after-dojo-10-skipped-row.png'));
    await p.click('뺀 질문 1개', 900);
    t = await sheetText(p);
    expect(t.includes('안다리후리기 다리는 어디에 걸어요?') && t.includes('다시 담기'), '9 누르면 뺀 질문이 펼쳐진 시트');
    await p.screenshot(join(OUT, 'after-dojo-11-skipped-sheet.png'));
  }

  // ── 320 넘침 ──
  await overflowAt(afterDojoState(), '#/', 'saved', async (p) => {
    await logToday(p);
  });
  await overflowAt(afterDojoState(), '#/', 'organize', async (p) => {
    await logToday(p);
    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
  });
  // Dock 「정리하기 · …」가 「기술」을 밀어내지 않는다(긴 이름·지난 기록)
  for (const [label, prepare] of [
    ['home-today', async (p) => { await logToday(p); await clickInSheet(p, '나중에', 1000); }],
    ['home-older', undefined],
  ]) {
    await overflowAt(afterDojoState(), '#/', label, async (p) => {
      if (prepare !== undefined) await prepare(p);
      const fit = await p.eval(`(() => { const f = [...document.querySelectorAll('[aria-label="주요 행동"]')].at(-1);
        const bs = [...f.querySelectorAll('button')]; const r = bs[1].getBoundingClientRect();
        return { text: bs[0].textContent.trim(), inside: r.right <= innerWidth, oneLine: bs[0].getBoundingClientRect().height < 60 }; })()`);
      expect(fit.inside && fit.oneLine, `320 Dock 「${fit.text}」 한 줄, 「기술」이 화면 안`);
    });
  }
  await overflowAt(afterDojoState(), '#/settings', 'settings', async (p) => {
    await clickInSheet(p, '월', 250);
  });

  // ── 10 영상 바로 가기 칩(실제 YouTube). 다른 칩을 누를 때 두 칩 바탕이 흰색·남색 말고 다른 색이 되면 깜박임 ──
  {
    const p = await browser.newPage(SIZE);
    const s = afterDojoState();
    s.settings.autoplayVideo = true;
    await seed(p, BASE, s);
    await p.goto(`${BASE}/#/tech/kata-guruma`, 2000);
    const colors = `[...document.querySelectorAll('[role="group"][aria-label="바로 가기"] button')].map((b) => getComputedStyle(b).backgroundColor)`;
    const clickChip = (i) => p.eval(`[...document.querySelectorAll('[role="group"][aria-label="바로 가기"] button')][${i}].click()`);
    await sleep(7000);
    await clickChip(0);
    await sleep(1500);
    const base = await p.eval(colors);
    const allowed = new Set(base);
    await clickChip(1);
    const seen = new Set();
    const started = Date.now();
    while (Date.now() - started < 400) {
      (await p.eval(colors)).forEach((c) => seen.add(c));
      await sleep(10);
    }
    const odd = [...seen].filter((c) => !allowed.has(c));
    expect(allowed.size === 2 && odd.length === 0, `10 바꿔 누를 때 중간색 없음 (${[...seen].join(' / ')})`);
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
