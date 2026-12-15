#!/usr/bin/env node
/**
 * 3차 써 보기 반영(2026-12-15) 화면 확인. 375×812와 320×568에서 찍고 가로 넘침(scrollWidth <= clientWidth)을 본다.
 *
 *   node scripts/shoot-try3.mjs [기준 주소]   # docs/design-pass/try3-*.png
 *
 * 안뒤축후리기 상세(정리된 칸) · 비교 시트(차이 문장 있는 묶음, 없는 묶음 흉내) · 「안뒷축」 검색 · 첫 홈 카드 · 낱말 풀이(장심).
 * 차이 문장이 없는 묶음은 지금 데이터에 없어 개발 서버에서만 읽는 `window.__JUDO_TEST_NO_DIFFERENCES__`로 흉내 낸다.
 * 기대와 다르면 실패로 끝난다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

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
const SIZES = [
  { width: 375, height: 812, tag: '375' },
  { width: 320, height: 568, tag: '320' },
];

/** 문서와 떠 있는 시트 모두 scrollWidth <= clientWidth */
const noOverflow = (p) =>
  p.eval(`(() => {
    const boxes = [document.documentElement, ...document.querySelectorAll('.astryx-bottom-sheet')];
    const bad = boxes.filter((b) => b.scrollWidth > b.clientWidth).map((b) => (b.className || b.tagName) + ' ' + b.scrollWidth + '>' + b.clientWidth);
    return { ok: bad.length === 0, bad };
  })()`);

async function check(p, label, tag) {
  const o = await noOverflow(p);
  expect(o.ok, `${tag} ${label} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.bad)}`);
  await p.screenshot(join(OUT, `try3-${tag}-${label}.png`));
}

async function open(hash, size, state = fixtureState({ autoplayVideo: false })) {
  const p = await browser.newPage({ width: size.width, height: size.height });
  await seed(p, BASE, state);
  await p.goto(`${BASE}/${hash}`, 1500);
  return p;
}

const META = /출처 부족|비움|묘사|설명 속|의 전제|공통 조건|문장은 아니/;

try {
  for (const size of SIZES) {
    const tag = size.tag;

    // ── 안뒤축후리기 상세: 머리 한 줄(결정 9) · 실전 상황 · 되치기(결정 1·2) ──
    {
      const p = await open('#/tech/ko-uchi-gari', size);
      await sleep(800);
      const head = await p.eval(`(() => { const h = document.querySelector('h1'); return h?.parentElement ? [...h.parentElement.children].map((n) => n.textContent.trim()) : []; })()`);
      expect(JSON.stringify(head) === JSON.stringify(['안뒤축후리기', '코우치가리 · 도장에선 「코우치」']), `${tag} 머리 「안뒤축후리기 / 코우치가리 · 도장에선 「코우치」」 (${head.join(' / ')})`);
      const ell = await p.eval(`(() => { const h = document.querySelector('h1'); const sub = h?.parentElement?.children[1]; if (!sub) return null; const cs = getComputedStyle(sub); return { clipped: sub.scrollWidth > sub.clientWidth + 0.5, ellipsis: cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible' }; })()`);
      expect(ell !== null && !ell.clipped && !ell.ellipsis, `${tag} 이름 밑 줄 말줄임·잘림 없음 ${JSON.stringify(ell)}`);
      await check(p, 'kouchi-top', tag);
      await p.click('실전 상황', 500);
      await p.click('되치기', 500);
      const text = await body(p);
      expect(!META.test(text), `${tag} 상세에 편집용 메모 없음 ${(text.match(META) ?? [''])[0]}`);
      expect(!text.includes("IJF는 '뒤 또는 오른쪽 뒤'"), `${tag} 무너뜨리기 방향 괄호 없음`);
      expect(text.includes('안뒤축되치기'), `${tag} 되치기 이름은 남고 피하는 법은 감춤`);
      await p.scrollTo('실전 상황', 400);
      await check(p, 'kouchi-situations', tag);
      await p.scrollTo('되치기', 400);
      await check(p, 'kouchi-counters', tag);
      // 낱말 밑줄은 항목마다(결정 7): 안전 칸의 낙법 두 줄
      await p.click('안전', 500);
      const ukemi = await p.eval(`[...document.querySelectorAll('button[data-term="ukemi"]')].filter((b) => b.getBoundingClientRect().height > 0).length`);
      expect(ukemi >= 2, `${tag} 안전 칸 「낙법」 밑줄 ${ukemi}곳(항목마다)`);
      await p.scrollTo('안전', 400);
      await check(p, 'kouchi-safety', tag);
      // 낱말 풀이: 장심(결정 4)
      const hasShoshin = await p.eval(`(() => { const b = [...document.querySelectorAll('button[data-term="shoshin"]')].find((x) => x.getBoundingClientRect().height > 0); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; })()`);
      await sleep(900);
      const sheet = await body(p);
      expect(hasShoshin && sheet.includes('손바닥이나 발바닥의 한가운데'), `${tag} 「장심」 밑줄 → 낱말 풀이`);
      await check(p, 'term-shoshin', tag);
      await p.close();
    }

    // ── 비교 시트(결정 3) ──
    {
      const p = await open('#/tech/ko-uchi-gari', size);
      await sleep(800);
      await p.click('헷갈리는 기술', 1500);
      let text = await body(p);
      expect(text.includes('안다리후리기는 오른다리로 상대 왼다리를') && !text.includes('아래 칸을 나란히'), `${tag} 차이 문장 있는 묶음: 차이 문장 그대로`);
      await check(p, 'compare-with-diff', tag);
      await p.close();

      const q = await open('#/tech/ko-uchi-gari', size);
      await sleep(800);
      await q.eval('window.__JUDO_TEST_NO_DIFFERENCES__ = true; true');
      await q.click('헷갈리는 기술', 1500);
      text = await body(q);
      expect(text.includes('아래 칸을 나란히 비교해 보세요. 더 궁금하면 사범님께 물어봐요.') && /\n한 줄\n/.test(text), `${tag} 차이 문장 없는 묶음(흉내): 「아래 칸을 나란히 비교해 보세요…」`);
      await q.eval(`(() => { const sheet = document.querySelector('.astryx-bottom-sheet'); const n = [...sheet.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent.trim() === '무엇이 다른지'); n?.scrollIntoView({ block: 'start' }); return true; })()`);
      await sleep(400);
      await check(q, 'compare-no-diff', tag);
      await q.close();
    }

    // ── 「안뒷축」 검색(결정 5) ──
    {
      const p = await open('#/tech', size);
      await sleep(600);
      await p.eval(`(() => { const el = document.querySelector('input[type="search"], input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '안뒷축'); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
      await sleep(800);
      const text = await body(p);
      expect(text.includes('안뒤축후리기') && !text.includes('맞는 기술이 없어요'), `${tag} 「안뒷축」으로 안뒤축후리기`);
      await check(p, 'search-anduitchuk', tag);
      await p.close();
    }

    // ── 첫 홈 카드(결정 6) ──
    {
      const p = await browser.newPage({ width: size.width, height: size.height });
      await p.goto(`${BASE}/#/`, 300);
      await p.eval('localStorage.clear(); true');
      await p.goto(`${BASE}/#/`, 1500);
      const variants = await p.eval(`(() => {
        const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t);
        const browse = find('배운 기술 찾아보기');
        const first = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('첫 기록 남기기'));
        return { browse: browse?.closest('[data-variant]')?.getAttribute('data-variant') ?? browse?.getAttribute('data-variant'), first: first?.closest('[data-variant]')?.getAttribute('data-variant') ?? first?.getAttribute('data-variant'), browseH: Math.round(browse?.getBoundingClientRect().height ?? 0) };
      })()`);
      expect(variants.browse === 'ghost' && variants.first === 'primary' && variants.browseH >= 44, `${tag} 카드 안 찾아보기는 ghost(높이 ${variants.browseH}), 「첫 기록 남기기 · 30초」만 primary ${JSON.stringify(variants)}`);
      await check(p, 'first-home', tag);
      await p.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
