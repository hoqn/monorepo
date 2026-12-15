#!/usr/bin/env node
/**
 * 디자인 전체 개편 전후 비교용 캡처. 320×568·390×844, 밝음·어두움에서 홈·기술 목록·기술 상세·용어 풀이를 찍는다.
 *
 *   node scripts/shoot-redesign-base.mjs [기준 주소] [접두어]
 *   # docs/redesign/<접두어>-<폭>-<화면>.png(밝음), <접두어>-dark-<폭>-<화면>.png(어두움)
 *
 * 접두어 기본값은 before. 개편 뒤에는 after로 찍어 나란히 본다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const PREFIX = process.argv[3] ?? 'before';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'redesign');
mkdirSync(OUT, { recursive: true });

// WIDTHS=320,375 처럼 주면 그 폭만(높이는 폭에 맞춰 568 / 812 / 844)
const HEIGHT_OF = { 320: 568, 375: 812, 390: 844 };
const SIZES = (process.env.WIDTHS ?? '320,390').split(',').map((w) => ({ width: Number(w), height: HEIGHT_OF[w] ?? 844 }));
let failed = 0;
/** 누르는 것(버튼·탭) 중 높이 44px 미만(shoot-browse.mjs와 같은 기준) */
const SMALL_TARGETS = `(() => [...document.querySelectorAll('button, [role="button"], [role="tab"], [role="radio"]')]
  .filter((n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && n.closest('[hidden], [inert]') === null; })
  .filter((n) => n.getBoundingClientRect().height < 43.5)
  .map((n) => (n.getAttribute('aria-label') || n.textContent.trim()).slice(0, 20) + ' ' + Math.round(n.getBoundingClientRect().height)))()`;
const SCREENS = [
  { name: 'home', hash: '#/' },
  { name: 'tech-list', hash: '#/tech' },
  { name: 'tech-detail', hash: '#/tech/o-soto-gari' },
  { name: 'glossary', hash: '#/tech/glossary' },
];

const SCHEMES = ['light', 'dark'];

const browser = await launch();
try {
  for (const scheme of SCHEMES) {
    for (const { width, height } of SIZES) {
      for (const { name, hash } of SCREENS) {
        const p = await browser.newPage({ width, height });
        await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
        await seed(p, BASE, fixtureState({ autoplayVideo: false }));
        await p.goto(`${BASE}/${hash}`, 2500);
        const file = join(OUT, `${PREFIX}${scheme === 'dark' ? '-dark' : ''}-${width}-${name}.png`);
        await p.screenshot(file);
        const o = await p.overflow();
        const small = await p.eval(SMALL_TARGETS);
        const ok = o.ok && small.length === 0;
        if (!ok) failed += 1;
        console.log(
          `${ok ? '  ok  ' : '실패  '}${file}${o.ok ? '' : ` 넘침 ${JSON.stringify(o.offenders)}`}${small.length === 0 ? '' : ` 44px 미만 ${JSON.stringify(small)}`}`,
        );
        await p.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (failed > 0) process.exit(1);
