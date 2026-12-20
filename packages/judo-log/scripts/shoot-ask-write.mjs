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
/** 맨 위 시트 안의 단추를 누른다(뒤 화면에 같은 글자가 있어도) */
async function clickInSheet(p, label, waitMs = 900) {
  const ok = await p.eval(`(() => {
    const ds = [...document.querySelectorAll('dialog[open]')];
    const d = ds[ds.length - 1];
    // 칩(ToggleButton)은 폭을 잡는 글자가 하나 더 있어 이름이 두 번 읽힌다
    const want = ${JSON.stringify(label)};
    const b = d && [...d.querySelectorAll('button, [role="button"], li')].find((n) => [want, want + want].includes(n.textContent.trim()));
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  })()`);
  if (!ok) throw new Error(`시트에서 못 찾았어요: ${label}`);
  await sleep(waitMs);
}
/** 시트 안 칩(ToggleButton)이 눌려 있는지. 없으면 null */
const chipPressed = (p, label) =>
  p.eval(`(() => { const ds = [...document.querySelectorAll('dialog[open]')]; const d = ds[ds.length - 1];
    const want = ${JSON.stringify(label)};
    const b = d && [...d.querySelectorAll('button[aria-pressed]')].find((n) => [want, want + want].includes(n.textContent.trim()));
    return b ? b.getAttribute('aria-pressed') === 'true' : null; })()`);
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
      // 질문이 있으면 기본은 펼침이다(7차 써 보기 8). 사용자가 접어 둔 경우를 본다
      await p.eval(`localStorage.setItem('judo-log:questions-collapsed', 'true'); true`);
      await p.goto(`${BASE}/#/`, 1500);
      let t = await body(p);
      expect(t.includes('5개') && !t.includes('가이드 질문 1') && t.includes('질문 적기'), `${w} 2 접어 둔 목록에도 「질문 적기」가 보인다`);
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

    // ── 7차 써 보기 8. 질문이 있으면 기본 펼침, 접으면 기억. 펼친 목록 아래 「질문 적기」로 담아도 새 질문이 보인다 ──
    {
      const state = fixtureState();
      state.settings.trainingWeekdays = [];
      for (let i = 0; i < 3; i += 1) {
        state.questions.push({ id: `q-more-${i}`, text: `가이드 질문 ${i + 1}`, techniqueId: 'o-soto-gari', origin: 'guide', addedAt: '2026-12-01' });
      }
      const p = await open(size, state);
      let t = await body(p);
      expect(t.includes('가이드 질문 3') && t.includes('더 보기'), `${w} 8 수련일이 아니어도 질문이 있으면 펼쳐 있다`);
      await p.click('사범님께 물을 것', 700);
      await p.goto(`${BASE}/#/tech`, 1000);
      await p.goto(`${BASE}/#/`, 1500);
      t = await body(p);
      expect(!t.includes('가이드 질문 3') && t.includes('5개'), `${w} 8 접으면 다시 와도 접혀 있다`);
      await p.click('사범님께 물을 것', 700);
      await p.goto(`${BASE}/#/`, 1500);
      expect((await body(p)).includes('가이드 질문 3'), `${w} 8 다시 펼치면 펼친 채로`);
      await p.click('질문 적기', 900);
      await type(p, '낙법 몇 번 더 해요?');
      await clickInSheet(p, '담기', 1500);
      const seen = await p.eval(`(() => { const n = [...document.querySelectorAll('p, span')].find((x) => x.children.length === 0 && x.textContent.trim() === '낙법 몇 번 더 해요?');
        if (!n) return null; const r = n.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; })()`);
      expect(seen !== null && seen.top >= 0 && seen.bottom <= seen.vh, `${w} 8 펼친 목록 아래에서 담아도 새 질문이 화면에 보인다 (${JSON.stringify(seen)})`);
      await p.screenshot(join(OUT, `ask-${w}-10-open-added.png`));
      await p.close();
    }

    // ── 7차 써 보기 3·6. 홈 질문 적기 「어느 기술?」 → 상세에 나오고 「답 들었어요」, 고치기에서 기술 바꾸기 ──
    {
      const state = fixtureState();
      state.recentViews = ['o-soto-gari', 'seoi-nage'];
      const p = await open(size, state);
      await p.click('질문 적기', 900);
      let s = await sheetText(p);
      expect(s.includes('어느 기술?') && s.includes('안 골라도 돼요') && s.includes('다른 기술 찾기'), `${w} 3 「어느 기술?」 칸(선택)과 「다른 기술 찾기」`);
      expect((await chipPressed(p, '밭다리후리기')) === false && (await chipPressed(p, '업어치기')) === false, `${w} 3 최근 본 기술 칩, 처음엔 아무것도 안 고름`);
      await type(p, '업어치기 들어갈 때 손은 어디?');
      expect((await chipPressed(p, '업어치기')) === true, `${w} 3 글에 기술 이름이 있으면 그 칩을 미리 고른다`);
      await p.screenshot(join(OUT, `ask-${w}-11-pick-auto.png`));
      await clickInSheet(p, '업어치기', 400);
      expect((await chipPressed(p, '업어치기')) === false, `${w} 3 미리 고른 칩은 끌 수 있다`);
      await type(p, '업어치기 들어갈 때 손은 어디에 둬요?');
      expect((await chipPressed(p, '업어치기')) === false, `${w} 3 끈 뒤에 더 적어도 다시 켜지지 않는다`);
      await clickInSheet(p, '업어치기', 400);
      expect((await small(p)).length === 0, `${w} 3 시트 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      let o = await p.overflow();
      expect(o.ok, `${w} 3 시트 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
      await clickInSheet(p, '담기');
      let t = await body(p);
      let q = (await stored(p)).questions.find((x) => x.text === '업어치기 들어갈 때 손은 어디에 둬요?');
      expect(q?.techniqueId === 'seoi-nage' && q.origin === 'mine' && t.includes('물을 것에 담았어요'), `${w} 3 고른 기술로 담긴다(${q?.techniqueId})`);
      await p.goto(`${BASE}/#/tech/seoi-nage`, 1800);
      await p.scrollTo('내가 물어볼 것', 400);
      t = await body(p);
      const at = t.indexOf('내가 물어볼 것');
      expect(at >= 0 && t.indexOf('업어치기 들어갈 때 손은 어디에 둬요?', at) > at, `${w} 3 홈에서 적은 질문이 그 기술 상세에 나온다`);
      expect(t.slice(at, at + 200).includes('답 들었어요'), `${w} 6 상세 내 질문에도 「답 들었어요」`);
      expect((await small(p)).length === 0, `${w} 6 상세 44px 미만 없음 ${JSON.stringify(await small(p))}`);
      await p.screenshot(join(OUT, `ask-${w}-12-detail-answer-button.png`));
      await p.click('답 들었어요', 900);
      s = await sheetText(p);
      expect(s.includes('업어치기') && s.includes('답 저장') && s.includes('답 없이 목록에서 빼기'), `${w} 6 홈과 같은 답 적기 시트`);
      await clickInSheet(p, '그대로 둘게요');
      // 고치기: 고른 기술이 눌려 있고, 「다른 기술 찾기」로 바꾼다
      await p.goto(`${BASE}/#/`, 1500);
      await p.scrollTo('사범님께 물을 것', 300);
      await p.click('고치기', 900);
      expect((await chipPressed(p, '업어치기')) === true, `${w} 3 고치기 시트에도 「어느 기술?」, 지금 기술이 눌려 있다`);
      expect((await isDisabled(p, '저장')) === true, `${w} 3 아무것도 안 바꾸면 저장 흐림`);
      await clickInSheet(p, '다른 기술 찾기', 500);
      await p.eval(`(() => { const ds = [...document.querySelectorAll('dialog[open]')]; const d = ds[ds.length - 1];
        const el = [...d.querySelectorAll('input')].find((n) => n.type !== 'hidden');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '안다리');
        el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
      await sleep(400);
      await p.screenshot(join(OUT, `ask-${w}-13-edit-search.png`));
      await clickInSheet(p, '안다리후리기', 500);
      expect((await chipPressed(p, '안다리후리기')) === true && (await chipPressed(p, '업어치기')) === false, `${w} 3 찾은 기술이 칩으로 눌린다`);
      expect((await isDisabled(p, '저장')) === false, `${w} 3 기술만 바꿔도 저장된다`);
      await clickInSheet(p, '저장');
      q = (await stored(p)).questions.find((x) => x.text === '업어치기 들어갈 때 손은 어디에 둬요?');
      expect(q?.techniqueId === 'o-uchi-gari', `${w} 3 고치기에서 기술이 바뀐다(${q?.techniqueId})`);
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
