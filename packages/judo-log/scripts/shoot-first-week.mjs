#!/usr/bin/env node
/**
 * 스펙 8 「첫 주 흐름」 스크린샷(375×812, 넘침은 320×568도). docs/design-pass/first-week-*.png
 *   node scripts/shoot-first-week.mjs [주소]
 * 기대와 다르면 실패로 끝난다. 완료 확인 1~10을 화면에서 본다(5·8은 테스트가 주로 맡고 여기서는 화면만).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const ONLY = process.argv[3];
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};
const TODAY = day(0);

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');
const dock = (p) => p.eval(`[...document.querySelectorAll('[aria-label="주요 행동"] button')].map((b) => b.textContent.trim()).join(' | ')`);
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const shot = (p, name) => p.screenshot(join(OUT, `first-week-${name}.png`));
async function type(p, selector, text) {
  await p.eval(`(() => {
    const all = document.querySelectorAll(${JSON.stringify(selector)});
    const el = all[all.length - 1];
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
}
/** 처음 연 사람: 저장값 없이 */
async function fresh(size = { width: 375, height: 812 }) {
  const p = await browser.newPage(size);
  await p.goto(`${BASE}/#/`, 300);
  await p.eval('localStorage.clear(); true');
  await p.goto(`${BASE}/#/`, 1500);
  return p;
}
/** 누르는 것 44px 이상(보이는 버튼·칩) */
const small = (p) =>
  p.eval(`[...document.querySelectorAll('button, [role="button"], [role="radio"], [role="checkbox"], a')]
    .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.height < 43.5 && n.closest('[aria-hidden="true"]') === null; })
    .map((n) => (n.textContent.trim() || n.getAttribute('aria-label')) + ' ' + Math.round(n.getBoundingClientRect().height))`);
async function narrow(name, act) {
  const p = await fresh({ width: 320, height: 568 });
  await act(p);
  const o = await p.overflow();
  expect(o.ok, `320×568 ${name} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `first-week-320-${name}.png`));
  await p.close();
}
const step = (name) => ONLY === undefined || ONLY === name;

async function firstLog(p) {
  await p.click('첫 기록 남기기 · 30초', 900);
  await p.click('업어치기', 300);
  await p.click('밭다리후리기', 300);
}

try {
  if (step('first')) {
    // ── 완료 확인 1·2 ──
    const p = await fresh();
    const text = await body(p);
    expect(text.includes('처음이에요') && text.includes('도장에서 배운 기술을 내 복습 카드로'), '1 「처음이에요」 카드');
    expect(text.includes('도장 가는 요일을 알려 주세요') && text.includes('수련 전날 그 기술부터 복습해요. 몰라도 돼요'), '1 요일 줄(바뀐 말)');
    expect((await dock(p)).startsWith('첫 기록 남기기 · 30초'), `1 Dock 「첫 기록 남기기 · 30초」 (${await dock(p)})`);
    expect(!text.includes('대련 목표') && !text.includes('대련 계획') && !/복습 \\d+장/.test(text), '1 대련 목표 카드·「복습 N장」 없음');
    expect(!text.includes('이번 주 할 일 끝') && !text.includes('오늘 도장 다녀왔어요'), '1 「할 일 끝」·「오늘 도장 다녀왔어요」 줄 없음');
    expect((await small(p)).length === 0, `10 44px 미만 없음 ${JSON.stringify(await small(p))}`);
    await shot(p, '1-first');
    await p.click('배운 기술 찾아보기', 900);
    expect((await p.eval('location.hash')) === '#/tech' && (await body(p)).includes('입문'), '처음이에요 「배운 기술 찾아보기」 → 기술 「입문」');
    await p.eval('history.back(); true');
    await sleep(800);

    await firstLog(p);
    const sheet = await body(p);
    expect(!sheet.includes('얼어붙') && !sheet.includes('어디까지 갔어요'), '2 첫 기록 시트에 대련 칩 질문 없음');
    await shot(p, '2-first-log');
    await p.click('저장', 1000);
    const after = await body(p);
    expect(!after.includes('처음이에요') && !after.includes('대련 목표'), '2 저장하면 맨 위 카드가 사라진다(계획 카드도 아직)');
    // 어느 날 무엇인지(8차 써 보기 1): 「정리하기 · 오늘 · 업어치기」
    expect((await dock(p)).startsWith('정리하기 · 오늘 · '), `2 Dock 「정리하기 · 오늘 · …」 (${await dock(p)})`);
    expect(after.includes('오늘 기록 고치기'), '2 「오늘 기록 고치기」 줄');
    expect((await stored(p)).firstLogDate === TODAY, '2 firstLogDate 저장');
    await shot(p, '3-after-log');

    // ── 완료 확인 3·4 ──
    await p.click('정리하기 · ', 1000);
    const org = await body(p);
    expect(org.includes('정리 1 / 3 · 업어치기'), `3 진행 「정리 1 / 3 · 업어치기」(돌아보기까지)`);
    await shot(p, '4-organize-1');
    await type(p, 'textarea', '등을 상대 배에 붙여요');
    await p.click('다음 기술', 900);
    expect((await body(p)).includes('정리 2 / 3 · 밭다리후리기'), '3 진행 「정리 2 / 3 · 밭다리후리기」');
    await type(p, 'textarea', '뒤꿈치로 후려요');
    await p.click('다음', 900);
    const reflect = await body(p);
    expect(reflect.includes('정리 3 / 3 · 대련 돌아보기') && reflect.includes('건너뛰기'), '3 빠른 기록에서 안 물었으니 돌아보기 「정리 3 / 3 · 대련 돌아보기」 + 「건너뛰기」');
    await shot(p, '5-reflect');
    await p.click('건너뛰기', 1000);
    const handoff = await body(p);
    expect(handoff.includes('카드 4장이 생겼어요') && handoff.includes('내일 복습에 먼저 나와요'), '3 정리 끝 「카드 4장이 생겼어요 / 내일 복습에 먼저 나와요」');
    expect(!handoff.includes('어떤 계획으로') && !handoff.includes('다음 계획'), '3 다음 계획 화면이 끼지 않는다');
    expect(!/이어서 복습/.test(handoff), '5 첫 기록한 날은 기본 카드가 없어 「이어서 복습」도 없다');
    await shot(p, '6-handoff');
    await p.click('이번 주로', 1000);
    const week = await body(p);
    expect(week.includes('어디서 얼어붙는지 봐 두기') && week.includes('대련 목표 · 봐 두기'), '4 첫 정리 뒤 대련 목표 카드 「어디서 얼어붙는지 봐 두기」');
    expect(week.includes('대련 뒤에 기록할 때 하나만 물어볼게요'), '4 카드 설명 바뀐 말');
    expect(week.includes('도장 간 주 · 지금까지 1주'), '6 리듬 「도장 간 주 · 지금까지 1주」');
    await shot(p, '7-after-organize');
    await p.close();

    await narrow('first', async () => {});
    await narrow('organize', async (q) => {
      await firstLog(q);
      await q.click('저장', 1000);
      await q.click('정리하기 · ', 1000);
    });
  }

  if (step('edit')) {
    // ── 완료 확인 7: 5번 표 여섯 가지 ──
    const p = await fresh();
    await firstLog(p);
    await p.click('저장', 1000);
    // 같은 날 다시 열기 → 고치기를 먼저 권한다
    await p.goto(`${BASE}/#/log`, 1000);
    const again = await body(p);
    expect(again.includes('이날 기록이 있어요') && again.includes('그 기록 고치기') && again.includes('따로 하나 더 남기기'), '7 같은 날 기록 → 「이날 기록이 있어요」 + 「그 기록 고치기」 + 「따로 하나 더 남기기」');
    await shot(p, '8-same-day');
    await p.click('그 기록 고치기', 1000);
    expect((await body(p)).includes('기록 고치기') && (await p.eval('location.hash')).startsWith('#/log/session'), `7 「그 기록 고치기」 → 고치기 시트 (${await p.eval('location.hash')})`);
    await p.goto(`${BASE}/#/`, 1000);

    // 정리: 적기 시작하면 건너뛰기 없이 「다음 기술」만(복습 흐름 4, 2026-12-16 PO 결정). 지우면 「기억 안 나요」가 돌아온다
    await p.click('정리하기 · ', 1000);
    expect((await body(p)).includes('기억 안 나요'), '7 적기 전 「기억 안 나요」');
    await type(p, 'textarea', '등을 반쯤 붙였는데');
    const typedActions = await p.eval(`[...document.querySelectorAll('[aria-label="흐름 행동"] button')].map((b) => b.textContent.trim()).join('|')`);
    expect(typedActions === '다음 기술', `7 적기 시작하면 건너뛰기 없이 「다음 기술」만 (${typedActions})`);
    await shot(p, '10-organize-typed');
    await type(p, 'textarea', '');
    await p.click('기억 안 나요', 900);
    await type(p, 'textarea', '뒤꿈치로 후려요');
    await p.click('다음', 900);
    await p.click('건너뛰기', 1000);
    await p.click('이번 주로', 1000);
    const st = await stored(p);
    const id = st.sessions[0].id;
    expect(st.organizeDraft === null || st.organizeDraft === undefined, '7 지우고 건너뛴 기술은 초안이 남지 않는다');
    await p.goto(`${BASE}/#/log/${id}`, 1000);
    const edit = await body(p);
    expect(edit.includes('건너뛴 기술 적기') && edit.includes('적은 말 고치기') && edit.includes('뒤꿈치로 후려요'), '7 고치기 시트 「건너뛴 기술 적기」·「적은 말 고치기」');
    await shot(p, '11-edit-sheet');
    await p.click('건너뛴 기술 적기', 1000);
    expect((await p.eval(`document.querySelector('textarea')?.value`)) === '', '7 「건너뛴 기술 적기」로 돌아오면 빈 칸에서 시작');
    await p.goto(`${BASE}/#/`, 1000);

    // 적은 말 고치기(기술 상세 「내 메모」)
    await p.goto(`${BASE}/#/tech/o-soto-gari`, 1200);
    await p.click('내 메모', 600);
    await p.click('고치기', 800);
    await shot(p, '12-memo-edit');
    await type(p, 'textarea', '뒤꿈치로 크게 후려요');
    await p.click('저장', 900);
    const memoCard = (await stored(p)).cards.find((c) => c.type === '내 메모' && c.techniqueId === 'o-soto-gari');
    expect((await body(p)).includes('뒤꿈치로 크게 후려요') && memoCard?.back === '뒤꿈치로 크게 후려요', '7 메모를 고치면 「내 메모」 카드 뒷면도 바뀐다');

    // 기술을 더하면 할 일 줄은 더한 기술만
    await p.goto(`${BASE}/#/log/${id}`, 1000);
    await p.click('안다리후리기', 300);
    await p.click('저장', 1000);
    await p.goto(`${BASE}/#/`, 1000);
    const todo = await body(p);
    expect(/정리하기\s*약 \d+분 · [^\n]* · 안다리후리기\n/.test(todo) && !/· 업어치기, /.test(todo), `7 더한 기술만 할 일 줄에 (${todo.match(/약 \d+분 · [^\n]*/)?.[0]})`);
    const organizeLabel = (await dock(p)).split(' | ')[0];
    expect(organizeLabel === '정리하기 · 약 3분', `7 Dock 시간 어림도 더한 기술만 (${organizeLabel})`);
    await p.click(organizeLabel, 1000);
    // 돌아보기에 답하지 않았으니 2는 「기술 1 + 대련 돌아보기」다
    expect((await body(p)).includes('정리 1 / 2 · 안다리후리기') && (await body(p)).includes('이름부터') === false, `7 정리 목록에 더한 기술만, 이름 맞추기 다시 묻지 않음 (${(await body(p)).match(/정리 \d+ \/ \d+[^\n]*/)?.[0]})`);
    await p.close();

    // 대련 안 한 날(목표가 있는 기존 데이터)
    const q = await browser.newPage({ width: 375, height: 812 });
    await seed(q, BASE, fixtureState({ autoplayVideo: false }));
    await q.goto(`${BASE}/#/log`, 1200);
    const chips = await q.eval(`[...document.querySelectorAll('button[aria-pressed]')].map((b) => b.getAttribute('aria-label'))`);
    const at = chips.indexOf('오늘은 대련 안 했어요');
    expect(at >= 0 && chips[at + 1] === '잡기 싸움에서', `7 「오늘은 대련 안 했어요」가 대련 칩 맨 앞 (${chips.slice(at, at + 3).join(' | ')})`);
    await q.click('오늘은 대련 안 했어요', 400);
    const hidden = await q.eval(`[...document.querySelectorAll('button[aria-pressed]')].map((b) => b.getAttribute('aria-label'))`);
    expect(!hidden.includes('잡기 싸움에서') && (await body(q)).includes('목표는 다음 대련으로 넘어가요'), '7 고르면 다른 대련 칩이 감춰진다');
    await shot(q, '13-no-sparring');
    await q.close();

    await narrow('same-day', async (r) => {
      await firstLog(r);
      await r.click('저장', 1000);
      await r.goto(`${BASE}/#/log`, 1000);
    });
    await narrow('organize-typed', async (r) => {
      await firstLog(r);
      await r.click('저장', 1000);
      await r.click('정리하기 · ', 1000);
      await type(r, 'textarea', '등을 반쯤');
    });
  }

  if (step('repeat')) {
    // ── 완료 확인 8: 「다시 볼래요」는 이 복습 끝에 한 번 더, 두 번째에는 다시 넣지 않는다 ──
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/review`, 1500);
    const status = () => p.eval(`(document.body.innerText.match(/(\\d+) \\/ (\\d+)/) ?? []).slice(1).map(Number)`);
    // 카드 앞면은 h1이다(스펙 11 2-2에서 h2 → h1)
    const front = () => p.eval(`document.querySelector('h1')?.textContent ?? ''`);
    const reveal = async () => {
      const t = await body(p);
      if (t.includes('답 확인')) await p.click('답 확인', 500);
      else if (t.includes('다 떠올렸어요')) await p.click('다 떠올렸어요', 500);
    };
    const [, total] = await status();
    const first = await front();
    await reveal();
    expect((await body(p)).includes('이따 한 번 더'), '8 처음 본 카드의 「다시 볼래요」 밑 글은 「이따 한 번 더」');
    await shot(p, '8-repeat-label');
    await p.click('다시 볼래요', 900);
    const [, after] = await status();
    expect(after === total + 1, `8 전체 장수에 다시 나올 장을 더한다 (${total} → ${after})`);
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = await body(p);
      if (t.includes('오늘 몫은 끝났어요')) break;
      const f = await front();
      seen.push(f);
      await reveal();
      if (f === first && seen.filter((x) => x === first).length === 1) {
        const labels = await body(p);
        const grades = await p.eval(`['다시 볼래요', '애매해요', '기억나요'].filter((t) => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === t))`);
        expect(grades.length === 0 && labels.includes('봤어요') && labels.includes('내일 다시 나와요'), `8 다시 나온 장은 평가 버튼 대신 「봤어요」 하나, 밑 글 「내일 다시 나와요」 (${grades.join(',')})`);
        const seenH = await p.eval(`Math.round([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '봤어요').getBoundingClientRect().height)`);
        expect(seenH >= 44, `8 「봤어요」 높이 ${seenH}px`);
        await shot(p, '8-repeat-again');
        await p.click('봤어요', 900);
      } else {
        await p.click('기억나요', 900);
      }
    }
    expect(seen.length === total && seen[seen.length - 1] === first, `8 그 복습 끝에 한 번 더 나왔다 (${seen.length}장째에 「${first}」)`);
    expect(seen.filter((x) => x === first).length === 1, '8 다시 나온 장은 한 번뿐');
    const saved = await stored(p);
    expect(saved.reviewSeen?.length === 1 && saved.reviewLog.length === total, `8 「다시 봄」은 reviewSeen에 한 번, 평가 기록은 처음 본 장수만 (${saved.reviewLog.length}/${total})`);
    await p.close();

    // 320: 세 버튼 밑 글이 한 줄에 들어간다
    const r = await browser.newPage({ width: 320, height: 568 });
    await seed(r, BASE, fixtureState({ autoplayVideo: false }));
    await r.goto(`${BASE}/#/review`, 1500);
    const t = await r.eval('document.body.innerText');
    await r.click(t.includes('답 확인') ? '답 확인' : '다 떠올렸어요', 500);
    const o = await r.overflow();
    const lines = await r.eval(`[...document.querySelectorAll('p, span')].filter((n) => n.textContent === '이따 한 번 더').map((n) => Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight)))`);
    expect(o.ok && lines.length === 1 && lines[0] === 1, `8 320×568 넘침 없음, 「이따 한 번 더」 한 줄 (${JSON.stringify(lines)} ${o.ok ? '' : JSON.stringify(o.offenders)})`);
    await r.screenshot(join(OUT, 'first-week-320-repeat.png'));
    // 320: 다시 나온 장(「봤어요」)
    await r.click('다시 볼래요', 900);
    for (let i = 0; i < 30; i++) {
      const t = await r.eval('document.body.innerText');
      if (t.includes('답 확인')) await r.click('답 확인', 500);
      else if (t.includes('다 떠올렸어요')) await r.click('다 떠올렸어요', 500);
      const now = await r.eval('document.body.innerText');
      if (now.includes('봤어요')) break;
      await r.click('기억나요', 700);
    }
    const o2 = await r.overflow();
    const h320 = await r.eval(`Math.round([...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '봤어요')?.getBoundingClientRect().height ?? 0)`);
    expect(o2.ok && h320 >= 44, `8 320×568 다시 나온 장 넘침 없음, 「봤어요」 ${h320}px`);
    await r.screenshot(join(OUT, 'first-week-320-repeat-again.png'));
    await r.close();
  }

  if (step('names')) {
    // ── 기술 찾아보기 2차 4(Z씨 범위 넓히기): 정리 화면 이름 아래 줄은 일본어 읽기만, 한자 없음 ──
    const HAN = /[぀-ヿ㐀-䶿一-鿿]/;
    const p = await fresh();
    await firstLog(p);
    await p.click('저장', 1000);
    await p.click('정리하기 · ', 1000);
    const head = await p.eval(`(() => { const h = document.querySelector('h1'); return h?.parentElement ? [...h.parentElement.children].map((n) => n.textContent.trim()) : []; })()`);
    expect(head.length === 3 && head[2] === '세오이나게' && !HAN.test((await body(p))), `정리 머리 줄 (${head.join(' / ')}), 화면에 한자 없음`);
    await shot(p, 'names-organize');
    await p.close();
    await narrow('names-organize', async (r) => {
      await firstLog(r);
      await r.click('저장', 1000);
      await r.click('정리하기 · ', 1000);
    });
  }

  if (step('existing')) {
    // ── 완료 확인 9: 기록이 이미 있는 데이터는 지금과 같은 화면(C단계) ──
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/`, 1500);
    const text = await body(p);
    expect(!text.includes('처음이에요'), '9 기존 사용자: 「처음이에요」 없음');
    expect(text.includes('대련 목표'), '9 기존 사용자: 대련 목표 카드 그대로(정리 전 기록이 있어도)');
    expect(!(await dock(p)).startsWith('첫 기록'), `9 기존 사용자 Dock 그대로 (${await dock(p)})`);
    expect(!('firstLogDate' in (await stored(p))), '9 기존 저장값에 새 키를 만들지 않는다');
    await shot(p, '9-existing');
    await p.close();
  }

  if (step('debug')) {
    // ── 완료 확인 6: 검증 데이터는 ?debug에서만 ──
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/settings`, 1500);
    expect(!(await body(p)).includes('검증 데이터'), '6 톱니 시트에 검증 데이터 없음');
    await p.goto(`${BASE}/?debug#/settings`, 1500);
    expect((await body(p)).includes('검증 데이터'), '6 ?debug면 검증 데이터');
    await p.close();
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
