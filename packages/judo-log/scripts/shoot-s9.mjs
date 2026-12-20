#!/usr/bin/env node
/**
 * 9차 써 보기 반영. 375×812로 찍고(docs/design-pass/s9-*.png) 320×568 넘침을 본다. 기대와 다르면 실패로 끝난다.
 *   node scripts/shoot-s9.mjs [주소]
 * S씨 흐름: 수련 요일은 오늘(날짜와 상관없이 오늘 요일)과 사흘 뒤, 밀린 지난 기록(3일 전)이 있고, 오늘 안오금띄기를 배웠다.
 * 안오금띄기에는 「…하라고 하심」으로 적은 사범님 답이 있다.
 *
 * 1 아침 홈: 「도장 가는 날」 카드 제목이 두 줄 이하, 「오늘은 그만 보기」는 카드 아래 작은 글 단추
 * 2 저장 화면: 「잡았는데 금방 끊겼어요」를 고르면 「목표대로 해 봤어요」가 아님, 시트가 내용 높이(가운데 빈 곳 없음)
 * 3 「이 말 옮겨 쓰기」: 「…닿게 하기」로 들어가고 커서가 끝(입력칸에 초점)
 * 4 정리 끝: 큰 버튼 「오늘 만든 카드 1장 보기」, 둘째 「이번 주로」, 작은 글 「밀린 기록 1개 · 나중에 해도 돼요」
 * 5 오늘 만든 카드 보기: 복습 꼴로 한 장, 맨 위에서 시작, 「다 봤어요」 → 「내일 복습에 나와요」 + 「이번 주로」. 카드 일정 그대로
 * 6 홈: Dock 큰 버튼이 정리가 아님, 「밀린 기록 1개」 작은 줄, 「오늘 도장 가는 날이에요」 줄 없음
 * 7 들은 답 시트: 기술 이름이 「안오금띄기 보기」 단추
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
const ANSWER = '턱을 당겨 배꼽을 보고, 등을 둥글게 말아 엉덩이부터 닿게 하라고 하심';
const OWN = '턱을 당겨 배꼽을 보고, 등을 둥글게 말아 엉덩이부터 닿게 하기';

/** S씨 상태: 대련 목표 「소매 먼저 잡기」, 밀린 기록 3일 전, 안오금띄기 들은 답 하나·물을 것 하나 */
function s9State({ answered = true } = {}) {
  const s = fixtureState({ autoplayVideo: false });
  s.sessions = [{ id: 'old', date: daysAgo(3), techniqueIds: ['o-uchi-gari'], unknownNotes: [] }];
  s.settings.trainingWeekdays = [now.getDay(), (now.getDay() + 3) % 7];
  s.settings.weekdaysSetOn = daysAgo(10);
  s.checkins = [];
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
    {
      id: 'q-sumi',
      techniqueId: 'sumi-gaeshi',
      text: '안오금띄기에서 뒤로 누울 때 머리를 안 찧으려면 어떻게 해요?',
      origin: 'mine',
      addedAt: daysAgo(2),
      ...(answered ? { answeredAt: TODAY, answer: ANSWER } : {}),
    },
    {
      id: 'q-seoi',
      techniqueId: 'seoi-nage',
      text: '업어치기가 막혔을 때 바로 이어 갈 기술은 뭐가 좋아요?',
      origin: 'guide',
      addedAt: daysAgo(1),
    },
  ];
  return s;
}

const body = (p) => p.eval('document.body.innerText');
const sheetText = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
async function clickInSheet(p, label, waitMs = 900) {
  const ok = await p.eval(`(() => {
    const ds = [...document.querySelectorAll('dialog[open]')];
    const d = ds[ds.length - 1];
    const want = ${JSON.stringify(label)};
    const all = d ? [...d.querySelectorAll('button, a, [role="button"], input[type="checkbox"]')] : [];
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
const dockLabel = (p) =>
  p.eval(`(() => { const f = [...document.querySelectorAll('[aria-label="주요 행동"]')].at(-1); return f ? f.querySelector('button')?.textContent.trim() ?? null : null; })()`);
const scrollTop = (p) =>
  p.eval(`Math.round(Math.max(0, ...[...document.querySelectorAll('.astryx-layout-content')].filter((el) => el.clientHeight > 0).map((el) => el.scrollTop)))`);
/** 흐름 아래 단추들(위에서부터): 이름·남색 채움인지 */
const flowButtons = (p) =>
  p.eval(`(() => { const f = [...document.querySelectorAll('footer, [aria-label="흐름 행동"]')].at(-1);
    return f ? [...f.querySelectorAll('button')].map((b) => ({ text: b.textContent.trim(), primary: b.dataset.variant === 'primary', h: Math.round(b.getBoundingClientRect().height), fs: Math.min(...[b, ...b.querySelectorAll('*')].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim() !== '')).map((n) => parseFloat(getComputedStyle(n).fontSize))) })) : []; })()`);

async function logToday(p, reachChip) {
  await p.goto(`${BASE}/#/log`, 1200);
  await clickInSheet(p, '안오금띄기', 300);
  await clickInSheet(p, reachChip, 300);
  await clickInSheet(p, '저장 · 1개', 1000);
}
async function overflowAt(label, prepare) {
  const p = await browser.newPage(SMALL);
  await seed(p, BASE, s9State());
  await p.goto(`${BASE}/#/`, 1500);
  if (prepare !== undefined) await prepare(p);
  const o = await p.overflow();
  expect(o.ok, `320 넘침 없음: ${label} ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `s9-320-${label}.png`));
  return p;
}

try {
  // ── 1 아침 홈: 도장 가는 날 카드 ──
  for (const size of [SIZE, SMALL]) {
    const p = await browser.newPage(size);
    await seed(p, BASE, s9State({ answered: false }));
    await p.goto(`${BASE}/#/`, 1500);
    const card = await p.eval(`(() => {
      const label = [...document.querySelectorAll('*')].find((n) => n.children.length === 0 && n.textContent.trim().startsWith('오늘 도장 가는 날'));
      const dismiss = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '오늘은 그만 보기');
      if (!label || !dismiss) return null;
      const lh = parseFloat(getComputedStyle(label).lineHeight) || parseFloat(getComputedStyle(label).fontSize) * 1.5;
      const lr = label.getBoundingClientRect(); const dr = dismiss.getBoundingClientRect();
      return { text: label.textContent.trim(), lines: Math.round(lr.height / lh), below: dr.top >= lr.bottom, h: Math.round(dr.height) };
    })()`);
    expect(card !== null && card.lines <= 2, `1 ${size.width} 도장 가는 날 제목 ${card?.lines}줄 (${card?.text})`);
    expect(card !== null && card.below && card.h >= 44, `1 ${size.width} 「오늘은 그만 보기」는 제목 아래, 누르는 높이 ${card?.h}`);
    if (size === SIZE) await p.screenshot(join(OUT, 's9-1-dojo-day.png'));
    else {
      const o = await p.overflow();
      expect(o.ok, `320 넘침 없음: dojo-day ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.screenshot(join(OUT, 's9-320-dojo-day.png'));
    }
    await p.close?.();
  }

  // ── 2~5 저장 → 정리(옮겨 쓰기) → 정리 끝 → 오늘 만든 카드 보기 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, s9State());
    await p.goto(`${BASE}/#/`, 1500);
    await logToday(p, '잡았는데 금방 끊겼어요');
    let t = await sheetText(p);
    expect(t.includes('저장했어요 · 잡았는데 금방 끊겼어요') && !t.includes('목표대로'), `2 고른 결과대로 「저장했어요 · 잡았는데 금방 끊겼어요」`);
    const gap = await p.eval(`(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1);
      const desc = [...d.querySelectorAll('*')].filter((n) => n.children.length === 0 && n.textContent.includes('밀린 지난 기록')).at(-1);
      const btn = [...d.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('지금 정리하기'));
      return Math.round(btn.getBoundingClientRect().top - desc.getBoundingClientRect().bottom); })()`);
    expect(gap <= 48, `2 글과 단추 사이 ${gap}px(가운데 빈 곳 없음)`);
    await p.screenshot(join(OUT, 's9-2-saved.png'));

    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
    await p.click('이 말 옮겨 쓰기', 600);
    const ta = await p.eval(`(() => { const el = document.querySelector('textarea'); return { v: el.value, focus: document.activeElement === el, end: el.selectionStart === el.value.length && el.selectionEnd === el.value.length }; })()`);
    expect(ta.v === OWN, `3 전언 말투를 떼고 옮김 (${JSON.stringify(ta.v)})`);
    expect(ta.focus && ta.end, `3 입력칸에 초점, 커서는 끝`);
    t = await body(p);
    expect(t.includes('옮겨 썼어요'), '3 옮긴 뒤 「옮겨 썼어요」');
    await p.eval('document.activeElement.blur(); true');
    await p.screenshot(join(OUT, 's9-3-copied.png'));

    await p.click('정리 끝내기', 1400);
    const buttons = await flowButtons(p);
    expect(
      buttons[0]?.text === '오늘 만든 카드 1장 보기' && buttons[0].primary && buttons[1]?.text === '이번 주로' && !buttons[1].primary,
      `4 큰 버튼 「오늘 만든 카드 1장 보기」, 둘째 「이번 주로」 (${buttons.map((b) => b.text).join(' / ')})`,
    );
    const link = buttons[2];
    expect(link?.text === '밀린 기록 1개 · 나중에 해도 돼요' && !link.primary && link.h >= 44 && link.fs < 16, `4 작은 글 단추 「밀린 기록 1개 · 나중에 해도 돼요」 (글 ${link?.fs}px, 높이 ${link?.h})`);
    await p.screenshot(join(OUT, 's9-4-handoff.png'));

    const before = await p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2')).cards.filter((c) => c.organizedAt === ${JSON.stringify(TODAY)}).map((c) => [c.id, c.dueDate, c.step])`);
    await p.eval(`document.querySelector('.astryx-layout-content') && [...document.querySelectorAll('.astryx-layout-content')].forEach((e) => { e.scrollTop = 200; }); true`);
    await p.click('오늘 만든 카드 1장 보기', 1200);
    t = await body(p);
    expect(t.includes('미리 보기 1 / 1') && t.includes(OWN) && t.includes('내 메모'), '5 복습 꼴로 한 장(꼬리표·앞면·뒷면)');
    expect((await scrollTop(p)) === 0, '5 맨 위에서 시작');
    await p.screenshot(join(OUT, 's9-5-preview.png'));
    await p.click('다 봤어요', 1000);
    t = await body(p);
    expect(t.includes('내일 복습에 나와요') && t.includes('이번 주로'), '5 끝: 「내일 복습에 나와요」 + 「이번 주로」');
    await p.screenshot(join(OUT, 's9-6-preview-end.png'));
    const after = await p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2')).cards.filter((c) => c.organizedAt === ${JSON.stringify(TODAY)}).map((c) => [c.id, c.dueDate, c.step])`);
    expect(JSON.stringify(before) === JSON.stringify(after) && before.length === 1, `5 미리 보기는 일정을 바꾸지 않음 (${JSON.stringify(after)})`);

    // ── 6 홈 ──
    await p.click('이번 주로', 1500);
    t = await body(p);
    const dock = await dockLabel(p);
    expect(dock !== null && !dock.startsWith('정리'), `6 Dock 큰 버튼이 정리가 아님 (${dock})`);
    expect(t.includes('밀린 기록 1개') && t.includes('나중에 해도 돼요'), '6 「밀린 기록 1개 · 나중에 해도 돼요」 작은 줄');
    expect(!t.includes('오늘 도장 가는 날이에요') && !t.includes('수련 요일 바꾸기'), '6 「오늘 도장 가는 날이에요 · 수련 요일 바꾸기」 줄 없음');
    expect((await scrollTop(p)) === 0, '6 맨 위에서 시작');
    await p.screenshot(join(OUT, 's9-7-home-after.png'));
    await p.close?.();
  }

  // ── 7 들은 답 시트 ──
  {
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, s9State());
    await p.goto(`${BASE}/#/`, 1500);
    await p.click('들은 답 1개', 900);
    const b = await p.eval(`(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1);
      const n = [...d.querySelectorAll('a, button')].find((x) => x.textContent.trim().startsWith('안오금띄기 보기'));
      return n ? { h: Math.round(n.getBoundingClientRect().height), border: getComputedStyle(n).borderTopWidth, svg: n.querySelectorAll('svg').length } : null; })()`);
    expect(b !== null && b.h >= 44 && b.border !== '0px' && b.svg > 0, `7 「안오금띄기 보기 ›」 테두리 단추 (${JSON.stringify(b)})`);
    await p.screenshot(join(OUT, 's9-8-answered.png'));
    await clickInSheet(p, '안오금띄기 보기', 1200);
    expect((await p.eval('location.hash')) === '#/tech/sumi-gaeshi', '7 누르면 안오금띄기 상세');
    await p.close?.();
  }

  // ── 320 ──
  await overflowAt('saved', async (p) => logToday(p, '잡았는데 금방 끊겼어요'));
  await overflowAt('handoff', async (p) => {
    await logToday(p, '잡았는데 금방 끊겼어요');
    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
    await p.click('이 말 옮겨 쓰기', 400);
    await p.click('정리 끝내기', 1400);
  });
  await overflowAt('preview', async (p) => {
    await logToday(p, '잡았는데 금방 끊겼어요');
    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
    await p.click('이 말 옮겨 쓰기', 400);
    await p.click('정리 끝내기', 1400);
    await p.click('오늘 만든 카드 1장 보기', 1200);
  });
  await overflowAt('home-after', async (p) => {
    await logToday(p, '잡았는데 금방 끊겼어요');
    await clickInSheet(p, '지금 정리하기 · 약 3분', 1400);
    await p.click('이 말 옮겨 쓰기', 400);
    await p.click('정리 끝내기', 1400);
    await p.click('이번 주로', 1500);
  });
  await overflowAt('answered', async (p) => p.click('들은 답 1개', 900));
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
