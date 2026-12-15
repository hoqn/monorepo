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

const SIZES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
];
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
        console.log(file);
        await p.close();
      }
    }
  }
} finally {
  await browser.close();
}
