#!/usr/bin/env node
/**
 * S씨가 새 디자인을 처음부터 써 보고 막힌 곳(2026-12-16) 고친 화면 캡처와 확인. 폭 320(×568)·390(×844), 밝음.
 *
 *   node scripts/shoot-s-fixes.mjs [기준 주소]   # docs/redesign-2/s-fixes-<폭>-<화면>.png
 *
 * 1 용어 검색 결과 → 용어 화면이 그 용어를 펼친 채 보이고 검색칸이 빈다 · 2 검색칸 안내 · 3 「처음이에요」 채움 단추, 붉은 띠 없음
 * 4 저장 토스트 남색 · 5 비교 시트 말풍선 · 6 바로 가기 눌림과 장면 이름 · 7 상세 자동 재생 안 함 · 8 헷갈리는 기술 줄 위치
 * 9 리듬 줄 · 11 기록 시트 바탕 미색
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'redesign-2');
mkdirSync(OUT, { recursive: true });

let failed = 0;
const expect = (ok, label) => {
  if (!ok) failed += 1;
  console.log(`${ok ? '  ok  ' : '실패  '}${label}`);
};

const browser = await launch();
const open = async (hash, { state = fixtureState({ autoplayVideo: false }), width, height }) => {
  const p = await browser.newPage({ width, height });
  if (state === null) {
    await p.goto(`${BASE}/#/`, 300);
    await p.eval('localStorage.clear(); true');
  } else {
    await seed(p, BASE, state);
  }
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
};
const shot = async (p, w, name) => {
  const o = await p.overflow();
  expect(o.ok, `${w} ${name}: 가로 넘침 없음`);
  await p.screenshot(join(OUT, `s-fixes-${w}-${name}.png`));
};
const type = (p, selector, text) =>
  p.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
const VIDEO_STATE = `(() => { try { return YT.get(document.querySelector('[data-video-stage] iframe').id).getPlayerState(); } catch { return null; } })()`;
const until = async (p, expr, ok, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await p.eval(expr);
    if (ok(v)) return v;
    await sleep(200);
  }
  return null;
};

try {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
  ]) {
    // 3 「처음이에요」: 채움 단추, 붉은 띠 없음 · 2 검색칸 안내는 기술 화면에서
    {
      const p = await open('#/', { state: null, width: w, height: h });
      const card = await p.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '배운 기술 찾아보기');
        if (!b) return null;
        const cs = getComputedStyle(b);
        const red = [...document.querySelectorAll('span[aria-hidden="true"]')].some((s) => getComputedStyle(s).backgroundColor === 'rgb(179, 38, 30)');
        return { bg: cs.backgroundColor, width: b.getBoundingClientRect().width, red };
      })()`);
      expect(card !== null && card.bg !== 'rgba(0, 0, 0, 0)' && !card.red, `${w} 처음이에요: 채움 단추(${card?.bg}, 폭 ${Math.round(card?.width ?? 0)}), 붉은 띠 없음`);
      await shot(p, w, 'first-time');
      await p.close();
    }

    // 1·2 용어 검색 → 용어 화면
    {
      const p = await open('#/tech', { width: w, height: h });
      const placeholder = await p.eval(`document.querySelector('footer input, [aria-label="주요 행동"] input')?.placeholder`);
      expect(placeholder === '기술·용어 찾기', `${w} 검색칸 안내 「${placeholder}」`);
      await type(p, 'input[placeholder="기술·용어 찾기"]', 'sonomama');
      await sleep(600);
      if (w === 390) await shot(p, w, 'search-term');
      await p.click('그대로', 1200);
      const after = await p.eval(`(() => {
        const row = document.querySelector('[data-term-id="sonomama"]');
        const r = row?.getBoundingClientRect();
        const footer = document.querySelector('input[placeholder="기술·용어 찾기"]')?.getBoundingClientRect();
        return { hash: location.hash, query: document.querySelector('input[placeholder="기술·용어 찾기"]')?.value, top: r?.top, bottom: r?.bottom,
          limit: footer?.top ?? innerHeight, open: row?.textContent.length ?? 0, scroll: document.querySelectorAll('.astryx-layout-content')[1]?.scrollTop ?? null };
      })()`);
      expect(
        after.hash === '#/tech/glossary' && after.query === '' && after.top > 0 && after.bottom < after.limit && after.scroll > 0,
        `${w} 용어 결과 → 용어 화면에서 그 줄이 보이고(${Math.round(after.top)}~${Math.round(after.bottom)} < ${Math.round(after.limit)}) 검색칸이 빈다 ${JSON.stringify(after)}`,
      );
      await shot(p, w, 'glossary-focus');
      await p.close();
    }

    // 4 저장 토스트 · 11 기록 시트 바탕
    {
      const p = await open('#/log', { width: w, height: h });
      const sheetBg = await p.eval(`(() => {
        const d = document.querySelector('[role="dialog"]');
        const content = d?.querySelector('.astryx-layout-content');
        return [d, content].map((n) => n ? getComputedStyle(n).backgroundColor : null);
      })()`);
      const body = await p.eval(`getComputedStyle(document.body).getPropertyValue('--color-background-body')`);
      expect(sheetBg.every((c) => c !== 'rgb(255, 255, 255)'), `${w} 기록 시트 바탕이 흰색이 아니다 ${JSON.stringify(sheetBg)} (미색 ${body})`);
      await shot(p, w, 'log');
      await p.click('업어치기', 500);
      // 기술을 고른 뒤(2단계): 시트 안 아래쪽까지 미색인가. 흰 것은 입력칸·아래 행동 줄뿐
      await p.eval(`(() => { const c = [...document.querySelectorAll('[role="dialog"] .astryx-layout-content')].at(-1); c?.scrollTo(0, c.scrollHeight); return true; })()`);
      await sleep(400);
      const white = await p.eval(`(() => {
        const d = document.querySelector('[role="dialog"]');
        const footer = d.querySelector('footer');
        return [...d.querySelectorAll('*')].filter((n) => {
          const r = n.getBoundingClientRect();
          return r.width > innerWidth * 0.8 && r.height > 120 && getComputedStyle(n).backgroundColor === 'rgb(255, 255, 255)' && !(footer && footer.contains(n));
        }).map((n) => n.tagName + '.' + String(n.className).slice(0, 40));
      })()`);
      expect(white.length === 0, `${w} 기록 시트 2단계: 넓은 흰 바탕 없음 ${JSON.stringify(white)}`);
      await shot(p, w, 'log-step2');
      // 기술을 고른 기록은 저장 화면으로 바뀐다(8차 써 보기 1). 알림은 다녀온 것만 남길 때 뜨므로 칩을 다시 눌러 뺀다
      await p.click('업어치기', 300);
      await p.click('다녀온 것만 남기기', 700);
      const toast = await p.eval(`(() => {
        const t = [...document.querySelectorAll('[role="status"][aria-live]')].find((n) => n.textContent.includes('남겼어요'));
        if (!t) return null;
        const cs = getComputedStyle(t);
        return { bg: cs.backgroundColor, color: cs.color, radius: cs.borderTopLeftRadius, wrap: cs.textWrap || cs.textWrapStyle, text: t.textContent };
      })()`);
      expect(
        toast !== null && toast.bg === 'rgb(31, 58, 95)' && toast.radius === '12px',
        `${w} 저장 토스트: 남색 바탕·미색 글자·모서리 12 ${JSON.stringify(toast)}`,
      );
      await shot(p, w, 'toast');
      await p.close();
    }

    // 9 리듬 줄: 처음 기록한 주는 보조 글자, 두 주부터 화살표
    {
      const today = new Date();
      const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const one = { ...fixtureState({ autoplayVideo: false }), sessions: [{ id: 's1', date: iso(today), techniqueIds: ['o-soto-gari'], unknownNotes: [], organizedAt: iso(today) }] };
      const p = await open('#/', { state: one, width: w, height: h });
      const line = await p.eval(`(() => {
        const n = [...document.querySelectorAll('button, p, span')].find((x) => x.textContent.trim() === '도장 간 주 · 지금까지 1주');
        return n ? { tag: n.tagName, inButton: n.closest('button') !== null } : null;
      })()`);
      expect(line !== null && !line.inButton, `${w} 「지금까지 1주」는 누를 수 없는 글 ${JSON.stringify(line)}`);
      await p.scrollTo('지난 기록', 400);
      await shot(p, w, 'rhythm-first');
      await p.close();
      const q = await open('#/', { width: w, height: h });
      const btn = await q.eval(`(() => {
        const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('도장 간 주'));
        return b ? { svg: b.querySelectorAll('svg').length } : null;
      })()`);
      expect(btn !== null && btn.svg >= 1, `${w} 누를 수 있는 리듬 줄은 오른쪽 화살표 ${JSON.stringify(btn)}`);
      await q.scrollTo('지난 기록', 400);
      await shot(q, w, 'rhythm');
      await q.close();
    }

    // 7·8 상세: 자동 재생 안 함(새 사용자 기본값), 헷갈리는 기술 줄이 한눈에 카드 바로 아래
    {
      const p = await open('#/tech/seoi-nage', { state: null, width: w, height: h });
      await sleep(2500);
      const order = await p.eval(`(() => {
        const row = [...document.querySelectorAll('li')].find((x) => x.textContent.includes('나란히 보기'));
        const tabs = [...document.querySelectorAll('*')].find((b) => b.children.length === 0 && b.textContent.trim() === '자세히');
        return { row: row?.getBoundingClientRect().top, tabs: tabs?.getBoundingClientRect().top, iframe: document.querySelector('[data-video-stage] iframe') !== null,
          play: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '재생' && b.closest('[data-video-stage]')) };
      })()`);
      expect(!order.iframe && order.play, `${w} 상세 첫 진입: 영상이 저절로 돌지 않고 「재생」 ${JSON.stringify(order)}`);
      expect(order.row < order.tabs, `${w} 헷갈리는 기술 줄이 탭 위(한눈에 카드 아래)`);
      await p.scrollTo('헷갈리는 기술', 300);
      await p.eval(`document.querySelectorAll('.astryx-layout-content')[1].scrollBy(0, -260); true`);
      await sleep(300);
      await shot(p, w, 'detail');
      await p.close();
    }

    // 6 바로 가기 눌림과 장면 이름 · 5 비교 시트 말풍선
    {
      const p = await open('#/tech/ko-uchi-gari', { state: fixtureState({ autoplayVideo: true }), width: w, height: h });
      const playing = await until(p, VIDEO_STATE, (v) => v === 1, 30000);
      expect(playing !== null, `${w} 안뒤축후리기 영상 재생(자동 재생 켠 사용자)`);
      await sleep(5200);
      await p.eval(`(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect(); document.querySelectorAll('.astryx-layout-content')[1].scrollBy(0, r.top - 70); return true; })()`);
      await p.click('걸기', 1600);
      const mark = await p.eval(`({ scene: document.querySelector('[data-scene-name]')?.innerText.trim() ?? null,
        pressed: [...document.querySelectorAll('[aria-label="바로 가기"] button[aria-pressed="true"]')].map((b) => [b.textContent.trim(), getComputedStyle(b).backgroundColor]) })`);
      expect(mark.scene === '걸기' && mark.pressed.length === 1 && mark.pressed[0][0] === '걸기', `${w} 「걸기」: 장면 이름 「걸기」, 칩 눌림 ${JSON.stringify(mark)}`);
      await shot(p, w, 'shortcut');
      await p.click('0.2초 앞으로', 700);
      const released = await p.eval(`document.querySelectorAll('[aria-label="바로 가기"] button[aria-pressed="true"]').length`);
      expect(released === 0, `${w} 0.2초 옮기면 칩 눌림이 풀린다`);
      await p.close();

      const c = await open('#/tech/seoi-nage/vs', { state: fixtureState({ autoplayVideo: true }), width: w, height: h });
      const TIPS = `[...document.querySelectorAll('[role="tooltip"]')].filter((t) => t.textContent.includes('영상이 나오면')).length`;
      const before = await c.eval(TIPS);
      const cPlaying = await until(c, `(() => { try { return [...document.querySelectorAll('[data-video-stage] iframe')].some((f) => YT.get(f.id).getPlayerState() === 1); } catch { return false; } })()`, (v) => v === true, 30000);
      await sleep(600);
      const tipAfter = await c.eval(TIPS);
      expect(cPlaying !== null && tipAfter === 0, `${w} 비교 시트: 영상이 나오면 「영상이 나오면 옮길 수 있어요」 말풍선이 없다 (준비 전 ${before}개, 재생 뒤 ${tipAfter}개)`);
      await shot(c, w, 'compare');
      await c.close();
    }
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
