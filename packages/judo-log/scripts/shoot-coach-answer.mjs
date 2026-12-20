#!/usr/bin/env node
/**
 * 스펙 14 「사범님 답 적기」 화면 확인. 390×844와 320×568, 밝음·어두움으로 찍는다(docs/design-pass/answer-*.png).
 *   node scripts/shoot-coach-answer.mjs [주소]
 * 완료 확인 1~7·9 중 화면으로 볼 수 있는 것을 본다(8 「같은 가이드 질문 다시 담기」는 `coach-answer.test.ts`). 기대와 다르면 실패로 끝난다.
 * 7차 써 보기 고침(answer-fix-*.png): 1 되돌리기 알림 8초 실측 · 2 답을 지우면 질문은 물을 것으로 · 4 상세 「들은 답」 카드가 위, 링크로 오면 그 카드로
 * · 5 「질문 예시 N」 · 7 「들은 답 N개」 테두리 단추 · 9 뺀 질문 다시 담기 · 10 저장 뒤 다른 시트가 저절로 안 열림(지운 뒤 다시 저장, 두 번 누름)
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
const body = (p) => p.eval('document.body.innerText');
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const sheetText = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
const openSheets = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.getAttribute('aria-label') ?? '').join(' | ')`);
const focusedIsTextarea = (p) => p.eval(`document.activeElement?.tagName === 'TEXTAREA'`);
async function type(p, text) {
  await p.eval(`(() => {
    const all = document.querySelectorAll('dialog[open] textarea');
    const el = all[all.length - 1];
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
}
/** 맨 위 시트 안의 단추를 누른다(아래 시트·홈에 같은 글자가 있어도) */
async function clickInSheet(p, label, waitMs = 900) {
  const ok = await p.eval(`(() => {
    const ds = [...document.querySelectorAll('dialog[open]')];
    const d = ds[ds.length - 1];
    const b = d && [...d.querySelectorAll('button')].find((n) => n.textContent.trim() === ${JSON.stringify(label)});
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  })()`);
  if (!ok) throw new Error(`시트에서 못 찾았어요: ${label}`);
  await sleep(waitMs);
}
/** 단추 44px 이상(토스트 닫기는 라이브러리라 뺀다) */
const small = (p) =>
  p.eval(`[...document.querySelectorAll('button')].filter((n) => n.getAttribute('aria-label') !== '알림 닫기')
    .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.height < 43.5 && n.closest('[aria-hidden="true"], [inert]') === null; })
    .map((n) => (n.textContent.trim() || n.getAttribute('aria-label')) + ' ' + Math.round(n.getBoundingClientRect().height))`);
const isDisabled = (p, label) =>
  p.eval(`(() => { const b = [...document.querySelectorAll('dialog[open] button')].find((n) => n.textContent.trim() === ${JSON.stringify(label)}); return b === undefined ? null : b.disabled || b.getAttribute('aria-disabled') === 'true'; })()`);
/** 시트 단추가 화면 안에 보이거나 시트 안 스크롤로 닿는지(키보드는 헤드리스에서 못 띄워 보이는 높이로 본다) */
const reachable = (p, label) =>
  p.eval(`(() => { const b = [...document.querySelectorAll('dialog[open] button')].find((n) => n.textContent.trim() === ${JSON.stringify(label)});
    if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
/** 알림이 뜬 뒤 사라질 때까지(밀리초). 이 글이 든 알림만 본다. 250ms 간격으로 잰다 */
async function toastLifetime(p, text, maxMs = 12000) {
  const started = Date.now();
  while (Date.now() - started < maxMs) {
    const shown = await p.eval(`document.body.innerText.includes(${JSON.stringify(text)})`);
    if (!shown) return Date.now() - started;
    await sleep(250);
  }
  return null;
}
/** 홈 목록(시트 밖) 글 */
const homeText = (p) =>
  p.eval(`(() => { const main = [...document.querySelectorAll('.astryx-layout-content')].filter((el) => el.clientHeight > 0 && el.closest('dialog, [role="dialog"]') === null).at(-1); return main ? main.innerText : ''; })()`);
/** 본문 스크롤 상자의 scrollTop과 그 안에서 이 글 머리의 위치 */
const placeOf = (p, text) =>
  p.eval(`(() => { const main = [...document.querySelectorAll('.astryx-layout-content')].filter((el) => el.clientHeight > 0 && el.closest('dialog, [role="dialog"]') === null).at(-1);
    const n = [...document.querySelectorAll('p, span, h2, h3')].find((x) => x.children.length === 0 && x.textContent.trim() === ${JSON.stringify(text)} && x.closest('[role="dialog"]') === null);
    return { scrollTop: main ? Math.round(main.scrollTop) : null, top: n ? Math.round(n.getBoundingClientRect().top) : null, vh: innerHeight }; })()`);
/** 두 단추의 테두리·바탕이 같은 꼴인지 */
const sameButtonLook = (p, a, b) =>
  p.eval(`(() => { const find = (t) => [...document.querySelectorAll('button')].find((n) => n.textContent.trim() === t && n.closest('[role="dialog"]') === null);
    const look = (n) => { const c = getComputedStyle(n); return [c.borderTopWidth, c.borderTopStyle, c.borderTopColor, c.backgroundColor, c.boxShadow].join(' '); };
    const x = find(${JSON.stringify(a)}); const y = find(${JSON.stringify(b)}); return x && y ? { same: look(x) === look(y), a: look(x), b: look(y) } : null; })()`);
/** IndexedDB 미러(question-mirror: judo-log-sw/kv/openQuestionCount)의 열린 물을 것 수. 없으면 null */
const mirrorCount = (p) =>
  p.eval(`new Promise((resolve) => { const r = indexedDB.open('judo-log-sw', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); };
    r.onerror = () => resolve(null);
    r.onsuccess = () => { const db = r.result; const g = db.transaction('kv').objectStore('kv').get('openQuestionCount');
      g.onsuccess = () => { db.close(); resolve(g.result?.count ?? null); }; g.onerror = () => { db.close(); resolve(null); }; }; })`);
const setScheme = (p, scheme) => p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const TODAY = iso(new Date());
const TOMORROW = iso(new Date(Date.now() + 86400000));

/** 물을 것이 늘 펼쳐지게 매일 수련일로 */
function homeState() {
  const s = fixtureState();
  s.settings.trainingWeekdays = [0, 1, 2, 3, 4, 5, 6];
  return s;
}
/** 답 적힌 질문과 오늘 복습할 「사범님 답」 카드가 있는 상태 */
function answeredState() {
  const s = homeState();
  s.questions = [
    ...s.questions,
    {
      id: 'q-answered',
      techniqueId: 'seoi-nage',
      text: '업어치기 들어갈 때 무릎은 얼마나 굽혀요?',
      origin: 'guide',
      addedAt: '2026-12-01',
      answeredAt: '2026-12-03',
      answer: '띠 높이가 상대 띠보다 낮아질 만큼.\n허리를 숙이지 말고 무릎으로 내려가요',
      answerCardId: 'card-answer',
    },
    { id: 'q-mine-answered', text: '쉬는 시간에 물 마셔도 돼요?', origin: 'mine', addedAt: '2026-12-01', answeredAt: '2026-12-02', answer: '조금씩은 괜찮아요' },
  ];
  s.cards = [
    {
      id: 'card-answer',
      techniqueId: 'seoi-nage',
      type: '사범님 답',
      front: '업어치기 들어갈 때 무릎은 얼마나 굽혀요?',
      back: '띠 높이가 상대 띠보다 낮아질 만큼.\n허리를 숙이지 말고 무릎으로 내려가요',
      step: 0,
      dueDate: TODAY,
      questionId: 'q-answered',
    },
  ];
  return s;
}
async function open(size, state, hash = '#/', scheme = 'light') {
  const p = await browser.newPage(size);
  await setScheme(p, scheme);
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}
const SIZES = [
  ['390', { width: 390, height: 844 }],
  ['320', { width: 320, height: 568 }],
];
const ANSWER = '세 단계까지만요.\n그다음은 사범님과 같이 해요';

try {
  for (const [w, size] of SIZES) {
    // ── 1·3·5·6·7. 홈: 답 적기 → 들은 답 → 고치기 → 지우기 → 되돌리기 ──
    {
      const p = await open(size, homeState());
      await p.scrollTo('사범님께 물을 것', 300);
      let t = await body(p);
      expect(!t.includes('들은 답'), `${w} 답 적기 전에는 「들은 답」 단추 없음`);
      await p.click('답 들었어요', 900);
      expect((await openSheets(p)).includes('사범님 답 적기'), `${w} 1 「답 들었어요」 → 답 적기 시트`);
      let s = await sheetText(p);
      expect(s.includes('업어치기') && s.includes('업어치기가 막혔을 때 바로 이어 갈 기술은 뭐가 좋아요?'), `${w} 1 시트 위 작은 글(기술)과 질문`);
      expect(s.includes('답 없이 목록에서 빼기') && s.includes('그대로 둘게요'), `${w} 1 둘째·셋째 단추`);
      expect(await focusedIsTextarea(p), `${w} 1 열자마자 입력칸에 커서`);
      expect((await isDisabled(p, '답 저장')) === true, `${w} 빈 칸이면 「답 저장」 흐림`);
      expect((await isDisabled(p, '답 없이 목록에서 빼기')) === false, `${w} 빈 칸이어도 「답 없이 빼기」는 됨`);
      await p.screenshot(join(OUT, `answer-${w}-1-sheet-empty.png`));
      await type(p, ANSWER);
      expect((await isDisabled(p, '답 저장')) === false, `${w} 적으면 「답 저장」 살아남`);
      expect((await reachable(p, '답 저장')) === true, `${w} 9 「답 저장」이 화면 안에 닿는다`);
      expect((await small(p)).length === 0, `${w} 9 시트 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      let o = await p.overflow();
      expect(o.ok, `${w} 9 시트 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.screenshot(join(OUT, `answer-${w}-2-sheet-typed.png`));
      await clickInSheet(p, '답 저장');
      t = await body(p);
      expect(t.includes('답을 적었어요. 내일 복습에 나와요'), `${w} 1 토스트 「답을 적었어요. 내일 복습에 나와요」`);
      expect(t.includes('들은 답 1개'), `${w} 1 「들은 답 1개」 생김`);
      expect((await openSheets(p)) === '', `${w} 10 답 저장 뒤 다른 시트가 열리지 않음`);
      const look = await sameButtonLook(p, '들은 답 1개', '질문 적기');
      expect(look?.same === true, `${w} 7 「들은 답 N개」는 「질문 적기」와 같은 테두리 단추 ${JSON.stringify(look)}`);
      expect(!t.includes('업어치기가 막혔을 때 바로 이어 갈 기술은'), `${w} 1 질문이 목록에서 빠짐`);
      let st = await stored(p);
      const q = st.questions.find((x) => x.id === 'q-fixture-2');
      const card = st.cards.find((c) => c.type === '사범님 답');
      expect(q.answer === ANSWER && q.answeredAt === TODAY && q.answerCardId === card?.id, `${w} 1 질문에 답·날짜·카드 id 저장`);
      expect(
        card !== undefined && card.front === q.text && card.back === ANSWER && card.dueDate === TOMORROW && card.step === 0 && card.questionId === q.id,
        `${w} 2 「사범님 답」 카드 한 장, 앞 질문·뒤 답, 첫 복습 내일(${card?.dueDate})`,
      );
      await p.scrollTo('사범님께 물을 것', 300);
      expect((await small(p)).length === 0, `${w} 홈 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      o = await p.overflow();
      expect(o.ok, `${w} 홈 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.screenshot(join(OUT, `answer-${w}-3-home-answered.png`));
      await sleep(3500);

      // 3. 답 없이 빼기: 지금과 같고 되돌리기, 카드 안 생김
      await p.click('답 들었어요', 900);
      await clickInSheet(p, '답 없이 목록에서 빼기');
      t = await body(p);
      expect(t.includes('목록에서 뺐어요') && !t.includes('낙법 몇 단계까지'), `${w} 3 답 없이 빼기 → 줄 빠짐 + 토스트`);
      expect((await stored(p)).cards.filter((c) => c.type === '사범님 답').length === 1, `${w} 3 카드 안 생김`);
      expect(t.includes('들은 답 1개'), `${w} 3 답 없이 뺀 것은 들은 답에 안 셈`);
      await p.click('되돌리기', 1500);
      expect((await body(p)).includes('낙법 몇 단계까지'), `${w} 3 되돌리면 돌아온다`);
      expect(!(await body(p)).includes('목록에서 뺐어요'), `${w} 3 되돌리기를 누르면 알림이 닫힌다`);

      // 9. 뺀 질문: 들은 답 시트 아래 접힌 묶음 → 다시 담기
      await p.click('답 들었어요', 900);
      await clickInSheet(p, '답 없이 목록에서 빼기');
      await sleep(8500);
      await p.click('들은 답 1개', 900);
      s = await sheetText(p);
      expect(s.includes('뺀 질문 1개') && !s.includes('낙법 몇 단계까지'), `${w} 9 들은 답 시트 아래 「뺀 질문 1개」(접힘)`);
      await clickInSheet(p, '뺀 질문 1개', 600);
      s = await sheetText(p);
      expect(s.includes('낙법 몇 단계까지') && s.includes('다시 담기'), `${w} 9 펼치면 뺀 질문과 「다시 담기」`);
      expect((await small(p)).length === 0, `${w} 9 시트 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      await p.screenshot(join(OUT, `answer-fix-${w}-9-skipped.png`));
      const beforeReopen = await mirrorCount(p);
      await clickInSheet(p, '다시 담기');
      const afterReopen = await mirrorCount(p);
      expect(beforeReopen !== null && afterReopen === beforeReopen + 1, `${w} 9 미러 다시 담으면 하나 늘어남 (${beforeReopen} → ${afterReopen})`);
      expect((await homeText(p)).includes('낙법 몇 단계까지') && !(await sheetText(p)).includes('뺀 질문'), `${w} 9 다시 담으면 물을 것 목록으로, 묶음은 사라짐`);
      await clickInSheet(p, '닫기');

      // 7. 다시 불러와도 그대로
      await p.goto(`${BASE}/#/`, 1500);
      st = await stored(p);
      expect((await body(p)).includes('들은 답 1개') && st.questions.find((x) => x.id === 'q-fixture-2')?.answer === ANSWER, `${w} 7 다시 불러온 뒤에도 답·「들은 답 1개」`);

      // 들은 답 시트 → 고치기(겹쳐 뜸) → 저장
      await p.click('들은 답 1개', 900);
      s = await sheetText(p);
      expect(s.includes('들은 답') && s.includes('그다음은 사범님과 같이 해요') && s.includes('업어치기가 막혔을 때') && s.includes('닫기'), `${w} 들은 답 시트: 질문·답·닫기`);
      expect((await small(p)).length === 0, `${w} 들은 답 시트 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      await p.screenshot(join(OUT, `answer-${w}-4-answered-sheet.png`));
      const before = (await stored(p)).cards.find((c) => c.type === '사범님 답');
      await clickInSheet(p, '고치기');
      expect((await openSheets(p)).includes('들은 답') && (await openSheets(p)).includes('사범님 답 고치기'), `${w} 5 고치기 시트가 들은 답 시트 위에 (${await openSheets(p)})`);
      s = await sheetText(p);
      expect(s.includes('에 들은 답') && s.includes('답 지우기'), `${w} 5 고치기 시트: 날짜 줄·답 지우기`);
      expect(!(await focusedIsTextarea(p)), `${w} 5 고치기는 자동 커서 없음`);
      expect((await isDisabled(p, '저장')) === true, `${w} 5 고친 것 없으면 저장 흐림`);
      await p.screenshot(join(OUT, `answer-${w}-5-edit-sheet.png`));
      await type(p, '두 단계까지만요');
      await clickInSheet(p, '저장');
      t = await body(p);
      expect(t.includes('고쳤어요. 복습 카드도 바뀌었어요'), `${w} 5 토스트 「고쳤어요. 복습 카드도 바뀌었어요」`);
      const after = (await stored(p)).cards.find((c) => c.type === '사범님 답');
      expect(after.back === '두 단계까지만요' && after.step === before.step && after.dueDate === before.dueDate && after.id === before.id, `${w} 5 카드 뒷면 바뀜, step·dueDate 그대로`);
      expect((await openSheets(p)).includes('들은 답') && (await sheetText(p)).includes('두 단계까지만요'), `${w} 5 닫으면 들은 답 시트로, 줄 바뀜`);
      await sleep(3500);

      // 6. 지우기 → 되돌리기
      await clickInSheet(p, '고치기');
      await clickInSheet(p, '답 지우기');
      const deletedAt = Date.now();
      t = await body(p);
      st = await stored(p);
      expect(t.includes('답을 지웠어요') && !st.cards.some((c) => c.type === '사범님 답'), `${w} 6 답 지우기 → 카드 없어짐 + 토스트`);
      const reopened = st.questions.find((x) => x.id === 'q-fixture-2');
      expect(reopened?.answeredAt === undefined && reopened?.answer === undefined && (await homeText(p)).includes('업어치기가 막혔을 때 바로 이어 갈 기술은'), `${w} 2 질문은 「사범님께 물을 것」으로 돌아간다(7차 써 보기 2)`);
      expect(!t.includes('들은 답 1개') && (await openSheets(p)) === '', `${w} 6 들은 답 0개면 단추·시트 없음`);
      await p.screenshot(join(OUT, `answer-${w}-6-deleted.png`));
      // 1. 되돌리기 알림은 8초(PR #54). 6.5초에 아직 있고 9.5초 안에 사라진다
      await sleep(Math.max(0, 6500 - (Date.now() - deletedAt)));
      expect((await body(p)).includes('답을 지웠어요'), `${w} 1 6.5초에도 「답을 지웠어요」 알림이 남아 있다`);
      // 알림이 나가는 움직임까지 1초쯤
      await p.click('되돌리기', 1500);
      const back = (await stored(p)).cards.find((c) => c.type === '사범님 답');
      expect(back !== undefined && back.id === after.id && back.dueDate === after.dueDate && back.step === after.step, `${w} 6 되돌리면 같은 카드 id·간격`);
      expect((await body(p)).includes('들은 답 1개') && !(await homeText(p)).includes('업어치기가 막혔을 때 바로 이어 갈 기술은'), `${w} 6 되돌리면 「들은 답 1개」, 질문은 다시 목록 밖`);
      expect(!(await body(p)).includes('답을 지웠어요'), `${w} 6 되돌리기를 누르면 알림이 닫힌다`);
      await p.close();
    }

    // ── 7차 써 보기 1·10. 되돌리기 알림 시간 실측, 마지막 답을 지운 뒤 다시 저장해도 들은 답 시트가 안 열림, 두 번 누름 ──
    {
      const state = homeState();
      // 답 적기·빼기를 여러 번 하므로 질문 하나 더(가장 오래된 것이라 목록 맨 아래)
      state.questions.unshift({ id: 'q-extra', text: '쉬는 시간에 물 마셔도 돼요?', origin: 'mine', addedAt: '2026-11-01' });
      const p = await open(size, state);
      expect((await mirrorCount(p)) === 3, `${w} 미러 처음 열린 물을 것 3 (${await mirrorCount(p)})`);
      await p.scrollTo('사범님께 물을 것', 300);
      await p.click('답 들었어요', 900);
      await type(p, '첫 답');
      await clickInSheet(p, '답 저장');
      expect((await mirrorCount(p)) === 2, `${w} 미러 답 적으면 2 (${await mirrorCount(p)})`);
      await sleep(3500);
      await p.click('들은 답 1개', 900);
      await clickInSheet(p, '고치기');
      await clickInSheet(p, '답 지우기', 0);
      await sleep(300);
      expect((await mirrorCount(p)) === 3, `${w} 2 미러 답 지우면 질문이 돌아와 3 (${await mirrorCount(p)})`);
      const life = await toastLifetime(p, '답을 지웠어요');
      // 지우기 단추 누른 뒤부터라 시트 닫힘·알림 나가는 움직임까지 조금 더 걸린다
      expect(life !== null && life >= 7500 && life <= 9500, `${w} 1 「답을 지웠어요」 알림이 약 8초 떠 있다(${life}ms)`);
      await p.click('답 들었어요', 900);
      await clickInSheet(p, '답 없이 목록에서 빼기', 0);
      await sleep(300);
      expect((await mirrorCount(p)) === 2, `${w} 9 미러 답 없이 빼면 2 (${await mirrorCount(p)})`);
      const skipLife = await toastLifetime(p, '목록에서 뺐어요');
      expect(skipLife !== null && skipLife >= 7500 && skipLife <= 9500, `${w} 1 「목록에서 뺐어요」 알림도 약 8초(${skipLife}ms)`);
      // 위에서 지운 질문(목록으로 돌아옴)에 다시 답을 적는다. 전에는 여기서 들은 답 시트가 저절로 떴다
      await p.scrollTo('사범님께 물을 것', 300);
      await p.click('답 들었어요', 900);
      await type(p, '둘째 답');
      await clickInSheet(p, '답 저장', 1500);
      expect((await mirrorCount(p)) === 1, `${w} 미러 둘째 답 뒤 1 (${await mirrorCount(p)})`);
      expect((await openSheets(p)) === '', `${w} 10 마지막 답을 지운 뒤 다시 저장해도 다른 시트가 안 열린다 (${await openSheets(p)})`);
      await p.screenshot(join(OUT, `answer-fix-${w}-10-after-second-save.png`));
      // 두 번 누름: 「답 저장」 자리를 실제 손가락처럼 빠르게 두 번
      await sleep(3500);
      await p.click('답 들었어요', 900);
      await type(p, '셋째 답');
      const at = await p.eval(`(() => { const ds = [...document.querySelectorAll('dialog[open]')]; const d = ds[ds.length - 1];
        const b = [...d.querySelectorAll('button')].find((n) => n.textContent.trim() === '답 저장'); b.scrollIntoView({ block: 'center' });
        const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      for (let i = 0; i < 2; i += 1) {
        await p.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', clickCount: 1 });
        await p.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', clickCount: 1 });
        await sleep(150);
      }
      await sleep(1500);
      const st = await stored(p);
      expect((await openSheets(p)) === '', `${w} 10 「답 저장」을 두 번 눌러도 다른 시트가 안 열린다 (${await openSheets(p)})`);
      expect(st.cards.filter((c) => c.type === '사범님 답').length === 2, `${w} 10 두 번 눌러도 카드는 하나씩(둘째·셋째 답)`);
      await p.close();
    }

    // ── 4. 기술 상세 「들은 답」 ──
    {
      const p = await open(size, answeredState(), '#/tech/seoi-nage');
      await p.scrollTo('내가 물어볼 것', 400);
      const t = await body(p);
      const at = t.indexOf('내가 물어볼 것');
      const heard = t.lastIndexOf('들은 답', at);
      expect(at >= 0 && heard >= 0 && heard < at && t.includes('허리를 숙이지 말고') && t.includes('12월 3일에 들음'), `${w} 4 상세 「들은 답」이 「내가 물어볼 것」 위(가이드 질문의 답)`);
      const cards = await p.eval(`(() => { const label = (txt) => [...document.querySelectorAll('span, p')].find((x) => x.children.length === 0 && x.textContent.trim() === txt);
        const a = label('들은 답'); const b = label('내가 물어볼 것'); if (!a || !b) return null;
        const card = (n) => { let c = n; while (c && c.parentElement && getComputedStyle(c).backgroundColor === 'rgba(0, 0, 0, 0)') c = c.parentElement; return c; };
        return card(a) !== card(b); })()`);
      expect(cards === true, `${w} 4 「들은 답」은 따로 흰 카드`);
      // 5. 비어 있는 묶음의 수는 가이드가 준비한 질문 수: 「질문 예시 N」(7차 써 보기 5)
      expect(/비어 있어요 · 질문 예시 \d/.test(t) && !/물어볼 것 \d/.test(t), `${w} 5 「비어 있어요 · 질문 예시 N」(「물어볼 것 N」 아님)`);
      await p.scrollTo('되치기', 300);
      await p.screenshot(join(OUT, `answer-fix-${w}-5-ask-examples.png`));
      const top = await placeOf(p, '들은 답');
      expect(top.scrollTop !== null, `${w} 4 (자리 ${JSON.stringify(top)})`);
      expect(!t.includes('조금씩은 괜찮아요'), `${w} 4 다른 기술·기술 없는 답은 안 보임`);
      expect((await small(p)).length === 0, `${w} 상세 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      const o = await p.overflow();
      expect(o.ok, `${w} 상세 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.scrollTo('들은 답', 400);
      await p.screenshot(join(OUT, `answer-${w}-7-detail.png`));
      await p.click('고치기', 900);
      expect((await openSheets(p)).includes('사범님 답 고치기'), `${w} 4 상세 「고치기」 → 답 고치기 시트`);
      await p.close();
    }

    // ── 7차 써 보기 4. 홈 「들은 답」 시트의 기술 링크로 오면 「들은 답」 카드로, 다른 이동은 맨 위 ──
    {
      const p = await open(size, answeredState());
      await p.click('들은 답 2개', 900);
      await p.eval(`(() => { const a = [...document.querySelectorAll('dialog[open] a, dialog[open] button')].find((n) => n.textContent.trim() === '업어치기 보기'); a.click(); return true; })()`);
      // 위쪽 가이드 본문이 늦게 그려져도 3초 동안 따라간다. 다 끝난 뒤 잰다
      await sleep(3500);
      let place = await placeOf(p, '들은 답');
      expect((await openSheets(p)) === '' && place.top !== null && place.top >= 0 && place.top < place.vh / 2 && place.scrollTop > 0, `${w} 4 링크로 오면 「들은 답」 카드가 화면 위쪽 (${JSON.stringify(place)})`);
      await p.screenshot(join(OUT, `answer-fix-${w}-4-scrolled.png`));
      await p.goto(`${BASE}/#/tech`, 1200);
      await p.click('업어치기', 2000);
      place = await placeOf(p, '들은 답');
      expect(place.scrollTop === 0, `${w} 4 기술 목록에서 가면 맨 위 (${JSON.stringify(place)})`);
      await p.close();
    }

    // ── 2. 복습 카드 ──
    {
      const p = await open(size, answeredState(), '#/review');
      let t = await body(p);
      expect(t.includes('사범님 답') && t.includes('업어치기 들어갈 때 무릎은 얼마나 굽혀요?') && t.includes('머릿속으로 먼저 떠올려 보고'), `${w} 2 앞면: 꼬리표 「사범님 답」·질문 (내 카드라 맨 앞)`);
      // 「내 것」 꼴(MINE_TAG)은 테두리를 inset box-shadow로 그린다
      const ring = await p.eval(`(() => { const ns = [...document.querySelectorAll('*')].filter((x) => x.textContent.trim() === '사범님 답'); const el = ns.find((x) => getComputedStyle(x).boxShadow.includes('inset')); return el ? getComputedStyle(el).boxShadow : null; })()`);
      expect(ring !== null, `${w} 2 꼬리표 남색 테두리 (${ring})`);
      await p.screenshot(join(OUT, `answer-${w}-8-review-front.png`));
      await p.click('답 확인', 600);
      t = await body(p);
      expect(t.includes('띠 높이가 상대 띠보다 낮아질 만큼.\n허리를 숙이지 말고') && t.includes('12월 3일에 들은 답이에요') && t.includes('업어치기 영상과 설명 보기'), `${w} 2 뒷면: 줄바꿈 그대로 답·날짜 줄·기술 링크`);
      const o = await p.overflow();
      expect(o.ok, `${w} 복습 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.screenshot(join(OUT, `answer-${w}-9-review-back.png`));
      await p.close();
    }

    // ── 9. 어두움: 답 적기 시트·들은 답 시트·복습 뒷면 ──
    {
      const p = await open(size, answeredState(), '#/', 'dark');
      await p.click('답 들었어요', 900);
      await type(p, ANSWER);
      await p.screenshot(join(OUT, `answer-${w}-dark-1-sheet.png`));
      await clickInSheet(p, '그대로 둘게요');
      await p.click('들은 답 2개', 900);
      const s = await sheetText(p);
      const first = s.indexOf('허리를 숙이지 말고');
      const second = s.indexOf('조금씩은 괜찮아요');
      expect(first >= 0 && second > first && s.includes('내 질문'), `${w} 들은 답 시트: 새로 들은 것이 위, 기술 없는 질문은 「내 질문」`);
      await p.screenshot(join(OUT, `answer-${w}-dark-2-answered.png`));
      await p.goto(`${BASE}/#/review`, 1500);
      await p.click('답 확인', 600);
      await p.screenshot(join(OUT, `answer-${w}-dark-3-review-back.png`));
      await p.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
