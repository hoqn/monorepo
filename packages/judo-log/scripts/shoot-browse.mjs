#!/usr/bin/env node
/**
 * 스펙 7 「기술 찾아보기」 화면 확인. 375×812로 찍고 넘침은 320×568에서도 본다.
 *
 *   node scripts/shoot-browse.mjs [기준 주소] [부분 …]   # docs/design-pass/browse-*.png
 *   부분: way(가는 길) · explain(설명) · video(영상 도구) · compare(헷갈리는 기술) · scenes(영상 막대·바로 가기·장면 이름, 스펙 9) · terms(본문 낱말) · names(이름 줄·카드 한자) · back(뒤로 단추·펼친 섹션) · basics(기초 이름 줄). 비우면 전부
 *
 * 기대와 다르면 실패로 끝난다(완료 확인 1~10 중 화면으로 볼 수 있는 것).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { smallTargets } from './small-targets.mjs';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const PARTS = new Set(process.argv.slice(3));
const want = (part) => PARTS.size === 0 || PARTS.has(part);
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
/** 비교 시트의 「무엇이 다른지」 첫 문장 아래 끝과 시트가 보이는 영역(스크롤하지 않고) */
const firstDiffInView = (p) =>
  p.eval(`(() => {
    const sheet = document.querySelector('.astryx-bottom-sheet');
    const label = [...sheet.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent.trim() === '무엇이 다른지');
    const first = label?.parentElement?.children[1]?.querySelector('*') ?? label?.parentElement?.children[1];
    const r = first?.getBoundingClientRect();
    const box = sheet.getBoundingClientRect();
    const visibleBottom = Math.min(box.bottom, innerHeight);
    return { firstTop: Math.round(r?.top ?? -1), firstBottom: Math.round(r?.bottom ?? -1), sheetTop: Math.round(box.top), visibleBottom: Math.round(visibleBottom), visibleHeight: Math.round(visibleBottom - Math.max(box.top, 0)), ok: r !== undefined && r.bottom <= visibleBottom };
  })()`);
/** 비교 시트 안 고르기·영상(또는 「아직 영상이 없어요」 자리)·「무엇이 다른지」 위 끝 */
const ORDER = `(() => {
  const sheet = document.querySelector('.astryx-bottom-sheet');
  const leaf = (re) => [...sheet.querySelectorAll('*')].find((x) => x.children.length === 0 && re.test(x.textContent.trim()));
  const stage = sheet.querySelector('[data-video-stage]') ?? leaf(/아직 영상이 없어요$/);
  return { pick: sheet.querySelector('[aria-label="비교할 기술"]')?.getBoundingClientRect().top ?? null, stage: stage?.getBoundingClientRect().top ?? null, diff: leaf(/^무엇이 다른지$/)?.getBoundingClientRect().top ?? null };
})()`;
const body = (p) => p.eval('document.body.innerText');
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
const shot = (p, name) => p.screenshot(join(OUT, `browse-${name}.png`));

async function type(p, selector, text) {
  await p.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(400);
}

/** 375×812(또는 주어진 크기)로 상태를 넣고 연다. 영상은 자동 재생을 끈다(YouTube를 기다리지 않게) */
async function open(hash, { state = fixtureState({ autoplayVideo: false }), width = 375, height = 812 } = {}) {
  const p = await browser.newPage({ width, height });
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}

async function narrow(hash, act, label, state) {
  const p = await open(hash, { width: 320, height: 568, state });
  await act(p);
  const o = await p.overflow();
  expect(o.ok, `320×568 ${label} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.offenders)}`);
  await p.screenshot(join(OUT, `browse-320-${label}.png`));
  await p.close();
}

try {
  // ── 1. 가는 길 ──
  if (want('way')) {
    const p = await open('#/tech');
    let text = await body(p);
    expect(!text.includes('최근 본 기술'), '처음에는 「최근 본 기술」 줄이 없다');
    const placeholder = await p.eval(`document.querySelector('input[aria-label="기술 검색"], input[placeholder]')?.placeholder`);
    expect(placeholder === '기술·용어 찾기', `검색 입력칸 문구 「${placeholder}」`);
    const hasIcon = await p.eval(`!!document.querySelector('input[placeholder="기술·용어 찾기"]')?.parentElement?.querySelector('svg')`);
    expect(hasIcon, '검색 입력칸에 돋보기');
    for (const id of ['seoi-nage', 'o-soto-gari', 'o-uchi-gari', 'kesa-gatame', 'uchi-mata']) await p.hash(`#/tech/${id}`, 500);
    await p.hash('#/tech', 600);
    text = await body(p);
    // 스펙 10 2-3부터 칩이 아니라 목록과 같은 카드 줄(제목 h3). 줄마다 첫 줄이 기술 이름
    const chips = await p.eval(`(() => { const h = [...document.querySelectorAll('h1, h2, h3, h4')].find((n) => n.textContent === '최근 본 기술'); return h ? [...h.parentElement.querySelectorAll('li')].filter((li) => li.querySelector('button') !== null).map((li) => li.innerText.trim().split('\\n')[0].trim()) : []; })()`);
    expect(JSON.stringify(chips) === JSON.stringify(['허벅다리걸기', '곁누르기', '안다리후리기', '밭다리후리기']), `최근 본 기술 최근 순 4개 (${chips.join(', ')})`);
    expect(JSON.stringify((await stored(p)).recentViews) === JSON.stringify(['uchi-mata', 'kesa-gatame', 'o-uchi-gari', 'o-soto-gari', 'seoi-nage']), '저장값 recentViews 최근이 앞');
    await shot(p, 'recent');
    await p.click('밭다리후리기', 900);
    expect((await p.eval('location.hash')) === '#/tech/o-soto-gari', '칩을 누르면 상세(탭 2)');
    await p.close();

    // 복습 카드에서
    const reviewState = {
      ...fixtureState({ autoplayVideo: false }),
      cards: [
        { id: 'c-osoto', techniqueId: 'o-soto-gari', type: '내 메모', front: '밭다리후리기에서 뭐가 중요했어요?', back: '오금으로 오금을', step: 1, dueDate: '2000-01-01', memoDate: '2000-01-01' },
        { id: 'c-seoi', techniqueId: 'seoi-nage', type: '내 메모', front: '업어치기에서 뭐가 중요했어요?', back: '등을 붙여요', step: 1, dueDate: '2000-01-01', memoDate: '2000-01-01' },
      ],
      plans: [],
    };
    const r = await open('#/review', { state: reviewState });
    expect(!(await body(r)).includes('영상과 설명 보기'), '답을 열기 전에는 「영상과 설명 보기」가 없다');
    await r.click('답 확인', 600);
    expect((await body(r)).includes('밭다리후리기 영상과 설명 보기'), '답을 연 뒤 「밭다리후리기 영상과 설명 보기」');
    await shot(r, 'review-link');
    await r.click('밭다리후리기 영상과 설명 보기', 900);
    expect((await r.eval('location.hash')) === '#/tech/o-soto-gari', '복습 카드에서 상세로(탭 1)');
    expect((await body(r)).includes('복습'), '상세 위 뒤로 가기 이름 「복습」');
    await shot(r, 'review-detail');
    await r.click('복습', 900);
    const back = await body(r);
    expect((await r.eval('location.hash')) === '#/review', '뒤로 가면 복습');
    expect(back.includes('밭다리후리기에서 뭐가 중요했어요?') && back.includes('오금으로 오금을') && back.includes('기억나요'), '같은 카드, 답이 열린 채');
    await r.close();
    await narrow('#/review', async (q) => { await q.click('답 확인', 500); }, 'review-link', reviewState);

    // 정리에서
    const organizeState = {
      ...fixtureState({ autoplayVideo: false }),
      sessions: [{ id: 's-o', date: '2026-12-01', techniqueIds: ['seoi-nage'], unknownNotes: [] }],
    };
    const o = await open('#/organize', { state: organizeState });
    await type(o, 'textarea', '등을 붙여요');
    await o.click('다 적었으면 표준 설명과 맞춰 보기', 600);
    expect((await body(o)).includes('영상과 설명 보기'), '정리의 표준 설명 자리에 「영상과 설명 보기」');
    await shot(o, 'organize-link');
    await o.click('영상과 설명 보기', 900);
    expect((await o.eval('location.hash')).startsWith('#/tech/'), '정리에서 상세로');
    await o.click('정리', 900);
    const draft = await o.eval(`document.querySelector('textarea')?.value`);
    expect(draft === '등을 붙여요', `돌아오면 쓰던 글이 남아 있다 (${draft})`);
    await o.close();
  }

  // ── 2. 설명 ──
  if (want('explain')) {
    // 업어치기 첫 화면: 영상과 한 줄이 함께(7-2). 자동 재생을 켜 실제 플레이어 높이로
    const p = await open('#/tech/seoi-nage', { state: fixtureState({ autoplayVideo: true }) });
    await sleep(1500);
    const glanceLine = '몸을 돌려 등을 붙이고, 업은 채 오른어깨 너머로 던지는 손기술';
    const box = await p.eval(`(() => {
      const t = [...document.querySelectorAll('span,p')].find((n) => n.textContent.trim() === ${JSON.stringify(glanceLine)});
      const v = document.querySelector('iframe, [aria-label$="시연 영상"]');
      return { glance: t ? t.getBoundingClientRect().bottom : null, video: v ? v.getBoundingClientRect().top : null, vh: innerHeight };
    })()`);
    expect(box.glance !== null && box.glance <= box.vh && box.video !== null && box.video >= 0, `375×812 첫 화면에 영상과 한 줄이 함께 (영상 위 ${Math.round(box.video)}, 한 줄 아래 ${Math.round(box.glance)} / ${box.vh})`);
    await shot(p, 'seoi-first');
    let text = await body(p);
    expect(text.includes('핵심 감각') && text.includes('쓰리테 위팔은 어깨 높이'), '한눈에 카드에 핵심 감각');
    const tabs = await p.eval(`[...document.querySelectorAll('nav button')].map((n) => n.innerText.trim()).filter((t) => ['자세히', '내 메모', '이력', '가이드', '표준'].includes(t))`);
    expect(JSON.stringify(tabs) === JSON.stringify(['자세히', '내 메모', '이력']), `탭 「자세히 | 내 메모 | 이력」 (${tabs.join(' | ')})`);
    const chips = await p.eval(`(() => { const l = [...document.querySelectorAll('span')].find((n) => n.textContent.trim() === '낱말 풀이'); return l ? [...l.parentElement.parentElement.querySelectorAll('button')].map((b) => b.textContent.trim()) : []; })()`);
    expect(chips.includes('자연본체') && !chips.includes('시작') && chips.length <= 4, `낱말 풀이 칩 (${chips.join(', ')})`);
    await p.click('자연본체', 900);
    text = await body(p);
    expect(!text.includes('글에서는 「자연본체」') && text.includes('자연체 가운데 두 발을 나란히 하고 바로 선 기본 자세'), '「자연본체」 → 자연본체 풀이 시트(자연체와 따로, 2026-12-15)');
    expect(!text.includes('기본자세입니다'), '풀이 시트 뜻이 해요체');
    await shot(p, 'term-sheet');
    await p.eval(`(document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await sleep(600);
    // 화면에 기술 ID·괄호 속 한자가 없다(자세히 탭의 모든 칸을 펼쳐서)
    // 출처 전체(원 제목을 그대로 보이는 곳)는 빼고 펼친다
    await p.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].filter((b) => !b.textContent.trim().startsWith('출처 전체')).forEach((b) => b.click())`);
    await sleep(800);
    // 출처 전체 목록의 원 제목(작은 글씨 한 줄)은 원문 그대로라 빼고 본다
    text = await body(p);
    expect(!/ippon-seoi-nage|seoi-otoshi/.test(text), '화면에 기술 ID 없음');
    expect(!/\([^)]*[\u3040-\u30ff\u4e00-\u9fff][^)]*\)/.test(text), '화면에 괄호 속 한자·가나 없음 ' + (text.match(/\([^)]*[\u3040-\u30ff\u4e00-\u9fff][^)]*\)/) ?? [''])[0]);
    await shot(p, 'seoi-detail-open');
    await p.click('출처 전체', 700);
    const sourceRows = await p.eval(`[...document.querySelectorAll('a[target="_blank"]')].filter((a) => a.getBoundingClientRect().height > 0).map((a) => a.textContent.replace('(새 탭에서 열림)', '').trim())`);
    const long = sourceRows.filter((t) => t.length > 20);
    expect(long.length === 0 && sourceRows.some((t) => t.includes('강도관')), `출처 줄 제목은 짧은 이름 ${long.length ? JSON.stringify(long) : ''}`);
    await p.scrollTo('출처 전체', 400);
    await shot(p, 'seoi-sources');
    const { small } = await smallTargets(p);
    expect(small.length === 0, `업어치기 상세 누르는 것 44px 이상 ${small.length ? JSON.stringify(small.slice(0, 6)) : ''}`);
    await p.close();

    // 밭다리후리기: 안전 한 줄이 한눈에 카드 바로 아래
    const o = await open('#/tech/o-soto-gari');
    await sleep(800);
    const order = await o.eval(`(() => {
      const top = (txt) => { const n = [...document.querySelectorAll('body *')].filter((x) => x.children.length === 0 || x.innerText?.trim() === txt).find((x) => x.textContent.trim() === txt); return n ? n.getBoundingClientRect().top : null; };
      return { glance: top('내 오른다리로 상대 오른다리를 바깥에서 후려 뒤로 넘기는 발기술'), safety: top('받는 쪽 안전부터 봐요'), tabs: [...document.querySelectorAll('nav button')].find((b) => b.innerText.trim() === '자세히')?.getBoundingClientRect().top ?? null };
    })()`);
    expect(order.glance !== null && order.safety !== null && order.glance < order.safety && order.safety < order.tabs, `밭다리후리기: 한 줄 → 안전 한 줄 → 탭 (${JSON.stringify(order)})`);
    await shot(o, 'osoto-safety');
    await o.close();

    // 가이드 없는 기술: 설명 첫 문장이 한 줄, 자세히 탭에 설명
    // 어깨로메치기는 가이드가 생겨(#60) 띄어치기로 바꿨다
    const n = await open('#/tech/uki-otoshi');
    text = await body(n);
    expect(text.includes('중심만으로 앞으로 떨어뜨리는 기술이에요') && text.includes('자세히'), '가이드 없는 기술: 한 줄(설명 첫 문장, 해요체)과 자세히 탭');
    await shot(n, 'uki-otoshi');
    await n.close();

    await narrow('#/tech/seoi-nage', async () => { await sleep(800); }, 'seoi');
    await narrow('#/tech/o-soto-gari', async () => { await sleep(800); }, 'osoto');
  }

  // ── 3. 영상 도구(실제 YouTube) ──
  if (want('video')) {
    const PROBE = `(() => { try { const x = YT.get(document.querySelector('[data-video-stage] iframe').id); return { t: x.getCurrentTime(), state: x.getPlayerState(), rate: x.getPlaybackRate() }; } catch { return null; } })()`;
    const until = async (p, ok, ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const v = await p.eval(PROBE);
        if (v !== null && ok(v)) return v;
        await sleep(100);
      }
      return null;
    };
    const p = await open('#/tech/seoi-nage', { state: fixtureState({ autoplayVideo: true }) });
    let text = await body(p);
    expect(!text.includes('인트로 건너뛰기'), '영상 아래에 「인트로 건너뛰기」가 없다');
    const playing = await until(p, (v) => v.state === 1, 30000);
    expect(playing !== null, '자동 재생 시작');
    await sleep(5000); // 덮개가 걷힌 뒤
    await p.click('0.5배', 800);
    let v = await p.eval(PROBE);
    expect(v?.rate === 0.5, `0.5배를 누르면 재생 속도 0.5 (${v?.rate})`);
    const pressed = await p.eval(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '0.5배')?.getAttribute('aria-pressed')`);
    expect(pressed === 'true', '0.5배 aria-pressed');
    await shot(p, 'video-half');
    // 다른 기술에서도 유지
    await p.hash('#/tech/o-uchi-gari', 1000);
    const other = await until(p, (x) => x.state === 1, 30000);
    await sleep(5200);
    v = await p.eval(PROBE);
    expect(other !== null && v?.rate === 0.5, `다른 기술(안다리후리기)에서도 0.5배 유지 (${v?.rate})`);
    // 멈춤 → ‹ › → 0.2초씩
    await p.click('멈춤', 1500);
    text = await body(p);
    const hasStep = await p.eval(`['0.2초 뒤로', '0.2초 앞으로'].every((l) => [...document.querySelectorAll('button')].some((b) => b.getAttribute('aria-label') === l))`);
    // 「↻ 반복」이 있는 영상은 도구 줄의 재생·소리가 아이콘만이라(10차 써 보기 6) 이름(aria-label)으로 본다
    const hasPlay = await p.eval(`[...document.querySelectorAll('[aria-label="영상 도구"] button')].some((b) => b.getAttribute('aria-label') === '재생' || b.textContent.trim() === '재생')`);
    expect(hasStep && hasPlay, '멈추면 ‹ ›와 「재생」');
    const before = (await p.eval(PROBE))?.t ?? 0;
    await p.click('0.2초 앞으로', 700);
    await p.click('0.2초 앞으로', 700);
    const after = (await p.eval(PROBE))?.t ?? 0;
    const paused = (await p.eval(PROBE))?.state;
    expect(Math.abs(after - before - 0.4) < 0.12 && paused !== 1, `‹ › 두 번 앞으로 = 0.4초, 멈춘 채 (${before.toFixed(2)} → ${after.toFixed(2)}, 상태 ${paused})`);
    await p.click('0.2초 뒤로', 700);
    const back = (await p.eval(PROBE))?.t ?? 0;
    expect(Math.abs(after - back - 0.2) < 0.12, `0.2초 뒤로 (${after.toFixed(2)} → ${back.toFixed(2)})`);
    const coverOpacity = await p.eval(`Number(getComputedStyle(document.querySelector('[data-video-stage] img').parentElement).opacity)`);
    expect(coverOpacity < 0.5, `한 칸씩 볼 때 덮개가 걷혀 프레임이 보인다 (opacity ${coverOpacity})`);
    await sleep(400);
    await shot(p, 'video-step');
    const { small } = await smallTargets(p);
    expect(small.length === 0, `영상 도구 44px 이상 ${small.length ? JSON.stringify(small) : ''}`);
    await p.click('재생', 1200);
    v = await until(p, (x) => x.state === 1, 5000);
    expect(v !== null, '「재생」으로 이어서 튼다');
    // 톱니 시트에 인트로 건너뛰기
    await p.hash('#/settings', 900);
    text = await body(p);
    expect(text.includes('인트로 건너뛰기') && text.includes('영상 자동 재생'), '톱니 시트 「영상」에 인트로 건너뛰기');
    await p.scrollTo('영상', 400);
    await shot(p, 'settings-video');
    await p.close();
    await narrow('#/tech/seoi-nage', async (q) => {
      await sleep(9000);
      await q.click('멈춤', 1200);
    }, 'video-paused', fixtureState({ autoplayVideo: true }));
  }

  // ── 2차 3. 자세히 본문의 낱말: 항목마다 처음 나온 곳만 점선 밑줄 단추(3차 써 보기 Z씨 결정 7, 2026-12-15. 그 전엔 섹션마다) ──
  if (want('terms')) {
    const p = await open('#/tech/seoi-nage');
    await sleep(1200);
    await p.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].filter((b) => !b.textContent.trim().startsWith('출처 전체') && !b.closest('[role="alert"], .astryx-banner')).forEach((b) => b.click())`);
    await sleep(900);
    const marks = await p.eval(`(() => {
      const all = [...document.querySelectorAll('button[data-term]')].filter((b) => b.getBoundingClientRect().height > 0);
      // 항목(lib/guide-items.ts): 한 항목의 글(TermText)은 같은 칸에 나란히 있다 — 점·단계 줄, 핵심 감각 카드, 제목+본문 묶음.
      // 연습의 안전 한 줄만 아이콘과 함께 한 겹 더 싸여 있어 그 바깥을 항목으로 본다.
      const boxes = [];
      const itemOf = (b) => {
        let box = b.parentElement.parentElement;
        const head = box.firstElementChild;
        if (head !== null && (head.matches('svg') || head.querySelector('svg') !== null)) box = box.parentElement;
        if (!boxes.includes(box)) boxes.push(box);
        return boxes.indexOf(box);
      };
      return all.map((b) => {
        const cs = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        // 섹션: 가장 가까운 접기 칸(펼친 내용) 
        let el = b.parentElement;
        let trigger = null;
        while (el !== null && trigger === null) {
          const t = el.querySelector('button[aria-expanded]');
          if (t !== null && !t.textContent.trim().startsWith('출처 전체')) trigger = t.textContent.trim().slice(0, 8);
          el = el.parentElement;
        }
        return {
          term: b.dataset.term,
          name: b.textContent.trim(),
          role: b.getAttribute('role') ?? b.tagName.toLowerCase(),
          popup: b.getAttribute('aria-haspopup'),
          deco: cs.textDecorationLine + ' ' + cs.textDecorationStyle,
          h: Math.round(r.height),
          section: trigger,
          item: itemOf(b),
        };
      });
    })()`);
    console.log(`  정보 본문 낱말 ${marks.length}개: ${marks.map((m) => `${m.section ?? '?'}·${m.name}(${m.h})`).join(', ')}`);
    expect(marks.length > 0, '자세히 본문에 낱말 단추가 있다');
    expect(marks.every((m) => m.role === 'button' && m.popup === 'dialog' && m.name.length > 0), '낱말은 button, 이름은 보이는 낱말 그대로, aria-haspopup="dialog"');
    expect(marks.every((m) => m.deco === 'underline dotted'), `점선 밑줄 ${[...new Set(marks.map((m) => m.deco))].join(' / ')}`);
    expect(marks.every((m) => m.h >= 43.5), `누르는 높이 44px 이상 (${[...new Set(marks.map((m) => m.h))].join(', ')})`);
    const dup = marks.filter((m, i) => marks.findIndex((x) => x.item === m.item && x.term === m.term) !== i);
    expect(marks.every((m) => m.section !== null) && dup.length === 0, `항목마다 처음 나온 곳만 ${dup.length ? JSON.stringify(dup) : ''}`);
    // 항목을 따로 세는지: 같은 섹션 다른 항목에 같은 낱말이 다시 밑줄로 나온다(업어치기 들어가는 법의 「짓기」 1·2·3)
    const again = marks.filter((m, i) => marks.findIndex((x) => x.section === m.section && x.term === m.term) !== i);
    expect(again.length > 0, `같은 섹션이라도 항목이 다르면 다시 밑줄 (${again.map((m) => `${m.section}·${m.name}`).join(', ')})`);
    const firstName = marks[0]?.name;
    await p.eval(`[...document.querySelectorAll('button[data-term]')].find((b) => b.getBoundingClientRect().height > 0).scrollIntoView({ block: 'center' })`);
    await sleep(300);
    await shot(p, 'terms-body');
    await p.eval(`[...document.querySelectorAll('button[data-term]')].find((b) => b.getBoundingClientRect().height > 0).click()`);
    await sleep(900);
    const sheetText = await body(p);
    expect(sheetText.includes('용어 전체 보기') && sheetText.includes('맞잡았을 때 상대의 깃을 잡은 손'), `누르면 풀이 시트 (${firstName} → 깃 잡은 손)`);
    await shot(p, 'terms-sheet');
    await p.close();

    await narrow('#/tech/seoi-nage', async (n) => {
      await sleep(1200);
      await n.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].filter((b) => !b.textContent.trim().startsWith('출처 전체')).forEach((b) => b.click())`);
      await sleep(900);
      await n.eval(`[...document.querySelectorAll('button[data-term]')].find((b) => b.getBoundingClientRect().height > 0).scrollIntoView({ block: 'center' })`);
      await sleep(300);
    }, 'terms-body');
  }

  // ── 기록 수(Z씨 결정): 0번이면 목록 줄 「기록 0번」과 상세 「내 기록 0번」을 감춘다. 1번 이상이면 보인다 ──
  if (want('counts')) {
    const state = fixtureState({ autoplayVideo: false });
    // 기록을 지우고 메모만 남은 기술: 내 기술 목록에는 남고 기록 수는 0
    state.notes['uchi-mata'] = [{ memo: '끌어올리며 다리 높이', date: state.sessions[0].date }];
    for (const width of [375, 320]) {
      const p = await open('#/tech', { state, width, height: width === 375 ? 812 : 568 });
      const rows = JSON.parse(await p.eval(`JSON.stringify(Object.fromEntries(['허벅다리걸기', '밭다리후리기'].map((name) => {
        const label = [...document.querySelectorAll('body *')].find((n) => n.children.length === 0 && n.textContent.trim() === name);
        return [name, label?.closest('li')?.innerText.replace(/\\s+/g, ' ').trim() ?? null];
      })))`));
      expect(rows['허벅다리걸기'] !== null && !/기록/.test(rows['허벅다리걸기']), `${width} 기록 0번(메모만) 목록 줄에 기록 수 없음 (${rows['허벅다리걸기']})`);
      expect(/기록 2번/.test(rows['밭다리후리기'] ?? ''), `${width} 기록 2번 목록 줄에 「기록 2번」 (${rows['밭다리후리기']})`);
      if (width === 375) await shot(p, 'counts-list');
      await p.close();
    }
    const zero = await open('#/tech/uchi-mata', { state });
    await sleep(800);
    const zeroText = await body(zero);
    expect(!/내 기록 \d+번/.test(zeroText), `기록 0번 상세에 「내 기록 N번」 없음`);
    await shot(zero, 'counts-detail-zero');
    await zero.close();
    const two = await open('#/tech/o-soto-gari', { state });
    await sleep(800);
    expect(/내 기록 2번/.test(await body(two)), '기록 2번 상세에 「내 기록 2번」');
    await two.close();
  }

  // ── 2차 4. 이름: 머리 줄은 일본어 읽기만, 한자·로마자는 자세히 맨 아래 「다른 이름」, 복습 카드에 한자 없음 ──
  if (want('names')) {
    const HAN = /[぀-ヿ㐀-䶿一-鿿]/;
    const p = await open('#/tech/seoi-nage');
    await sleep(1200);
    const head = await p.eval(`(() => { const h = document.querySelector('h1'); return h?.parentElement ? [...h.parentElement.children].map((n) => n.textContent.trim()) : []; })()`);
    // 이름 밑 한 줄은 읽기 · 도장 이름(3차 써 보기 Z씨 결정 9, 옛 「도장에선」 꼬리표를 합침)
    expect(JSON.stringify(head) === JSON.stringify(['업어치기', '세오이나게 · 도장에선 「업어」']), `머리 줄은 「업어치기 / 세오이나게 · 도장에선 「업어」」 (${head.join(' / ')})`);
    const tokens = await body(p);
    expect(/내 기록 \d+번/.test(tokens) && !/연습 \d+회/.test(tokens), `「연습 N회」 → 「${tokens.match(/내 기록 \d+번/)?.[0]}」`);
    await shot(p, 'names-head');
    const other = await p.eval(`(() => {
      const label = [...document.querySelectorAll('body *')].find((n) => n.children.length === 0 && n.textContent.trim() === '다른 이름');
      const value = label?.parentElement?.children[1]?.textContent.trim() ?? null;
      const src = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('출처 전체'));
      return { value, below: label && src ? label.getBoundingClientRect().top > src.getBoundingClientRect().bottom : false };
    })()`);
    expect(other.value === '背負投 · Seoi-nage' && other.below, `자세히 맨 아래 「다른 이름」 ${JSON.stringify(other)}`);
    await p.scrollTo('다른 이름', 400);
    await shot(p, 'names-other');
    const visible = (await body(p)).replace(/다른 이름\n[^\n]*/, '');
    expect(!visible.includes('背負投') && !/Seoi-nage\b/.test(visible.replace(/Seoi-nage\n/g, '')), '「다른 이름」 밖 화면 글에 한자 이름 없음');
    // 찾기: 한자·로마자
    await p.goto(`${BASE}/#/tech`, 1200);
    await p.eval(`(() => { const el = document.querySelector('input[type="search"], input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '背負投'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(700);
    expect((await body(p)).includes('업어치기'), '한자 「背負投」로 찾으면 업어치기');
    await p.close();

    // 복습: 답 칸에 한자 없음, 오른쪽 위 한자 없음.
    // 복습 큐는 요일에 따라 다르다(다음 수련이 1~2일 앞이면 최근 기술의 이름 카드를 앞당긴다, scheduler boostRule).
    // 수련 요일을 내일로 두어 어느 날 돌려도 이름 카드가 앞에 오게 한다(c60966c부터 날짜에 따라 실패하던 것, 앱 동작은 그대로)
    const reviewState = () => {
      const st = fixtureState({ autoplayVideo: false });
      st.settings.trainingWeekdays = [(new Date().getDay() + 1) % 7];
      return st;
    };
    const r = await open('#/review', { state: reviewState() });
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      const t = await body(r);
      if (t.includes('오늘 몫은 끝났어요')) break;
      const top = await r.eval(`document.querySelector('h2')?.textContent ?? ''`);
      if (t.includes('답 확인')) await r.click('답 확인', 500);
      else if (t.includes('다 떠올렸어요')) await r.click('다 떠올렸어요', 500);
      const after = await body(r);
      if (after.includes('오소토가리') || after.includes('세오이나게') || after.includes('오우치가리')) {
        found = true;
        expect(!HAN.test(after), `복습 카드에 한자 없음 (${top} → ${(after.match(/[^\n]*(오소토가리|세오이나게|오우치가리)[^\n]*/) ?? [''])[0]})`);
        await shot(r, 'names-review');
        break;
      }
      await r.click('기억나요', 700);
    }
    expect(found, '이름 카드(답에 일본어 읽기)를 만났다');
    await r.close();

    await narrow('#/tech/seoi-nage', async () => { await sleep(1200); }, 'names-head');
    await narrow('#/review', async (n) => {
      for (let i = 0; i < 20; i++) {
        const t = await body(n);
        if (t.includes('답 확인')) await n.click('답 확인', 500);
        else if (t.includes('다 떠올렸어요')) await n.click('다 떠올렸어요', 500);
        if (/오소토가리|세오이나게|오우치가리/.test(await body(n))) break;
        await n.click('기억나요', 700);
      }
    }, 'names-review', reviewState());
  }

  // ── 2차 5. 뒤로 단추: 다른 기술에서 왔으면 「‹ 그 기술」(브라우저 뒤로와 같다), 아니면 「‹ 기술」. 펼친 섹션은 기록 칸마다 ──
  if (want('back')) {
    const backLabel = (p) => p.eval(`document.querySelector('[aria-label="주 메뉴"] button')?.textContent.trim() ?? ''`);
    const opened = (p) => p.eval(`[...document.querySelectorAll('button[aria-expanded="true"]')].map((b) => (/^(안전|들어가는 법|실전 상황|연결|되치기|흔한 실수|혼자 하는 연습)/.exec(b.textContent.trim()) ?? [])[1]).filter(Boolean)`);
    const p = await open('#/tech');
    await sleep(800);
    await p.click('업어치기', 1500);
    expect((await backLabel(p)) === '기술', `목록에서 연 상세는 「‹ 기술」 (${await backLabel(p)})`);
    expect(JSON.stringify(await opened(p)) === JSON.stringify(['들어가는 법']), `처음은 들어가는 법만 펼침 (${(await opened(p)).join(',')})`);
    // 흔한 실수를 펼친다
    await p.eval(`[...document.querySelectorAll('button[aria-expanded="false"]')].find((b) => b.textContent.trim().startsWith('흔한 실수')).click()`);
    await sleep(600);
    const before = await opened(p);
    // 비교 시트 → 한팔업어치기 → 상세로 가기
    await p.click('헷갈리는 기술', 1500);
    await p.click('한팔업어치기', 900);
    await p.click('한팔업어치기 상세로 가기', 1500);
    expect((await p.eval('location.hash')) === '#/tech/ippon-seoi-nage', '한팔업어치기 상세');
    expect((await backLabel(p)) === '업어치기', `다른 기술에서 왔으면 「‹ 업어치기」 (${await backLabel(p)})`);
    await shot(p, 'back-from-technique');
    await p.click('업어치기', 1500);
    expect((await p.eval('location.hash')) === '#/tech/seoi-nage', `「‹ 업어치기」는 뒤로 가기 (${await p.eval('location.hash')})`);
    expect((await backLabel(p)) === '기술', `돌아온 업어치기는 다시 「‹ 기술」 (${await backLabel(p)})`);
    const after = await opened(p);
    expect(JSON.stringify(after) === JSON.stringify(before) && after.includes('흔한 실수'), `뒤로 오면 펼친 섹션 그대로 (${before.join(',')} → ${after.join(',')})`);
    // 앞으로 다시 열면(새 칸) 처음 모양
    await p.click('기술', 1200);
    await p.click('업어치기', 1500);
    expect(JSON.stringify(await opened(p)) === JSON.stringify(['들어가는 법']), `목록에서 새로 열면 처음 모양 (${(await opened(p)).join(',')})`);
    await p.close();

    // 주소로 바로 연 상세는 「‹ 기술」
    const d = await open('#/tech/ippon-seoi-nage');
    await sleep(800);
    expect((await backLabel(d)) === '기술', `주소로 바로 연 상세는 「‹ 기술」 (${await backLabel(d)})`);
    await d.close();

    /** 320: 뒤로 단추 글자 말줄임 없음, 톱니와 겹치지 않음 */
    const backFit = (n) => n.eval(`(() => {
      const nav = document.querySelector('[aria-label="주 메뉴"]');
      const b = nav.querySelector('button');
      const gear = nav.querySelector('button[aria-label="설정"]');
      const texts = [...b.querySelectorAll('*')].filter((x) => x.children.length === 0 && x.textContent.trim() !== '');
      const t = texts[0];
      const cs = getComputedStyle(t);
      return { label: b.textContent.trim(), sw: t.scrollWidth, cw: t.clientWidth, ellipsis: cs.textOverflow === 'ellipsis' && t.scrollWidth > t.clientWidth, right: Math.round(b.getBoundingClientRect().right), gear: Math.round(gear.getBoundingClientRect().left), h: Math.round(b.getBoundingClientRect().height) };
    })()`);
    // 지금 갈 수 있는 가장 긴 이름: 업어떨어뜨리기(비교 시트 → 업어치기 상세로 가기)
    await narrow('#/tech/seoi-otoshi', async (n) => {
      await sleep(1200);
      await n.click('헷갈리는 기술', 1500);
      await n.click('업어치기', 900);
      await n.click('업어치기 상세로 가기', 1500);
      const f = await backFit(n);
      expect(f.label === '업어떨어뜨리기' && f.sw <= f.cw && !f.ellipsis && f.right <= f.gear && f.h >= 44, `320 「‹ 업어떨어뜨리기」 말줄임 없음·톱니와 안 겹침 ${JSON.stringify(f)}`);
    }, 'back-from-technique');
    // 데이터에서 가장 긴 이름(소매들어허리채기, 아직 이어 주는 곳 없음): 기록 칸을 그대로 흉내 내 본다
    await narrow('#/tech/sode-tsurikomi-goshi', async (n) => {
      await sleep(1000);
      await n.eval(`(() => { history.pushState({ depth: 1, key: 'longest', prev: '/tech/sode-tsurikomi-goshi' }, '', '#/tech/seoi-nage'); window.dispatchEvent(new Event('matbak:route')); return true; })()`);
      await sleep(1200);
      const f = await backFit(n);
      expect(f.label === '소매들어허리채기' && f.sw <= f.cw && !f.ellipsis && f.right <= f.gear, `320 가장 긴 이름 「‹ 소매들어허리채기」 말줄임 없음·톱니와 안 겹침 ${JSON.stringify(f)}`);
    }, 'back-longest');
  }

  // ── 기초 화면 이름 줄(Z씨 결정): 한글 읽기가 없어 제목 아래 줄 없음, 한자·로마자는 맨 아래 「다른 이름」 ──
  if (want('basics')) {
    const HAN = /[぀-ヿ㐀-䶿一-鿿]/;
    const p = await open('#/tech/basics');
    await sleep(1500);
    const heads = await p.eval(`[...document.querySelectorAll('h2')].filter((h) => ['낙법', '예법과 기본자세', '기본 움직임'].includes(h.textContent.trim())).map((h) => ({ title: h.textContent.trim(), next: h.nextElementSibling?.textContent.trim() ?? null }))`);
    expect(heads.length === 3 && heads.every((h) => h.next === null), `제목 아래 줄 없음 ${JSON.stringify(heads)}`);
    const all = await body(p);
    const at = all.lastIndexOf('다른 이름');
    const above = all.slice(0, at);
    const other = all.slice(at);
    expect(at > 0 && !HAN.test(above) && !/Ukemi|Reiho/.test(above), '「다른 이름」 위 화면 글에 한자·로마자 없음');
    expect(['受身 · Ukemi', '礼法 · Reiho', '基本動作 · Basic movements'].every((x) => other.includes(x)), `맨 아래 「다른 이름」 ${JSON.stringify(other.slice(0, 120))}`);
    expect(!/Ushiro-ukemi|Yoko-ukemi|Ritsu-rei|Tsugi-ashi|Tai-sabaki/.test(above) && above.includes('뒤로 넘어지며 양팔로 바닥을 쳐'), '「영상에 나오는 순서」 줄은 로마자 없이 한글 설명만');
    await shot(p, 'basics-head');
    await p.scrollTo('다른 이름', 400);
    await shot(p, 'basics-other');
    await p.close();
    await narrow('#/tech/basics', async (n) => { await sleep(1500); await n.scrollTo('다른 이름', 400); }, 'basics-other');
  }

  // ── 4. 헷갈리는 기술 ──
  if (want('compare')) {
    const p = await open('#/tech/seoi-nage');
    await sleep(800);
    let text = await body(p);
    expect(text.includes('한팔업어치기 · 업어떨어뜨리기와 나란히 보기'), '업어치기 상세에 「헷갈리는 기술 · 한팔업어치기 · 업어떨어뜨리기와 나란히 보기」');
    const order = await p.eval(`(() => {
      const top = (txt) => { const n = [...document.querySelectorAll('body *')].find((x) => x.children.length === 0 && x.textContent.trim() === txt); return n ? n.getBoundingClientRect().top : null; };
      return { safety: top('받는 쪽 안전부터 봐요'), row: top('헷갈리는 기술'), tabs: [...document.querySelectorAll('nav button')].find((b) => b.innerText.trim() === '자세히')?.getBoundingClientRect().top ?? null };
    })()`);
    expect(order.row !== null && (order.safety === null || order.safety < order.row) && order.row < order.tabs, `헷갈리는 기술 줄은 안전 줄 아래·탭 위 (${JSON.stringify(order)})`);
    await p.click('헷갈리는 기술', 1500);
    expect((await p.eval('location.hash')) === '#/tech/seoi-nage/vs', '누르면 #/tech/seoi-nage/vs');
    text = await body(p);
    expect(text.includes("강도관에서 그냥 '세오이나게'라고 하면") && text.includes('업어치기 가이드 · 요약') && text.includes('한팔업어치기 가이드 · 핵심 포인트') && text.includes('업어떨어뜨리기 가이드 · 핵심 포인트'), '무엇이 다른지: 가이드 원문과 어느 가이드 어느 칸인지(세 문장)');
    expect(text.includes('업어치기는 들어 올려 던지고, 업어떨어뜨리기는 끌어내려 던져요.') && text.includes('한팔업어치기는 깃을 놓고 오른팔 전체를 상대 오른겨드랑이 밑으로 넣어 상대 오른팔을 안쪽에서 끼워 안아요.'), '차이 문장: 업어떨어뜨리기·한팔업어치기(2026-12-15)');
    // 세 기술 모두 가이드가 있어 비교 줄이 보이고, 「아직 자세한 설명이 없어요」 줄은 없다(2026-12-15)
    expect(/\n거는 곳\n/.test(text) && text.includes('\n한 줄\n') && !text.includes('출처 있는 설명이 아직 없어요') && !text.includes('아직 자세한 설명이 없어요'), '세 기술 모두 비교 줄에, 빈 칸 없음');
    const tops = await p.eval(`(() => {
      const sheet = document.querySelector('.astryx-bottom-sheet');
      const leaf = (txt) => [...sheet.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent.trim() === txt)?.getBoundingClientRect().top ?? null;
      return { pick: sheet.querySelector('[aria-label="비교할 기술"]')?.getBoundingClientRect().top ?? null, stage: sheet.querySelector('[data-video-stage]')?.getBoundingClientRect().top ?? null, diff: leaf('무엇이 다른지'), row: leaf('한 줄') };
    })()`);
    expect(tops.pick < tops.stage && tops.stage < tops.diff, `순서: 고르기 → 영상 → 「무엇이 다른지」 ${JSON.stringify(tops)}`);
    const firstLine = await firstDiffInView(p);
    expect(firstLine.ok, `375×812: 열자마자 「무엇이 다른지」 첫 문장 아래 끝이 시트 보이는 영역 안 ${JSON.stringify(firstLine)}`);
    const segs = await p.eval(`[...document.querySelectorAll('[aria-label="비교할 기술"] button')].map((n) => n.getAttribute('aria-label') ?? n.textContent.trim())`);
    expect(JSON.stringify(segs) === JSON.stringify(['업어치기', '한팔업어치기', '업어떨어뜨리기']), `고르기: 연 기술 먼저 (${segs.join(' | ')})`);
    await shot(p, 'compare-seoi');
    const { small } = await smallTargets(p);
    expect(small.length === 0, `비교 시트 누르는 것 44px 이상 ${small.length ? JSON.stringify(small.slice(0, 6)) : ''}`);
    await p.click('물어볼 목록에 담기', 700);
    const q = (await stored(p)).questions ?? [];
    expect(q.some((x) => x.techniqueId === 'seoi-nage' && x.text.startsWith('업어치기, 한팔업어치기, 업어떨어뜨리기는')), '질문을 「사범님께 물을 것」에 담는다');
    const poster = () => p.eval(`[...document.querySelectorAll('.astryx-bottom-sheet [data-video-stage] img')].map((i) => i.src).join(' ')`);
    const before = await poster();
    await p.click('한팔업어치기', 900);
    const after = await poster();
    expect(before.includes('zIq0xI0ogxk') && after.includes('FQnOlCxo4oI') && !after.includes('zIq0xI0ogxk'), '고르면 영상이 하나씩 바뀐다(업어치기 → 한팔업어치기)');
    await p.click('업어떨어뜨리기', 900);
    expect((await poster()).includes('vu1TMVNnq34'), '업어떨어뜨리기 영상으로');
    await p.click('한팔업어치기', 900);
    text = await body(p);
    expect(text.includes('한팔업어치기 상세로 가기'), '다른 기술을 고르면 「한팔업어치기 상세로 가기」');
    await p.click('한팔업어치기 상세로 가기', 1200);
    expect((await p.eval('location.hash')) === '#/tech/ippon-seoi-nage', '상세로 가기 → #/tech/ippon-seoi-nage');
    text = await body(p);
    expect(text.includes('업어치기 · 업어떨어뜨리기와 나란히 보기'), '한팔업어치기 상세에도 같은 묶음 줄');
    await p.close();

    // 안다리·안뒤축: 무너뜨리기 방향·거는 곳이 나란히, 차이 문장은 강도관 정의에서(2026-12-15)
    const u = await open('#/tech/ko-uchi-gari/vs');
    await sleep(1500);
    text = await body(u);
    expect(text.includes('오른쪽 뒤 모서리') && text.includes('왼쪽 뒤 모서리'), '안뒤축·안다리 무너뜨리기 방향이 나란히');
    expect(text.includes('걸기(가케): 오른발 장심을') && text.includes('걸기(가케): 오른다리로 상대 왼다리를'), '거는 곳이 나란히');
    expect(text.includes('안다리후리기는 오른다리로 상대 왼다리를, 안뒤축후리기는 오른발로 상대 오른발을 안쪽에서 후려요.') && text.includes('안뒤축후리기 가이드 · 핵심 포인트'), '무엇이 다른지: 안다리·안뒤축 차이 문장');
    expect(!text.includes('출처에서 확인한 차이가 아직 없어요'), '차이 문장이 있으면 「아직 없어요」가 없다');
    console.log(`  정보 375×812 첫 문장: ${JSON.stringify(await firstDiffInView(u))}`);
    const bold = await u.eval(`[...document.querySelectorAll('.astryx-bottom-sheet *')].filter((n) => n.children.length === 0 && n.textContent.startsWith('오른쪽 뒤 모서리')).map((n) => Number(getComputedStyle(n).fontWeight))`);
    expect(bold.length > 0 && bold.every((w) => w >= 600), `고른 기술(안뒤축후리기) 칸이 굵다 (${bold})`);
    await shot(u, 'compare-kouchi');
    await u.eval(`(document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await sleep(900);
    expect((await u.eval('location.hash')) === '#/tech/ko-uchi-gari', '주소로 바로 연 시트를 닫으면 그 기술 상세');
    await u.close();

    // 밭다리걸기: 영상은 없고 가이드는 있다(2026-12-15)
    const s = await open('#/tech/o-soto-gari/vs');
    await sleep(1500);
    await s.click('밭다리걸기', 900);
    text = await body(s);
    expect(text.includes('밭다리걸기는 아직 영상이 없어요'), '영상 없는 기술은 「밭다리걸기는 아직 영상이 없어요」');
    expect(text.includes('밭다리후리기는 상대 다리를 후리고, 밭다리걸기는 후리지 않고') && text.includes('밭다리걸기 가이드 · 핵심 포인트') && text.includes('물어볼 목록에 담기'), '밭다리후리기 묶음: 차이 문장과 「물어볼 목록에 담기」');
    expect(text.includes('걸기(가케): 오른다리를 상대 오른다리 바깥·뒤·위에서 내려'), '밭다리걸기 거는 곳이 비교 줄에');
    await shot(s, 'compare-osoto');
    await s.close();

    // 곁누르기·고쳐곁누르기(2026-12-15)
    const k = await open('#/tech/kesa-gatame/vs');
    await sleep(1500);
    text = await body(k);
    expect(text.includes('곁누르기는 오른손으로 상대 목 뒤 깃을 잡고, 고쳐곁누르기는 오른팔을 상대 왼겨드랑이 밑으로 넣어요.') && text.includes('고쳐곁누르기 가이드 · 핵심 포인트'), '곁누르기 묶음: 차이 문장');
    expect(text.includes('\n한 줄\n') && !text.includes('아직 자세한 설명이 없어요'), '곁누르기 묶음: 두 기술 모두 한 줄 비교');
    const firstK = await firstDiffInView(k);
    expect(firstK.ok, `375×812 곁누르기 묶음 첫 문장 보임 ${JSON.stringify(firstK)}`);
    await shot(k, 'compare-kesa');
    await k.close();

    // 묶음 밖 기술에는 줄이 없다
    const m = await open('#/tech/uchi-mata');
    expect(!(await body(m)).includes('헷갈리는 기술'), '묶음 밖(허벅다리걸기)은 헷갈리는 기술 줄이 없다');
    await m.close();

    // 상세 영상은 시트가 떠 있는 동안 쉰다
    const v = await open('#/tech/o-uchi-gari', { state: fixtureState({ autoplayVideo: true }) });
    const STATE = `(() => { try { const f = document.querySelector('[data-video-stage] iframe'); return YT.get(f.id).getPlayerState(); } catch { return null; } })()`;
    const waitState = async (want, ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end) { if ((await v.eval(STATE)) === want) return true; await sleep(150); }
      return false;
    };
    expect(await waitState(1, 30000), '상세 영상 자동 재생');
    await v.click('헷갈리는 기술', 1500);
    expect(await waitState(2, 5000), '시트가 뜨면 상세 영상이 멈춘다');
    await v.eval(`(document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    expect(await waitState(1, 8000), '시트를 닫으면 상세 영상이 이어서 돈다');
    await v.close();

    // 자동 재생을 켠 채 비교 주소로 바로 들어와도 영상은 하나만 돈다: 상세 영상은 시트가 내려간 뒤에 튼다(2026-12-16)
    const d = await open('#/tech/o-uchi-gari/vs', { state: fixtureState({ autoplayVideo: true }) });
    const BOTH = `(() => { const st = (f) => { try { return f ? YT.get(f.id).getPlayerState() : null; } catch { return null; } };
      const frames = [...document.querySelectorAll('[data-video-stage] iframe')];
      const inSheet = frames.find((f) => f.closest('.astryx-bottom-sheet'));
      const detail = frames.find((f) => !f.closest('.astryx-bottom-sheet'));
      return { sheet: st(inSheet), detail: st(detail) }; })()`;
    const until = async (ok, ms) => {
      const end = Date.now() + ms;
      let last = null;
      while (Date.now() < end) { last = await d.eval(BOTH); if (ok(last)) return { hit: true, last }; await sleep(150); }
      return { hit: false, last };
    };
    const sheetOn = await until((x) => x.sheet === 1, 30000);
    expect(sheetOn.hit, `비교 주소로 바로 열면 시트 영상 자동 재생 ${JSON.stringify(sheetOn.last)}`);
    const both = await until((x) => x.detail === 1, 5000);
    expect(!both.hit, `그동안 뒤 상세 영상은 돌지 않는다 ${JSON.stringify(both.last)}`);
    await d.eval(`(document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    const resumed = await until((x) => x.detail === 1, 30000);
    expect(resumed.hit && (await d.eval('location.hash')) === '#/tech/o-uchi-gari', `시트를 닫으면 그때 상세 영상이 돈다 ${JSON.stringify(resumed.last)}`);
    await d.close();

    // 390×844 어두움: 키 큰 화면은 순서 그대로(고르기 → 영상 → 무엇이 다른지), 첫 문장 보이고 넘침 없음
    const dk = await browser.newPage({ width: 390, height: 844 });
    await dk.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await seed(dk, BASE, fixtureState({ autoplayVideo: false }));
    await dk.goto(`${BASE}/#/tech/seoi-nage/vs`, 2500);
    const dkTops = await dk.eval(ORDER);
    expect(dkTops.stage < dkTops.diff, `390×844 어두움 순서: 영상 → 「무엇이 다른지」 ${JSON.stringify(dkTops)}`);
    const dkFirst = await firstDiffInView(dk);
    expect(dkFirst.ok, `390×844 어두움 첫 문장 보임 ${JSON.stringify(dkFirst)}`);
    const dkO = await dk.overflow();
    expect(dkO.ok, `390×844 어두움 넘침 없음 ${dkO.ok ? '' : JSON.stringify(dkO.offenders)}`);
    await shot(dk, 'compare-seoi-390-dark');
    await dk.close();

    // 320×568에서도 열자마자 「무엇이 다른지」 첫 문장이 보인다(2026-12-15, 전에는 정보만 찍었다)
    for (const [id, label] of [['seoi-nage', 'compare-seoi'], ['o-uchi-gari', 'compare-ouchi'], ['o-soto-gari', 'compare-osoto'], ['kesa-gatame', 'compare-kesa']]) {
      await narrow(`#/tech/${id}/vs`, async (n) => {
        await sleep(1500);
        const f = await firstDiffInView(n);
        const o = await n.eval(ORDER);
        expect(o.pick < o.diff && o.diff < o.stage, `320×568 ${label}: 키 작은 화면은 「무엇이 다른지」를 영상 위로 ${JSON.stringify(o)}`);
        expect(f.ok, `320×568 ${label}: 열자마자 「무엇이 다른지」 첫 문장 아래 끝이 보이는 영역 안 ${JSON.stringify(f)}`);
        const stage = await n.eval(`(() => { const r = document.querySelector('.astryx-bottom-sheet [data-video-stage]')?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; })()`);
        console.log(`  정보 320×568 ${label} 영상 상자: ${JSON.stringify(stage)}`);
      }, label);
    }
  }

  // ── 5. 영상 막대·바로 가기·장면 이름(스펙 9). 공개 데이터(VIDEO_SCENES, 표의 「S씨 확인」 줄)로 본다. 시험 자리는 쓰지 않는다 ──
  if (want('scenes')) {
    const STATE = `(() => { try { const x = YT.get(document.querySelector('[data-video-stage] iframe').id);
      const img = document.querySelector('[data-video-stage] img');
      return { t: Math.round(x.getCurrentTime() * 100) / 100, state: x.getPlayerState(), poster: img ? Number(getComputedStyle(img.parentElement).opacity) : null,
        scene: document.querySelector('[data-scene-name]')?.innerText.trim() ?? null }; } catch { return null; } })()`;
    const until = async (p, ok, ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end) { const v = await p.eval(STATE); if (v !== null && ok(v)) return v; await sleep(150); }
      return null;
    };
    const SLIDER = `(() => { const th = document.querySelector('[role="slider"]'); if (!th) return null;
      let track = th.parentElement; while (track && track.getBoundingClientRect().width < innerWidth * 0.6) track = track.parentElement;
      const r = track.getBoundingClientRect();
      return { now: Number(th.getAttribute('aria-valuenow')), text: th.getAttribute('aria-valuetext'), max: Number(th.getAttribute('aria-valuemax')),
        disabled: th.getAttribute('aria-disabled') === 'true', marks: document.querySelectorAll('[data-mark-value]').length,
        x: r.left, w: r.width, y: r.top + r.height / 2 }; })()`;
    /** 줄(바로 가기·영상 도구)이 한 줄이고 글자가 잘리지 않는가 */
    const ROW = (label) => `(() => { const g = document.querySelector('[aria-label="${label}"]'); if (!g) return null; const bs = [...g.querySelectorAll('button')];
      const leaves = [...g.querySelectorAll('*')].filter((n) => n.children.length === 0 && n.textContent.trim() !== '');
      return { names: bs.map((b) => b.textContent.trim()), disabled: bs.map((b) => b.disabled || b.getAttribute('aria-disabled') === 'true'),
        rows: new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top))).size, top: Math.round(g.getBoundingClientRect().top),
        right: Math.round(Math.max(...[...g.children].map((c) => c.getBoundingClientRect().right))), minH: Math.round(Math.min(...bs.map((b) => b.getBoundingClientRect().height))),
        clipped: leaves.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent.trim() + ' ' + n.scrollWidth + '/' + n.clientWidth) }; })()`;
    const toTop = (p) => p.eval(`(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect(); scrollBy(0, r.top - 8); return true; })()`);
    const lineOk = (row, vw) => row !== null && row.rows === 1 && row.right <= vw && row.clipped.length === 0;
    /** 영상별 기대값(VIDEO_SCENES와 같다, video-scene-table.test.ts가 표와 맞춤) */
    /** 멈췄을 때 장면 이름이 한 줄이고 잘리지 않는가(6글자 「다리 가까이」 포함) */
    const NAME_FITS = `(() => { const n = document.querySelector('[data-scene-name]'); if (!n) return false;
      const leaves = [...n.querySelectorAll('*'), n].filter((x) => x.children.length === 0 && x.textContent.trim() !== '');
      const r = n.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(leaves[0]).lineHeight) || 24;
      return leaves.every((x) => x.scrollWidth <= x.clientWidth + 0.5) && leaves[0].getBoundingClientRect().height < lh * 1.5
        && r.right <= document.querySelector('[data-video-stage]').getBoundingClientRect().right; })()`;
    /** 막대 키보드(화살표 = 0.2초)로 멈춘 자리를 target 근처로 옮긴다(끌기는 1~2초 어긋난다) */
    const nudge = async (pg, target) => {
      const t = (await pg.eval(STATE)).t;
      const k = Math.round((target - t) / 0.2);
      const key = k > 0 ? { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 } : { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 };
      await pg.eval(`document.querySelector('[role="slider"]').focus(); true`);
      for (let i = 0; i < Math.abs(k); i += 1) {
        await pg.cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
        await pg.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
      }
      await sleep(900);
    };
    const VIDEOS = [
      // 칩 순서는 단계 먼저, 가까이 장면은 화면 이름(「발 크게」 등)으로(10차 써 보기 7·8). 「↻ 반복」은 칩 줄이 아니라 도구 줄(360 미만은 막대 줄)
      { id: 'ko-uchi-gari', name: '안뒤축후리기', row: '짓기·걸기·발 크게', marks: 10, pauseAt: 26, scene: '발 크게', extra: { pauseAt: 15, scene: '다리 크게', shot: 'leg' } },
      { id: 'seoi-nage', name: '업어치기', row: '짓기·걸기·옆 크게', marks: 12, pauseAt: 33, scene: '옆 크게' },
      { id: 'o-soto-gari', name: '밭다리후리기', row: '짓기·걸기', marks: 10, pauseAt: 13, scene: '발 크게' },
      { id: 'o-uchi-gari', name: '안다리후리기', row: '짓기·걸기·발 크게', marks: 11, pauseAt: 13, scene: '느린 화면' },
    ];
    for (const [w, h] of [
      [375, 812],
      [320, 568],
    ]) {
      // 자료 없는 영상(누우면서던지기, 스펙 9 확인 6. 한팔업어치기는 #48에서 바로 가기가 생겼다): 막대만. 바로 가기 줄·눈금·장면 이름이 없다
      const n = await open('#/tech/ura-nage', { state: fixtureState({ autoplayVideo: true }), width: w, height: h });
      expect((await until(n, (v) => v.state === 1, 30000)) !== null, `${w} 자료 없는 영상: 자동 재생`);
      await sleep(5200);
      await toTop(n);
      const sl = await n.eval(SLIDER);
      const bareRow = await n.eval(ROW('바로 가기'));
      expect(sl !== null && !sl.disabled && sl.marks === 0 && bareRow === null, `${w} 자료 없는 영상: 막대만(눈금 ${sl?.marks}, 바로 가기 줄 ${bareRow === null ? '없음' : '있음'})`);
      await n.screenshot(join(OUT, `browse-scenes-${w}-bare.png`));
      await n.click('0.2초 앞으로', 800);
      const bareStop = await n.eval(STATE);
      expect(bareStop.state !== 1 && bareStop.scene === null, `${w} 자료 없는 영상: 멈춰도 장면 이름이 없다 (${JSON.stringify(bareStop)})`);
      const tools = await n.eval(ROW('영상 도구'));
      expect(lineOk(tools, w) && (await n.overflow()).ok, `${w} 자료 없는 영상: 도구 한 줄·말줄임 없음·넘침 없음 ${JSON.stringify(tools)}`);
      await n.close();

      // 네 영상: 바로 가기 줄·막대 눈금·멈췄을 때 장면 이름(공개 데이터)
      for (const v of VIDEOS) {
        const q = await open(`#/tech/${v.id}`, { state: fixtureState({ autoplayVideo: true }), width: w, height: h });
        expect((await until(q, (x) => x.state === 1, 30000)) !== null, `${w} ${v.name}: 자동 재생`);
        await sleep(5200);
        await toTop(q);
        const row = await q.eval(ROW('바로 가기'));
        const qs = await q.eval(SLIDER);
        if (v.row === null) expect(row === null, `${w} ${v.name}: 바로 가기 줄 없음 (${row?.names.join('·')})`);
        else {
          expect(row !== null && row.names.join('·') === v.row, `${w} ${v.name}: 바로 가기 「${v.row}」 (${row?.names.join('·')})`);
          expect(lineOk(row, w) && row.minH >= 44, `${w} ${v.name}: 바로 가기 한 줄·말줄임 없음·44px ${JSON.stringify(row)}`);
        }
        expect(qs.marks === v.marks, `${w} ${v.name}: 막대 눈금 ${v.marks}개 (${qs.marks})`);
        // 멈춘 자리의 장면 이름: 막대를 그 장면 가운데쯤으로 끌어 놓는다(막대 1px ≈ 0.3초라 경계에서 먼 자리)
        const xq = (sec) => qs.x + (sec / qs.max) * qs.w;
        await q.drag({ x0: xq(v.pauseAt - 2), y: qs.y, points: [xq(v.pauseAt - 1), xq(v.pauseAt)], stepMs: 300, release: false });
        await q.release({ x: xq(v.pauseAt), y: qs.y });
        await sleep(900);
        await q.click('멈춤', 900).catch(() => {});
        await nudge(q, v.pauseAt);
        const st = await q.eval(STATE);
        expect(st.state !== 1 && st.scene === v.scene, `${w} ${v.name}: ${v.pauseAt}초 근처에서 멈추면 장면 이름 「${v.scene}」 (${JSON.stringify(st)})`);
        const qt = await q.eval(ROW('영상 도구'));
        expect(lineOk(qt, w) && (await q.overflow()).ok, `${w} ${v.name}: 도구 한 줄·넘침 없음 ${JSON.stringify(qt)}`);
        expect(await q.eval(NAME_FITS), `${w} ${v.name}: 장면 이름 한 줄·말줄임 없음`);
        await toTop(q);
        await sleep(400);
        await q.screenshot(join(OUT, `browse-scenes-${w}-${v.id}.png`));
        if (v.extra) {
          await nudge(q, v.extra.pauseAt);
          const ex = await q.eval(STATE);
          expect(ex.state !== 1 && ex.scene === v.extra.scene && (await q.eval(NAME_FITS)), `${w} ${v.name}: ${v.extra.pauseAt}초 「${v.extra.scene}」 한 줄·말줄임 없음 (${JSON.stringify(ex)})`);
          await toTop(q);
          await sleep(400);
          await q.screenshot(join(OUT, `browse-scenes-${w}-${v.id}-${v.extra.shot}.png`));
        }
        await q.close();
      }

      /** 「눌러서 소리 켜기」(앱 덮개)가 영상 위에 있는가 */
      const SOUND_HINT = `[...document.querySelectorAll('[data-video-stage] *')].some((x) => x.children.length === 0 && x.textContent.trim() === '눌러서 소리 켜기')`;
      /** 바로 가기 줄 머리말 자리의 「준비 중…」이 보이는가 */
      const PREP = `(() => { const n = document.querySelector('[aria-label="바로 가기"] [data-mark-status]'); return n !== null && getComputedStyle(n).visibility === 'visible' ? n.innerText.trim() : null; })()`;
      const PRESSED = `[...document.querySelectorAll('[aria-label="바로 가기"] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).join('·')`;

      // 준비 중에 누른 바로 가기(2026-12-16 PO 결정): 칩은 눌린 표시로 남고, 준비되자마자 그 자리로 가서 멈춘다
      {
        const e = await browser.newPage({ width: w, height: h });
        await seed(e, BASE, fixtureState({ autoplayVideo: true }));
        await e.goto(`${BASE}/#/tech/ko-uchi-gari`, 600);
        const prepText = await e.eval(PREP);
        const early = await e.eval(ROW('바로 가기'));
        expect(prepText === '준비 중…' && early !== null && early.disabled.every((d) => !d) && lineOk(early, w), `${w} 준비 중: 머리말 「${prepText}」, 바로 가기는 누를 수 있고 한 줄 ${JSON.stringify(early)}`);
        await e.click('걸기', 300);
        const earlyPressed = await e.eval(PRESSED);
        expect(earlyPressed === '걸기', `${w} 준비 중에 누른 「걸기」는 눌린 표시 (${earlyPressed})`);
        await toTop(e);
        await e.screenshot(join(OUT, `browse-scenes-${w}-pending.png`));
        const landed = await until(e, (x) => x.state !== 1 && x.state !== -1 && Math.abs(x.t - 28) <= 0.1 && x.poster < 0.1, 40000);
        const landedNow = await e.eval(STATE);
        expect(landed !== null && landedNow.scene === '걸기' && (await e.eval(PREP)) === null && !(await e.eval(SOUND_HINT)), `${w} 준비되면 28초 ±0.1에 멈춤, 장면 「걸기」, 「준비 중…」 내림 (${JSON.stringify(landedNow)})`);
        await toTop(e);
        await sleep(400);
        await e.screenshot(join(OUT, `browse-scenes-${w}-pending-landed.png`));
        await e.close();
      }

      // 안뒤축후리기로 동작 확인(스펙 9 확인 2·3·5)
      const p = await browser.newPage({ width: w, height: h });
      await seed(p, BASE, fixtureState({ autoplayVideo: true }));
      await p.goto(`${BASE}/#/tech/ko-uchi-gari`, 1500);
      expect((await until(p, (v) => v.state === 1, 30000)) !== null, `${w} 안뒤축후리기: 자동 재생`);
      // 확인 2: 덮개 전에는 ±0.2초·막대가 흐리고 바로 가기 머리말이 「준비 중…」, 걷힌 뒤 살아난다. 자리는 처음부터라 도구 줄·칩이 밀리지 않는다
      const before = { row: await p.eval(ROW('바로 가기')), tools: await p.eval(ROW('영상 도구')), sl: await p.eval(SLIDER), prep: await p.eval(PREP) };
      await sleep(5200);
      const after = { row: await p.eval(ROW('바로 가기')), tools: await p.eval(ROW('영상 도구')), sl: await p.eval(SLIDER), prep: await p.eval(PREP) };
      const chipLefts = (pg) => pg.eval(`[...document.querySelectorAll('[aria-label="바로 가기"] button')].map((b) => Math.round(b.getBoundingClientRect().left)).join(',')`);
      expect(
        before.row !== null && before.row.disabled.every((d) => !d) && before.sl.disabled && before.tools.disabled[1] && before.prep === '준비 중…',
        `${w} 덮개 전: 바로 가기는 누를 수 있고 머리말 「${before.prep}」, ±0.2초·막대는 흐리다 (${before.row?.names.join('·')})`,
      );
      expect(after.row.disabled.every((d) => !d) && !after.sl.disabled && !after.tools.disabled[1] && after.prep === null, `${w} 덮개가 걷히면 ±0.2초·막대가 살아나고 머리말은 「바로 가기」`);
      expect(before.tools.top === after.tools.top && before.row.top === after.row.top && before.row.right === after.row.right, `${w} 레이아웃이 밀리지 않는다 (도구 줄 ${before.tools.top} → ${after.tools.top}, 칩 끝 ${before.row.right} → ${after.row.right}, 칩 ${await chipLefts(p)})`);
      expect((await p.eval(STATE)).scene === null, `${w} 재생 중에는 장면 이름이 없다`);

      // 확인 3: 단계 단추 → 그 시각 ±0.1초에 멈춤, 덮개 걷힘, 왼쪽 위 장면 이름
      await toTop(p);
      await p.click('걸기', 1500);
      const step = await until(p, (x) => x.state !== 1 && Math.abs(x.t - 28) <= 0.1, 5000);
      const stepNow = await p.eval(STATE);
      // 장면 이름은 방금 누른 바로 가기 이름(S씨 써 보기 6: 「걸기」를 눌렀는데 그 자리 장면 「발 가까이」가 떴다). 누른 칩은 눌린 표시
      const pressed = await p.eval(`[...document.querySelectorAll('[aria-label="바로 가기"] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).join('·')`);
      expect(step !== null && stepNow.poster < 0.1 && stepNow.scene === '걸기' && pressed === '걸기', `${w} 「걸기」 → 28초 ±0.1에 멈춤, 덮개 걷힘, 장면 「걸기」, 칩 눌림 「${pressed}」 (${JSON.stringify(stepNow)})`);
      await toTop(p);
      await sleep(400);
      await p.screenshot(join(OUT, `browse-scenes-${w}-step.png`));

      // 장면 단추도 단계와 같다(2026-12-16 PO 결정): 그 자리로 가서 멈춘다. 「눌러서 소리 켜기」는 덮지 않는다
      await p.click('발 크게', 1500);
      const sceneStop = await until(p, (x) => x.state !== 1 && Math.abs(x.t - 24.5) <= 0.1 && x.poster < 0.1, 6000);
      const scenePressed = await p.eval(PRESSED);
      expect(
        sceneStop !== null && sceneStop.scene === '발 크게' && scenePressed === '발 크게' && !(await p.eval(SOUND_HINT)),
        `${w} 장면 「발 크게」 → 24.5초 ±0.1에 멈춤, 소리 덮개 없음, 칩 눌림 「${scenePressed}」 (${JSON.stringify(await p.eval(STATE))})`,
      );
      await toTop(p);
      await sleep(400);
      await p.screenshot(join(OUT, `browse-scenes-${w}-scene-stop.png`));

      // 끄는 중: 장면 이름이 따라 바뀐다. 손을 떼기 전 캡처
      await toTop(p);
      const s2 = await p.eval(SLIDER);
      const xAt = (sec) => s2.x + (sec / s2.max) * s2.w;
      await p.drag({ x0: xAt(18), y: s2.y, points: [xAt(19), xAt(21.4), xAt(22.6)], stepMs: 300, release: false });
      await sleep(400);
      const dragging = await p.eval(STATE);
      const pressedAfterDrag = await p.eval(`document.querySelectorAll('[aria-label="바로 가기"] button[aria-pressed="true"]').length`);
      expect(dragging.state !== 1 && dragging.scene === '반대쪽에서' && pressedAfterDrag === 0, `${w} 끄는 중: 멈추고 장면 이름 「반대쪽에서」, 칩 눌림 풀림 (${JSON.stringify(dragging)})`);
      const dragTools = await p.eval(ROW('영상 도구'));
      expect(lineOk(dragTools, w) && (await p.overflow()).ok, `${w} 끄는 중: 도구 한 줄·넘침 없음`);
      await p.screenshot(join(OUT, `browse-scenes-${w}-drag.png`));
      await p.release({ x: xAt(22.6), y: s2.y });
      await sleep(600);

      // 확인 5: ±0.2초로 장면 경계를 넘으면 장면 이름이 바뀐다. 「짓기」(27.5)에서 24.5초 경계 너머로
      await p.click('짓기', 1200);
      let cur = await p.eval(STATE);
      const names = [cur.scene];
      // 27.5 → 24.3: 16번. 경계 앞뒤만 보면 되니 막대 키보드(화살표 = 0.2초)로 24.7까지 옮기고 단추로 넘는다
      await p.eval(`document.querySelector('[role="slider"]').focus(); true`);
      for (let k = 0; k < 14; k += 1) await p.cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }).then(() => p.cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }));
      await sleep(800);
      cur = await p.eval(STATE);
      names.push(`${cur.t}:${cur.scene}`);
      for (let k = 0; k < 3; k += 1) {
        await p.click('0.2초 뒤로', 500);
        cur = await p.eval(STATE);
        names.push(`${cur.t}:${cur.scene}`);
      }
      expect(names[1].endsWith('발 크게') && cur.t < 24.5 && cur.scene === '반대쪽에서', `${w} ±0.2초로 24.5초 경계를 넘으면 「발 크게」 → 「반대쪽에서」 (${names.join(' → ')})`);
      await p.close();
    }
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
