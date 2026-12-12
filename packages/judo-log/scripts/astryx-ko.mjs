#!/usr/bin/env node
/**
 * Astryx 한국어 카탈로그(`@astryxdesign/core/locales/ko-KR.json`, 약 62KB — 번역가용 설명이 대부분)에서
 * 이 앱이 쓰는 컴포넌트의 문구만 뽑아 `src/data/astryx-ko.ts`를 만든다. 첫 화면 번들에 설명까지 싣지 않으려는 것.
 *
 *   node scripts/astryx-ko.mjs      # @astryxdesign/core를 올린 뒤 다시 돌릴 것
 *
 * 컴포넌트를 새로 쓰기 시작하면 아래 USED에 접두어를 더한다. 빠진 문구는 Astryx가 영어로 보여 준다(깨지지는 않는다).
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const USED = [
  'alertDialog', 'appShell', 'banner', 'button', 'calendar', 'dateInput', 'dialog', 'field', 'fileInput', 'input', 'link',
  'tabList', 'textArea', 'textInput', 'toast', 'token', 'topNav',
];

const require = createRequire(import.meta.url);
const ko = require('@astryxdesign/core/locales/ko-KR.json');
const picked = Object.fromEntries(
  Object.entries(ko)
    .filter(([key]) => USED.includes(key.split('.')[1]))
    .map(([key, entry]) => [key, entry.defaultMessage]),
);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'astryx-ko.ts');
writeFileSync(
  out,
  `// 자동 생성: node scripts/astryx-ko.mjs (손으로 고치지 말 것). Astryx ko-KR 카탈로그에서 이 앱이 쓰는 문구만.\n` +
    `export const ASTRYX_KO: Record<string, string> = ${JSON.stringify(picked, null, 2)};\n`,
);
console.log(`${Object.keys(picked).length}개 → ${out}`);
