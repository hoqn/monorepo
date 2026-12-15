#!/usr/bin/env node
/**
 * 스펙 12 「사범님께 물을 것: 내 말로 질문 적기」 화면 확인. 390×844와 320×568로 찍는다(docs/design-pass/ask-*.png).
 *   node scripts/shoot-ask-write.mjs [주소]
 * 완료 확인 1~8 중 화면으로 볼 수 있는 것을 본다. 기대와 다르면 실패로 끝난다.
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
const sheetText = (p) =>
  p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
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
/** 단추 44px 이상. 본문 속 글자 링크(기술 이름·출처)와 토스트 닫기(라이브러리)는 이 스펙 밖이라 단추만 잰다 */
const small = (p) =>
  p.eval(`[...document.querySelectorAll('button')].filter((n) => n.getAttribute('aria-label') !== '알림 닫기')
    .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.height < 43.5 && n.closest('[aria-hidden="true"], [inert]') === null; })
    .map((n) => (n.textContent.trim() || n.getAttribute('aria-label')) + ' ' + Math.round(n.getBoundingClientRect().height))`);
const isDisabled = (p, label) =>
  p.eval(`(() => { const b = [...document.querySelectorAll('dialog[open] button')].find((n) => n.textContent.trim() === ${JSON.stringify(label)}); return b === undefined ? null : b.disabled || b.getAttribute('aria-disabled') === 'true'; })()`);
async function open(size, state) {
  const p = await browser.newPage(size);
  await seed(p, BASE, state);
  await p.goto(`${BASE}/#/`, 1500);
  return p;
}
const W390 = { width: 390, height: 844 };
const W320 = { width: 320, height: 568 };

try {
  for (const [w, size] of [
    ['390', W390],
    ['320', W320],
  ]) {
    // ── 1. 질문 0개: 묶음 + 안내 + 「질문 적기」 → 커서 → 담기 ──
    {
      const p = await open(size, fixtureState({ questions: false }));
      let t = await body(p);
      expect(t.includes('사범님께 물을 것') && t.includes('도장에서 물어볼 걸 적어 두면'), `${w} 1 질문 0개에도 묶음과 안내`);
      await p.scrollTo('사범님께 물을 것', 300);
      await p.screenshot(join(OUT, `ask-${w}-1-empty.png`));
      await p.click('질문 적기', 900);
      const s = await sheetText(p);
      expect(s.includes('도장에서 물어볼 걸 짧게 적어요.'), `${w} 1 시트 보조 문구`);
      expect(await focusedIsTextarea(p), `${w} 1 열자마자 입력칸에 커서`);
      expect((await isDisabled(p, '담기')) === true, `${w} 빈 칸이면 담기 흐림`);
      await type(p, '맞잡기 전에 발은 어디에 둬요?');
      expect((await isDisabled(p, '담기')) === false, `${w} 적으면 담기 살아남`);
      expect((await small(p)).length === 0, `${w} 시트 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      const o = await p.overflow();
      expect(o.ok, `${w} 시트 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await p.screenshot(join(OUT, `ask-${w}-2-sheet.png`));
      await p.click('담기', 900);
      t = await body(p);
      expect(t.includes('물을 것에 담았어요'), `${w} 1 담기 토스트`);
      expect(t.includes('내 질문') && t.includes('고치기') && t.includes('1개'), `${w} 1 「사범님께 물을 것 1개」 + 내 질문 + 고치기`);
      const st = await stored(p);
      expect(st.questions.length === 1 && st.questions[0].origin === 'mine', `${w} 1 origin mine으로 저장`);
      // 7. 다시 불러와도 고치기가 있다
      await p.goto(`${BASE}/#/`, 1500);
      expect((await body(p)).includes('고치기'), `${w} 7 다시 불러온 뒤에도 「고치기」`);
      await p.scrollTo('사범님께 물을 것', 300);
      await p.screenshot(join(OUT, `ask-${w}-3-added.png`));

      // 같은 문장 다시 담기
      await p.click('질문 적기', 900);
      await type(p, '맞잡기 전에  발은 어디에 둬요?');
      await p.click('담기', 900);
      expect((await body(p)).includes('이미 물을 것에 있어요'), `${w} 같은 문장은 「이미 물을 것에 있어요」`);
      expect((await stored(p)).questions.length === 1, `${w} 같은 문장은 안 담긴다`);
      await sleep(5500);

      // 5·6. 고치기 → 저장, 지우기 → 되돌리기
      await p.click('고치기', 900);
      const e = await sheetText(p);
      expect(e.includes('에 적은 질문이에요.') && e.includes('질문 지우기'), `${w} 5 고치기 시트(날짜·지우기)`);
      expect(!(await focusedIsTextarea(p)), `${w} 5 고치기는 자동 커서 없음`);
      expect((await isDisabled(p, '저장')) === true, `${w} 고친 것 없으면 저장 흐림`);
      await p.screenshot(join(OUT, `ask-${w}-4-edit.png`));
      await type(p, '맞잡기 전에 발은 어디쯤 둬요?');
      await p.click('저장', 900);
      t = await body(p);
      expect(t.includes('고쳤어요') && t.includes('어디쯤 둬요?'), `${w} 5 고치면 홈 문장이 바뀐다`);
      await sleep(5500);
      await p.click('고치기', 900);
      await p.click('질문 지우기', 900);
      t = await body(p);
      expect(t.includes('질문을 지웠어요') && !t.includes('어디쯤 둬요?'), `${w} 6 지우면 줄이 사라지고 토스트`);
      await p.screenshot(join(OUT, `ask-${w}-5-deleted.png`));
      await p.click('되돌리기', 900);
      expect((await body(p)).includes('어디쯤 둬요?'), `${w} 6 되돌리면 돌아온다`);
      await p.close();
    }

    // ── 2·3. 접힌 날에도 단추, 5개째도 맨 위 ──
    {
      const state = fixtureState();
      state.settings.trainingWeekdays = [6]; // 토요일만: 오늘(수)·어제(화) 둘 다 아니라 접힌다
      for (let i = 0; i < 3; i += 1) {
        state.questions.push({ id: `q-more-${i}`, text: `가이드 질문 ${i + 1}`, techniqueId: 'o-soto-gari', origin: 'guide', addedAt: '2026-12-01' });
      }
      const p = await open(size, state);
      let t = await body(p);
      expect(t.includes('5개') && !t.includes('가이드 질문 1') && t.includes('질문 적기'), `${w} 2 접힌 날에도 「질문 적기」가 보인다`);
      await p.scrollTo('사범님께 물을 것', 300);
      await p.screenshot(join(OUT, `ask-${w}-6-collapsed.png`));
      await p.click('질문 적기', 900);
      await type(p, '낙법 몇 번 더 해요?');
      await p.click('담기', 900);
      t = await body(p);
      // 담은 뒤에는 펼쳐 방금 적은 질문을 보인다(6차 써 보기: 접힌 채라 안 보였다)
      const seen = await p.eval(`(() => { const n = [...document.querySelectorAll('p, span')].find((x) => x.children.length === 0 && x.textContent.trim() === '낙법 몇 번 더 해요?');
        if (!n) return null; const r = n.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; })()`);
      expect(t.includes('6개') && seen !== null && seen.top >= 0 && seen.bottom <= seen.vh, `${w} 2 담으면 접힌 묶음이 펼쳐지고 방금 적은 질문이 화면에 보인다 (${JSON.stringify(seen)})`);
      await p.screenshot(join(OUT, `ask-${w}-6b-opened-after-add.png`));
      const first = t.indexOf('낙법 몇 번 더 해요?');
      expect(first > 0 && first < t.indexOf('업어치기가 막혔을 때') && first < t.indexOf('더 보기'), `${w} 3 6개째도 맨 위(더 보기 밖)`);
      await p.close();
    }

    // ── 4. 기술 상세에서 적기 → 홈에 기술 링크와 함께 ──
    {
      const p = await open(size, fixtureState());
      await p.goto(`${BASE}/#/tech/o-soto-gari`, 1800);
      await p.scrollTo('내가 물어볼 것', 400);
      let t = await body(p);
      expect(t.includes('내가 물어볼 것') && t.includes('내 말로 질문 적기'), `${w} 4 상세 「내가 물어볼 것」 카드`);
      expect(t.indexOf('내가 물어볼 것') < t.indexOf('다른 이름'), `${w} 4 카드는 다른 이름 위`);
      await p.click('내 말로 질문 적기', 900);
      const s = await sheetText(p);
      expect(s.includes('밭다리후리기를 묻는 질문으로 담겨요.'), `${w} 4 상세 시트 문구(조사)`);
      await type(p, '오른발을 어디까지 넣어요?');
      await p.screenshot(join(OUT, `ask-${w}-7-detail-sheet.png`));
      await p.click('담기', 900);
      t = await body(p);
      expect(t.includes('「이번 주」에서 볼 수 있어요') && t.includes('오른발을 어디까지 넣어요?'), `${w} 4 담기 토스트 + 카드에 줄`);
      const o = await p.overflow();
      expect(o.ok, `${w} 상세 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      expect((await small(p)).length === 0, `${w} 상세 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      await p.scrollTo('내가 물어볼 것', 400);
      await p.screenshot(join(OUT, `ask-${w}-8-detail-card.png`));
      await p.goto(`${BASE}/#/`, 1500);
      await p.scrollTo('사범님께 물을 것', 300);
      t = await body(p);
      const at = t.indexOf('오른발을 어디까지 넣어요?');
      expect(at > 0 && t.slice(at, at + 60).includes('밭다리후리기'), `${w} 4 홈에서 기술 링크와 함께 맨 위`);
      const oh = await p.overflow();
      expect(oh.ok, `${w} 홈 넘침 없음 ${oh.ok ? '' : JSON.stringify(oh.offenders)}`);
      expect((await small(p)).length === 0, `${w} 홈 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      await p.screenshot(join(OUT, `ask-${w}-9-home-mine-tech.png`));
      await p.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
