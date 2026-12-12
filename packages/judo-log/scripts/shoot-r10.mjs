#!/usr/bin/env node
/**
 * 10라운드(기록 고치기 · 기술 없이 기록 · 리듬) 스크린샷과 확인. 375×812, 그리고 320×568 가로 넘침.
 *
 *   node scripts/shoot-r10.mjs [기준 주소] [records|empty|rhythm ...]   # docs/design-pass/r10-*.png
 *
 * 수련 요일은 오늘을 피해서 정한다(순위 1 「도장 다녀왔어요」가 Dock을 차지하지 않게). 기대와 다르면 실패로 끝난다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const PARTS = process.argv.slice(3);
const wants = (part) => PARTS.length === 0 || PARTS.includes(part);
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
const korean = (n) => {
  const d = day(n);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAY[d.getDay()]})`;
};

const PLAN = {
  id: 'plan-grip',
  kind: 'moment',
  moment: 'grip',
  shape: 'full',
  techniqueId: 'o-soto-gari',
  trigger: { text: '기본 잡기를 잡으면', origin: { kind: 'custom' } },
  sentence: '기본 잡기를 잡으면 밭다리후리기를 한 번 걸어 보기',
  isEdited: false,
  createdAt: day(-30).toISOString(),
  origin: 'builder',
  status: 'active',
  windowStart: iso(day(-30)),
  questionIds: [],
};

/** 기록 셋: 정리한 기록(메모·건너뛴 기술), 정리 전 기록, 오늘 기록 */
function recordsState({ withToday = false } = {}) {
  const organized = iso(day(-7));
  const sessions = [
    {
      id: 's1',
      date: iso(day(-8)),
      techniqueIds: ['o-soto-gari', 'kesa-gatame'],
      unknownNotes: [],
      organizedAt: organized,
      skippedTechniqueIds: ['kesa-gatame'],
    },
    { id: 's2', date: iso(day(-3)), techniqueIds: ['seoi-nage', 'o-uchi-gari'], unknownNotes: ['발로 걸었음'] },
  ];
  if (withToday) sessions.push({ id: 's3', date: iso(day(0)), techniqueIds: ['uki-goshi'], unknownNotes: [], organizedAt: iso(day(0)) });
  const card = (id, techniqueId, type, extra = {}) => ({ id, techniqueId, type, front: `${techniqueId} ${type}`, step: 1, dueDate: iso(day(3)), organizedAt: organized, ...extra });
  return {
    schemaVersion: 2,
    sessions,
    cards: [
      card('c-memo', 'o-soto-gari', '내 메모', { back: '오금으로 오금을', memoDate: organized, sessionId: 's1' }),
      card('c-step', 'o-soto-gari', '순서'),
      card('c-name', 'kesa-gatame', '명칭', { back: '곁누르기', step: 0, dueDate: iso(day(-6)) }),
    ],
    notes: { 'o-soto-gari': [{ memo: '오금으로 오금을', date: organized, sessionId: 's1' }] },
    reps: { 'o-soto-gari': 1, 'kesa-gatame': 1, 'seoi-nage': 1, 'o-uchi-gari': 1, ...(withToday ? { 'uki-goshi': 1 } : {}) },
    reviewLog: [],
    // 오늘·어제가 아닌 요일 하나(순위 1·2가 Dock을 차지하지 않게)
    settings: { trainingWeekdays: [day(2).getDay()], autoplayVideo: false },
    reviewProgress: null,
    checkins: [{ date: iso(day(-5)), answer: 'missed' }],
    questions: [],
    plans: [PLAN],
    planChecks: [
      { id: 'pc1', planId: PLAN.id, sessionId: 's1', date: iso(day(-8)), reach: 'tried', blankMoments: [], editedIn: 'quick-log', updatedAt: day(-8).toISOString() },
    ],
    planOffWeeks: [],
    organizeDraft: null,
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
    if (withShots) await p.screenshot(join(OUT, `r10-${name}.png`));
    const o = await p.overflow();
    expect(o.ok && o.offenders.length === 0, `${width}px ${name} 가로 넘침 없음 ${o.offenders.join(' ')}`);
  };
  const body = () => p.eval('document.body.innerText');
  const has = async (text, what = text) => expect((await body()).includes(text), `${width}px ${what}`);
  const hasNot = async (text, what) => expect(!(await body()).includes(text), `${width}px ${what}`);
  const saved = () => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
  const disabled = (label) =>
    p.eval(`(() => { const b = [...document.querySelectorAll('button')].find((n) => n.textContent.trim() === ${JSON.stringify(label)} && n.getBoundingClientRect().height > 0); return b ? (b.disabled || b.getAttribute('aria-disabled') === 'true') : null; })()`);
  /** 「저장」이 화면 안(아래 버튼 자리)에 보이는가 */
  const saveVisible = () =>
    p.eval(`(() => { const b = [...document.querySelectorAll('button')].find((n) => n.textContent.trim() === '저장' && n.getBoundingClientRect().height > 0); if (!b) return false; const r = b.getBoundingClientRect(); return r.bottom <= innerHeight + 0.5 && r.top >= 0; })()`);

  if (wants('records')) {
    // ── 지난 기록 줄 → 고치기 시트 ──
    await seed(p, BASE, recordsState());
    await p.goto(`${BASE}/`, 1500);
    await p.scrollTo('지난 기록');
    await shot('records-rows');
    await p.click('이전 기록');
    await p.click(korean(-8));
    await has(`${korean(-8)} 기록`, '고치기 제목');
    expect((await disabled('저장')) === true, `${width}px 처음엔 저장 비활성`);
    expect(await saveVisible(), `${width}px 저장이 보인다`);
    await shot('edit-top');
    await p.click('업어치기');
    expect((await disabled('저장')) === false, `${width}px 바꾸면 저장 활성`);
    await p.click('업어치기');
    expect((await disabled('저장')) === true, `${width}px 원래대로 하면 다시 비활성`);
    await p.scrollTo('이 기록 지우기');
    await has('건너뛴 기술 적기');
    await shot('edit-bottom');

    // 지우기 → 확인 → 토스트 → 되돌리기
    const before = await saved();
    await p.click('이 기록 지우기');
    await has('이 기록을 지울까요?');
    await has('여기서 쓴 메모 1개와 카드 3장도 함께 사라져요.', '잃는 것 숫자(내 메모·순서·명칭)');
    await shot('delete-confirm');
    await p.click('지우기', 900);
    await has('기록을 지웠어요');
    const deleted = await saved();
    expect(!deleted.sessions.some((s) => s.id === 's1'), `${width}px 기록이 지워졌다`);
    expect(deleted.cards.some((c) => c.id === 'c-name') === false && deleted.cards.some((c) => c.id === 'c-step') === false, `${width}px 그 기록만 가진 기술 카드도`);
    await shot('undo-toast');
    await p.click('되돌리기', 900);
    const restored = await saved();
    const keys = ['sessions', 'cards', 'notes', 'reps', 'planChecks', 'reviewProgress', 'organizeDraft'];
    expect(keys.every((k) => JSON.stringify(restored[k]) === JSON.stringify(before[k])), `${width}px 되돌리면 지우기 전과 같다`);
    // 지운 기록 주소로 뒤로 가기 → #/
    await p.hash('#/log/s-none', 900);
    expect((await p.eval('location.hash')) === '#/', `${width}px 없는 기록 주소는 #/로`);

    // 메모가 있는 기술 빼기 → 확인
    await p.goto(`${BASE}/#/log/s1`, 1500);
    await p.click('밭다리후리기');
    await p.click('저장');
    await has('뺀 기술의 메모도 지울까요?');
    await has('여기서 쓴 메모 1개와 카드 2장도 함께 사라져요.', '빼기 확인 숫자');
    await shot('remove-confirm');
    await p.click('그대로 둘게요');

    // 건너뛴 기술 적기 → 정리 1 / 1
    await p.goto(`${BASE}/#/log/s1`, 1500);
    await p.click('건너뛴 기술 적기', 1200);
    await has('정리 1 / 1', '건너뛴 기술만 묻는다');
    await has('곁누르기');
    await shot('write-skipped');
    await p.goto(`${BASE}/`, 1200);

    // 정리 전 기록(이름 없이 담은 것, 계획 칩)
    await p.goto(`${BASE}/#/log/s2`, 1500);
    await has('이름 없이 담은 것');
    await shot('edit-pending');

    // 오늘 기록이 있으면 「오늘 기록 고치기」
    await seed(p, BASE, recordsState({ withToday: true }));
    await p.goto(`${BASE}/`, 1500);
    await has('오늘 기록 고치기');
    await hasNot('오늘 도장 다녀왔어요', '「다녀왔어요」는 안 보인다');
    await shot('today-edit');

    // 새 기록: 날짜 바꾸기 → 주소, 같은 날 안내
    await p.goto(`${BASE}/#/log?date=${iso(day(-3))}`, 1500);
    await has('이날 남긴 기록이 이미 있어요. 저장하면 하나 더 생겨요.');
    await shot('log-same-day');
  }
  if (wants('empty')) {
    // ── 기술 없이 다녀온 것만 ── 오늘은 기록이 없고 정리할 것도 없는 상태
    const base = recordsState();
    const st = { ...base, sessions: base.sessions.map((s) => ({ ...s, organizedAt: s.organizedAt ?? s.date })) };
    await seed(p, BASE, st);
    await p.goto(`${BASE}/#/log`, 1500);
    await has('기억나는 기술만 눌러요. 없어도 남길 수 있어요.');
    await has('다녀온 것만 남기기', '아무것도 안 고르면 버튼 문구');
    const chipsBefore = await p.eval(`[...document.querySelectorAll('[aria-pressed]')].map((n) => n.textContent.trim()).join(',')`);
    await shot('empty-sheet');
    const fits = await p.eval(`(() => { const b = [...document.querySelectorAll('button')].find((n) => n.textContent.trim() === '다녀온 것만 남기기'); return b ? b.scrollWidth <= b.clientWidth + 1 : false; })()`);
    expect(fits, `${width}px 버튼 글자가 잘리지 않는다`);
    await p.click('업어치기');
    await has('저장 · 1개', '고르면 저장 · N개');
    await shot('empty-picked');
    await p.click('업어치기');
    await has('다녀온 것만 남기기', '다시 빼면 돌아온다');
    await p.click('다녀온 것만 남기기', 900);
    await has('다녀온 날로 남겼어요');
    const after = await saved();
    const added = after.sessions.at(-1);
    expect(added.techniqueIds.length === 0 && added.organizedAt === iso(day(0)), `${width}px 빈 기록은 정리한 것으로`);
    await hasNot('정리하기', 'Dock에 정리하기가 없다');
    await p.scrollTo('지난 기록');
    await has('출석만 남겼어요');
    await shot('empty-saved');
    await p.goto(`${BASE}/#/log`, 1500);
    const chipsAfter = await p.eval(`[...document.querySelectorAll('[aria-pressed]')].map((n) => n.textContent.trim()).join(',')`);
    expect(chipsAfter === chipsBefore, `${width}px 최근 기술 칩이 그대로`);
  }
  if (wants('rhythm')) {
    const weekly = (weeks) =>
      weeks.map((n) => ({ id: `w${n}`, date: iso(day(-7 * n)), techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: iso(day(-7 * n)) }));
    const dueCards = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, type: '명칭', front: `카드 ${i}`, step: 1, dueDate: iso(day(-2)) }));
    const rhythmState = (sessions, extra = {}) => ({ ...recordsState(), sessions, planChecks: [], cards: dueCards, restWeeks: [], ...extra });
    const restWeeks = async () => (await saved()).restWeeks;
    const monday = (n = 0) => {
      const d = day(-7 * n);
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      return iso(d);
    };

    // 4-a 리듬 자리 · 4-b 시트(9주째 매주 다녀옴, 이번 주는 아직)
    await seed(p, BASE, rhythmState(weekly([1, 2, 3, 4, 5, 6, 7, 8, 9])));
    await p.goto(`${BASE}/`, 1500);
    await p.scrollTo('지난 기록');
    await has('최근 8주 중 8주 갔어요', '8주 리듬');
    await shot('rhythm-row');
    await p.click('최근 8주 중 8주 갔어요', 900);
    await has('이번 주는 쉬어요', '8주를 다 가면 「이번 주는 쉬어요」만');
    await hasNot('지난주는 쉬었어요', '간 주는 정할 수 없다');
    await shot('rhythm-sheet');

    // 4-c 지난주만 빔 → 올라온 줄 → 지난주를 쉬는 주로(완료 2)
    await seed(p, BASE, rhythmState(weekly([2, 3, 4, 5, 6, 7, 8, 9, 10])));
    await p.goto(`${BASE}/`, 1500);
    await has('지난주를 쉬는 주로 둘 수 있어요', '지난주만 비면 줄이 올라온다');
    await has('최근 8주 중 7주 갔어요');
    await shot('rhythm-raised');
    await p.click('최근 8주 중 7주 갔어요', 900);
    await shot('rest-choose');
    await p.click('지난주는 쉬었어요', 600);
    expect(JSON.stringify(await restWeeks()) === JSON.stringify([monday(1)]), `${width}px 지난주가 쉬는 주로 저장`);
    await p.goto(`${BASE}/`, 1500);
    await hasNot('지난주를 쉬는 주로 둘 수 있어요', '쉬는 주로 두면 올라온 줄이 사라진다');
    await has('최근 8주 중 8주 갔어요', '쉬는 주는 빼고 센다');

    // 4-e 이번 주가 쉬는 주(톱니 → 쉬는 주)
    await p.click('설정', 900);
    await has('부상이나 출장이 있는 주를 정해요');
    await shot('settings-rest');
    await p.click('쉬는 주', 900);
    await p.click('이번 주는 쉬어요', 600);
    await p.goto(`${BASE}/`, 1500);
    await has('이번 주는 쉬는 주예요');
    await has('다녀오면 저절로 간 주가 돼요');
    await shot('rest-week');
    // 쉬는 주에 기록 → restWeeks에서 빠진다(완료 3)
    await p.goto(`${BASE}/#/log`, 1500);
    await p.click('다녀온 것만 남기기', 900);
    expect(!(await restWeeks()).includes(monday(0)), `${width}px 쉬는 주에 기록하면 restWeeks에서 빠진다`);
    await hasNot('이번 주는 쉬는 주예요', '쉬는 주 화면이 풀린다');

    // 4-f 복귀(마지막 기록이 3주 전)
    await seed(p, BASE, rhythmState(weekly([3, 4, 5, 6])));
    await p.goto(`${BASE}/`, 1500);
    await has('다시 왔네요');
    await has('낙법과 기본 연결만');
    await has('쉬기 전 계획 · ');
    await has('가볍게 5장', 'Dock 가볍게 5장');
    await shot('return');
    await p.scrollTo('지난 기록');
    await has('쉬는 주 정하기', '리듬 자리는 쉬는 주 정하기');
    await p.click('쉬는 주 정하기', 900);
    await has('쉰 주는 빼고 셀게요. 숫자는 다녀온 뒤에 보여요.');
    await shot('return-sheet');
    await p.goto(`${BASE}/#/log`, 1500);
    await hasNot('어디까지 갔어요?', '복귀 첫 기록 시트에는 계획 질문이 없다');
    await shot('return-log');
    await p.click('업어치기');
    await p.click('저장 · 1개', 900);
    await has('저장했어요 · 복귀 첫 수련이에요');
    const back = (await saved()).sessions.at(-1);
    expect(back.isReturn === true, `${width}px 복귀 첫 기록 표시`);
    await hasNot('다시 왔네요', '계획 카드가 쉬기 전 계획으로 돌아온다');
    await shot('return-after');
    // 그 기록을 정리하면 계획 돌아보기(RP) 없이 다음으로(완료 5)
    await p.goto(`${BASE}/#/organize`, 1500);
    await p.eval(`(() => { const t = document.querySelector('textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, '깃 잡고 돌기'); t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(300);
    await p.click('정리 끝내기', 1200);
    await hasNot('· 계획', '복귀 첫 기록은 계획 돌아보기를 건너뛴다');
    await shot('return-organized');

    // 이번 주를 쉬는 주로 둔 채 다녀와도 복귀 첫 수련(완료 4)
    await seed(p, BASE, rhythmState(weekly([3, 4]), { restWeeks: [monday(0)] }));
    await p.goto(`${BASE}/`, 1500);
    await has('이번 주는 쉬는 주예요', '이번 주를 쉬는 주로 두면 쉬는 주 화면');
    await hasNot('다시 왔네요', '복귀 카드 대신');
    await p.goto(`${BASE}/#/log`, 1500);
    await p.click('다녀온 것만 남기기', 900);
    await has('저장했어요 · 복귀 첫 수련이에요', '쉬는 주로 둔 채 다녀와도 복귀 첫 수련');
  }
  await p.close();
  await sleep(100);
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
