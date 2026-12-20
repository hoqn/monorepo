#!/usr/bin/env node
/**
 * S씨 10차 써 보기(기술 찾아보기) 반영. 375×812로 찍고(docs/design-pass/lookup10-*.png) 320×568 넘침을 본다. 기대와 다르면 실패.
 *   node scripts/shoot-lookup10.mjs [주소] [compare|none|video|cards]
 * 실제 YouTube를 쓴다(video). iframe 안 <video> 시각을 읽으려고 확인용 브라우저는 웹 보안을 끈다.
 *
 * compare  안다리후리기 상세 「헷갈리는 기술」 아래 「다른 기술과 비교」 → 고르기 시트(오늘 기록한 기술 → 최근 본 기술) →
 *          밭다리후리기 → 나란히 보기(단계 나란히: 무너뜨리기·짓기·걸기, 영상 하나) · 같은 묶음 짝(안뒤축후리기)은 헷갈리는 기술 시트 · 뒤로 가면 상세
 * none     「모로떨어뜨리기」 검색: 비슷한 이름 · 「이름을 잘못 들었을 수도 있어요」 · 「사범님께 물을 것에 담기」 → 담김 · 되돌리기
 * video    안다리후리기: 칩 순서 「짓기 · 걸기 · 발 크게」, 도구 줄 끝 「↻ 반복」(320은 막대 줄 끝) · 단계 칸으로 내리면 영상이 위에 붙음(200×200 이상, 위에 덮은 것 없음) ·
 *          단계 옆 「영상에서 보기」 → 그 자리에 멈춤 · 반복 켜면 짓기~걸기 뒤 1.5초를 0.5배로 되풀이, 끄면 그대로 돎
 * cards    저장된 옛 「순서」 카드(「…를 4단계로」)가 복습에서 「단계」 꼬리표 · 가이드 단계 수·순서(무너뜨리기 먼저)로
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
const browser = await launch({ args: ['--disable-web-security', '--disable-site-isolation-trials', '--user-data-dir=/tmp/judo-lookup10'] });
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const SIZE = { width: 375, height: 812 };
const SMALL = { width: 320, height: 568 };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TODAY = iso(new Date());

/** 오늘 안다리후리기·밭다리후리기를 기록했고, 최근 업어치기·안뒤축후리기를 봤다 */
function state({ autoplayVideo = false } = {}) {
  const s = fixtureState({ autoplayVideo });
  s.sessions.push({ id: 's-today', date: TODAY, techniqueIds: ['o-uchi-gari', 'o-soto-gari'], unknownNotes: [] });
  s.recentViews = ['seoi-nage', 'ko-uchi-gari', 'o-soto-gari'];
  return s;
}
const sheetText = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].map((d) => d.innerText).join('\\n')`);
const body = (p) => p.eval('document.body.innerText');
const scroller = `[...document.querySelectorAll('.astryx-layout-content')].filter((e) => e.clientHeight > 0 && e.closest('[role="dialog"]') === null).at(-1)`;
async function clickInSheet(p, label, waitMs = 900) {
  const ok = await p.eval(`(() => {
    const ds = [...document.querySelectorAll('dialog[open]')];
    const d = ds[ds.length - 1];
    const want = ${JSON.stringify(label)};
    const all = d ? [...d.querySelectorAll('button, a, [role="button"], li')] : [];
    const b = all.find((n) => (n.getAttribute('aria-label') ?? '').trim() === want) ?? all.find((n) => n.textContent.trim() === want)
      ?? all.find((n) => n.textContent.trim().startsWith(want));
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    b.click();
    return true;
  })()`);
  if (!ok) throw new Error(`시트에서 못 찾았어요: ${label}\n${await sheetText(p)}`);
  await sleep(waitMs);
}
async function overflow320(label, hash, prepare) {
  const p = await browser.newPage(SMALL);
  await seed(p, BASE, state());
  await p.goto(`${BASE}/#${hash}`, 1500);
  if (prepare !== undefined) await prepare(p);
  const o = await p.overflow();
  expect(o.ok, `320 넘침 없음: ${label} ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `lookup10-320-${label}.png`));
  await p.close?.();
}
const typeSearch = (p, text) =>
  p.eval(`(() => { const el = document.querySelector('input[type="search"], input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

try {
  if (ONLY === undefined || ONLY === 'compare') {
    console.log('── 1 내가 고른 두 기술 나란히 보기');
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, state());
    await p.goto(`${BASE}/#/tech/o-uchi-gari`, 1500);
    await p.scrollTo('헷갈리는 기술');
    await p.eval(`(() => { const el = ${scroller}; el.scrollTop -= 120; return true; })()`);
    await sleep(300);
    const t = await body(p);
    expect(t.includes('헷갈리는 기술') && t.includes('다른 기술과 비교'), '상세에 「헷갈리는 기술」과 그 아래 「다른 기술과 비교」');
    expect(t.indexOf('헷갈리는 기술') < t.indexOf('다른 기술과 비교'), '「다른 기술과 비교」가 아래');
    await p.screenshot(join(OUT, 'lookup10-1-detail-rows.png'));
    await p.click('다른 기술과 비교', 900);
    const pick = await sheetText(p);
    expect((await p.eval('location.hash')) === '#/tech/o-uchi-gari/pick', '고르기 시트 주소 #/tech/o-uchi-gari/pick');
    const iToday = pick.indexOf('오늘 기록한 기술');
    const iRecent = pick.indexOf('최근 본 기술');
    expect(iToday >= 0 && iRecent > iToday, '시트 위에 오늘 기록한 기술 → 최근 본 기술');
    expect(pick.slice(iToday, iRecent).includes('밭다리후리기') && !pick.slice(iToday, iRecent).includes('안다리후리기'), '오늘 기록한 기술에 밭다리후리기(자기 자신 빼고)');
    expect(pick.slice(iRecent).includes('업어치기') && !pick.slice(iRecent).includes('밭다리후리기'), '최근 본 기술: 업어치기(오늘 기록한 것과 겹치지 않게)');
    await p.screenshot(join(OUT, 'lookup10-2-pick.png'));
    await clickInSheet(p, '밭다리후리기', 1500);
    expect((await p.eval('location.hash')) === '#/tech/o-uchi-gari/vs/o-soto-gari', '나란히 보기 주소 #/tech/o-uchi-gari/vs/o-soto-gari');
    const pair = await sheetText(p);
    expect(pair.includes('나란히 보기') && pair.includes('단계 나란히'), '기본 비교: 「나란히 보기」·「단계 나란히」');
    const stages = ['무너뜨리기', '짓기', '걸기'].map((s) => pair.indexOf(s, pair.indexOf('단계 나란히')));
    expect(stages.every((i, k) => i > 0 && (k === 0 || i > stages[k - 1])), '무너뜨리기 → 짓기 → 걸기 순서');
    expect(pair.includes('안다리후리기와 밭다리후리기는 어떻게 달라요?'), '짝 질문 「안다리후리기와 밭다리후리기는 어떻게 달라요?」');
    expect((await p.eval(`document.querySelectorAll('dialog[open] [data-video-stage]').length`)) === 1, '영상은 하나(고르는 칩으로 바꿈)');
    await p.screenshot(join(OUT, 'lookup10-3-pair.png'));
    await p.eval(`(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); const s = [...d.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 10 && getComputedStyle(n).overflowY !== 'visible'); if (s) s.scrollTop = 420; return true; })()`);
    await sleep(400);
    await p.screenshot(join(OUT, 'lookup10-3-pair-steps.png'));
    await p.eval('history.back()');
    await sleep(900);
    expect((await p.eval('location.hash')) === '#/tech/o-uchi-gari', '뒤로 가면 상세(고르기 시트는 남지 않음)');
    // 같은 묶음 짝: 헷갈리는 기술 시트로(그 기술이 골린 채)
    await p.goto(`${BASE}/#/tech/o-uchi-gari/vs/ko-uchi-gari`, 1800);
    const same = await sheetText(p);
    expect(same.includes('헷갈리는 기술') && same.includes('무엇이 다른지'), '같은 묶음 짝(안뒤축후리기)은 헷갈리는 기술 시트');
    expect(
      await p.eval(`[...document.querySelectorAll('dialog[open] [aria-label="비교할 기술"] button')].find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent.trim().startsWith('안뒤축후리기')`),
      '고른 기술(안뒤축후리기)이 골린 채',
    );
    // 고르기 시트에서 찾기
    await p.goto(`${BASE}/#/tech/o-uchi-gari/pick`, 1500);
    await p.eval(`(() => { const el = document.querySelector('dialog[open] input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '허벅'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(500);
    expect((await sheetText(p)).includes('허벅다리걸기'), '찾기 「허벅」 → 허벅다리걸기');
    await p.screenshot(join(OUT, 'lookup10-2b-pick-search.png'));
    await overflow320('pick', '/tech/o-uchi-gari/pick');
    await overflow320('pair', '/tech/o-uchi-gari/vs/o-soto-gari');
  }

  if (ONLY === undefined || ONLY === 'none') {
    console.log('── 2 검색 결과 없음');
    const p = await browser.newPage(SIZE);
    const s = state();
    s.questions = [];
    await seed(p, BASE, s);
    await p.goto(`${BASE}/#/tech`, 1200);
    await typeSearch(p, '모로떨어뜨리기');
    await sleep(600);
    const t = await body(p);
    expect(t.includes('이름을 잘못 들었을 수도 있어요'), '「이름을 잘못 들었을 수도 있어요」 한 줄');
    expect(t.includes('비슷한 이름') && t.includes('옆으로떨어뜨리기'), '비슷한 이름: 옆으로떨어뜨리기 …');
    expect(t.includes('「모로떨어뜨리기」가 뭔지 여쭤보기'), '질문 「「모로떨어뜨리기」가 뭔지 여쭤보기」');
    await p.screenshot(join(OUT, 'lookup10-4-none.png'));
    await p.click('사범님께 물을 것에 담기', 700);
    const saved = await p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2')).questions`);
    expect(saved.length === 1 && saved[0].text === '「모로떨어뜨리기」가 뭔지 여쭤보기' && saved[0].techniqueId === undefined, '기술 없이 담김');
    const t2 = await body(p);
    expect(t2.includes('물을 것에 있어요') && t2.includes('되돌리기'), '담김 표시 + 되돌리기');
    await p.screenshot(join(OUT, 'lookup10-4b-none-added.png'));
    await p.click('되돌리기', 700);
    const after = await p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2')).questions`);
    expect(after.length === 0, '되돌리기 → 질문 빠짐');
    await overflow320('none', '/tech', async (q) => {
      await typeSearch(q, '모로떨어뜨리기');
      await sleep(600);
    });
  }

  if (ONLY === undefined || ONLY === 'video') {
    console.log('── 3·4·5 영상: 칩 순서·이름, 붙는 영상, 영상에서 보기, 구간 반복');
    const p = await browser.newPage(SIZE);
    await seed(p, BASE, state({ autoplayVideo: true }));
    await p.goto(`${BASE}/#/tech/o-uchi-gari`, 1500);
    const chips = `[...document.querySelectorAll('[role="group"][aria-label="바로 가기"] button')]`;
    for (let i = 0; i < 60 && !(await p.eval(`${chips}.length > 0`)); i += 1) await sleep(100);
    const labels = await p.eval(`${chips}.map((b) => b.textContent.trim())`);
    expect(JSON.stringify(labels) === JSON.stringify(['짓기', '걸기', '발 크게']), `칩 줄 ${labels.join(' · ')}`);
    // 「↻ 반복」은 도구 줄 오른쪽 끝(360 이상), 접근성 이름 「짓기에서 걸기까지 반복」. 칩·도구 줄은 한 줄
    const toolsLast = await p.eval(`(() => { const bs = [...document.querySelectorAll('[aria-label="영상 도구"] button')]; const b = bs.at(-1); return { text: b.textContent.trim(), name: b.getAttribute('aria-label'), rows: new Set(bs.map((x) => Math.round(x.getBoundingClientRect().top))).size }; })()`);
    expect(toolsLast.text === '↻ 반복' && toolsLast.name === '짓기에서 걸기까지 반복' && toolsLast.rows === 1, `도구 줄 끝 「↻ 반복」(${JSON.stringify(toolsLast)})`);
    const chipRows = await p.eval(`new Set(${chips}.map((b) => Math.round(b.getBoundingClientRect().top))).size`);
    expect(chipRows === 1, `칩 줄 한 줄(${chipRows})`);
    // 영상이 나올 때까지(덮개가 걷히고 ±0.2초가 풀린다)
    for (let i = 0; i < 120 && (await p.eval(`document.querySelector('[aria-label="0.2초 앞으로"]')?.disabled !== false`)); i += 1) await sleep(250);
    await p.screenshot(join(OUT, 'lookup10-5-chips.png'));
    // 단계 칸으로
    await p.scrollTo('단계');
    await sleep(800);
    const geo = await p.eval(`(() => {
      const head = document.querySelector('[data-video-sticky]');
      const stage = document.querySelector('[data-video-stage]');
      const sc = ${scroller};
      const r = stage.getBoundingClientRect();
      const top = sc.getBoundingClientRect().top;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { on: head.dataset.videoSticky, stageTop: Math.round(r.top - top), w: Math.round(r.width), h: Math.round(r.height), clear: stage.contains(hit) };
    })()`);
    expect(geo.on === 'on' && geo.stageTop >= 14 && geo.stageTop <= 18, `단계 칸에서 영상이 위에 붙음(${JSON.stringify(geo)})`);
    expect(geo.w >= 200 && geo.h >= 200, `플레이어 200×200 이상(${geo.w}×${geo.h})`);
    expect(geo.clear, '플레이어 가운데 위에 덮은 것 없음');
    await p.screenshot(join(OUT, 'lookup10-6-sticky.png'));
    // 붙은 영상 바로 아래에서 단계가 읽히게(단계 머리말이 영상 덩어리 아래)
    await p.eval(`(() => { const h = document.querySelector('[data-video-sticky]').getBoundingClientRect().height; ${scroller}.scrollTop -= h; return true; })()`);
    await sleep(500);
    const steps = await body(p);
    expect(steps.includes('영상에서 보기'), '단계 옆 「영상에서 보기」');
    await p.screenshot(join(OUT, 'lookup10-6b-steps-under-video.png'));
    // 영상에서 보기(걸기)
    await p.click('걸기 영상에서 보기', 3500);
    const at = await p.eval(`Number(document.querySelector('[role="slider"]').getAttribute('aria-valuenow'))`);
    const pressed = await p.eval(`${chips}.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim())`);
    expect(Math.abs(at - 15.75) < 0.6 && pressed.includes('걸기'), `「영상에서 보기」 → 걸기 자리(${at}초)에 멈춤, 칩 「걸기」 눌림`);
    await p.screenshot(join(OUT, 'lookup10-7-show-in-video.png'));
    // 구간 반복
    await p.eval(`(() => { document.querySelector('[aria-label="짓기에서 걸기까지 반복"]').click(); return true; })()`);
    const samples = [];
    for (let i = 0; i < 40; i += 1) {
      await sleep(250);
      samples.push(await p.eval(`(() => { try { const v = document.querySelector('iframe').contentDocument.querySelector('video'); return { t: Math.round(v.currentTime * 100) / 100, r: v.playbackRate }; } catch (e) { return null; } })()`));
    }
    const ts = samples.filter((x) => x !== null).map((x) => x.t);
    console.log('       반복 중 시각', ts.join(' '));
    const inRange = ts.filter((t) => t >= 14.4 && t <= 17.5).length;
    const wrapped = ts.some((t, i) => i > 0 && t < ts[i - 1] - 0.5);
    expect(ts.length > 0 && inRange / ts.length > 0.85 && wrapped, '짓기(15초)~걸기 뒤 1.5초(17.25초) 안에서 되풀이');
    expect(samples.filter((x) => x !== null).every((x) => x.r === 0.5), '0.5배');
    await p.screenshot(join(OUT, 'lookup10-8-repeat.png'));
    await p.eval(`(() => { document.querySelector('[aria-label="짓기에서 걸기까지 반복"]').click(); return true; })()`);
    await sleep(4000);
    const off = await p.eval(`(() => { const v = document.querySelector('iframe').contentDocument.querySelector('video'); return { t: v.currentTime, paused: v.paused, r: v.playbackRate }; })()`);
    expect(!off.paused && off.t > 17.5, `끄면 그대로 이어 돎(${off.t.toFixed(1)}초, ${off.r}배)`);
    // 위로 올리면 붙은 표시가 풀린다
    await p.eval(`(() => { ${scroller}.scrollTop = 0; return true; })()`);
    await sleep(600);
    expect((await p.eval(`document.querySelector('[data-video-sticky]').dataset.videoSticky`)) === 'off', '맨 위로 올리면 붙지 않음');
    await overflow320('sticky', '/tech/o-uchi-gari', async (q) => {
      // 360 미만: 「↻ 반복」은 막대 줄 오른쪽 끝, 칩·도구 줄은 한 줄
      const narrow = await q.eval(`(() => { const b = document.querySelector('[aria-label="짓기에서 걸기까지 반복"]'); const s = document.querySelector('[role="slider"]'); const rows = (l) => new Set([...document.querySelectorAll('[aria-label="' + l + '"] button')].map((x) => Math.round(x.getBoundingClientRect().top))).size; return { inTools: b.closest('[aria-label="영상 도구"]') !== null, sameRow: Math.abs(b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2 - (s.getBoundingClientRect().top + s.getBoundingClientRect().height / 2)) < 12, chips: rows('바로 가기'), tools: rows('영상 도구'), right: Math.round(b.getBoundingClientRect().right) }; })()`);
      expect(!narrow.inTools && narrow.sameRow && narrow.chips === 1 && narrow.tools === 1 && narrow.right <= 304, `320: 「↻ 반복」은 막대 줄 끝, 칩·도구 줄 한 줄(${JSON.stringify(narrow)})`);
      await q.scrollTo('단계');
      await sleep(800);
    });
  }

  if (ONLY === undefined || ONLY === 'cards') {
    console.log('── 6 단계 카드');
    const p = await browser.newPage(SIZE);
    const s = state();
    s.cards = [
      { id: 'c-old', type: '순서', techniqueId: 'o-uchi-gari', front: '안다리후리기를 4단계로 떠올려 보세요', step: 1, dueDate: TODAY, organizedAt: TODAY },
    ];
    s.reviewProgress = null;
    await seed(p, BASE, s);
    await p.goto(`${BASE}/#/review`, 1500);
    let t = await body(p);
    for (let i = 0; i < 10 && !t.includes('안다리후리기를'); i += 1) {
      // 기본 카드가 앞이면 넘긴다
      await p.click('답 확인', 400).catch(() => {});
      await p.click('알았어요', 600).catch(() => {});
      t = await body(p);
    }
    expect(t.includes('안다리후리기를 3단계로 떠올려 보세요'), '옛 카드 앞면이 가이드 단계 수(3단계)로');
    expect(t.includes('단계') && !/^순서$/m.test(t), '꼬리표 「단계」');
    await p.click('답 확인', 700);
    const back = await body(p);
    const i0 = back.indexOf('무너뜨리기');
    expect(i0 > 0 && back.indexOf('짓기') > i0 && back.indexOf('걸기') > back.indexOf('짓기'), '뒷면: 무너뜨리기 → 짓기 → 걸기');
    await p.screenshot(join(OUT, 'lookup10-9-step-card.png'));
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
