#!/usr/bin/env node
/**
 * 디자인 개편 2단계(스펙 11) 바꾼 화면 캡처. 폭 320(×568)·390(×844), 밝음·어두움.
 *
 *   node scripts/shoot-redesign-2.mjs [기준 주소]   # docs/redesign-2/after[-dark]-<폭>-<화면>.png
 *
 * 화면: 빠른 기록·복습(답)·정리·대련 목표·설정·기본기·비교 시트 7개는 네 벌, 정리 끝은 320 두 벌(30장 이하).
 * 찍으면서 가로 넘침과 큰 문장 글자 크기(복습 앞면·기록 질문·목표 문장 26px, 320에서 24px)를 본다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'redesign-2');
mkdirSync(OUT, { recursive: true });

const SIZES = [
  [320, 568],
  [390, 844],
];
const SCHEMES = ['light', 'dark'];

/** 큰 문장 글자 크기: 보이는 h1 중 글자가 맞는 것 */
const titleSize = (p, text) =>
  p.eval(`(() => {
    const n = [...document.querySelectorAll('h1, p, span, div')].find((x) => x.children.length === 0 && x.textContent.trim().startsWith(${JSON.stringify(text)}));
    return n ? parseFloat(getComputedStyle(n).fontSize) : null;
  })()`);

/** [이름, 주소, 연 뒤 할 일, 글자 크기를 볼 문장(앞부분)] */
const SCREENS = [
  ['log', '#/log', null, '오늘 뭐 배웠어요?'],
  ['review', '#/review', async (p) => p.click('답 확인', 800), null],
  ['organize', '#/organize', null, null],
  [
    'plan',
    '#/plan?moment=defend',
    async (p) => {
      await p.click('밭다리후리기', 800);
    },
    '밭다리 오면',
  ],
  ['settings', '#/settings', null, null],
  ['basics', '#/tech/basics', null, null],
  ['compare', '#/tech/seoi-nage/vs', null, null],
];

const browser = await launch();
let failed = 0;
const open = async (width, height, scheme) => {
  const p = await browser.newPage({ width, height });
  await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  await seed(p, BASE, fixtureState({ autoplayVideo: false }));
  return p;
};
const finish = async (p, file, label) => {
  const o = await p.overflow();
  if (!o.ok) failed += 1;
  await p.screenshot(join(OUT, file));
  console.log(`${o.ok ? '  ok  ' : '실패  '}${file}${label}${o.ok ? '' : ` 넘침 ${o.sw}>${o.vw}`}`);
  await p.close();
};

try {
  for (const scheme of SCHEMES) {
    for (const [width, height] of SIZES) {
      const prefix = `after${scheme === 'dark' ? '-dark' : ''}-${width}`;
      for (const [name, hash, act, title] of SCREENS) {
        const p = await open(width, height, scheme);
        await p.goto(`${BASE}/${hash}`, 2000);
        if (act !== null) await act(p);
        await sleep(600);
        let label = '';
        if (title !== null) {
          const size = await titleSize(p, title);
          const want = width === 320 ? 24 : 26;
          if (size === null || Math.abs(size - want) > 0.5) failed += 1;
          label = ` · 「${title}」 ${size}px(${want}px이어야)`;
        }
        await finish(p, `${prefix}-${name}.png`, label);
      }
      // 정리 끝(남색 체크): 320만
      if (width === 320) {
        const p = await open(width, height, scheme);
        await p.goto(`${BASE}/#/organize`, 2000);
        for (let i = 0; i < 10; i += 1) {
          const done = await p.eval(`document.body.innerText.includes('이번 주로')`);
          if (done) break;
          // 이름 없이 적은 것은 건너뛰고, 정리 글은 한 줄 적어 넘긴다
          await p.eval(`(() => {
            const el = document.querySelector('textarea');
            if (!el) return false;
            Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, '앞으로 끌어내고 돌기');
            el.dispatchEvent(new Event('input', { bubbles: true }));
            return true;
          })()`);
          await sleep(300);
          const next = await p.eval(`(() => {
            const want = ['모르겠어요, 넘어갈게요', '다음 기술', '정리 끝내기', '다음', '건너뛰기'];
            const b = [...document.querySelectorAll('footer button, button')].find((x) => want.includes(x.textContent.trim()) && !x.disabled);
            if (!b) return null;
            b.click();
            return b.textContent.trim();
          })()`);
          if (next === null) break;
          await sleep(1200);
        }
        await sleep(600);
        await finish(p, `${prefix}-handoff.png`, '');
      }
    }
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.log(`실패 ${failed}`);
  process.exit(1);
}
