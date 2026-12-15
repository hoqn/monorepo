#!/usr/bin/env node
/**
 * `docs/content/video-scene-check.md` 「표」의 「S씨 확인」 줄로 `src/lib/youtube.ts`의 `VIDEO_SCENES` 블록을 다시 쓴다.
 *   node scripts/scene-data-from-table.mjs
 * 「바로 가기」 칸이 「바로 가기」인 장면만 `isShortcut`. 표와 데이터가 같은지는 `video-scene-table.test.ts`가 본다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const md = readFileSync(join(ROOT, 'docs', 'content', 'video-scene-check.md'), 'utf8');
const by = new Map();
for (const l of md.slice(md.indexOf('## 표')).split('\n')) {
  if (!/^\| .+ \(`[\w-]{11}`\) \| (장면|단계) \|/.test(l)) continue;
  const c = l.slice(2, -2).split(' | ');
  if (c[10] !== 'S씨 확인') continue;
  const id = /`([\w-]{11})`/.exec(c[0])[1];
  if (!by.has(id)) by.set(id, { name: c[0].replace(/ \(`.*$/, ''), marks: [] });
  by.get(id).marks.push(
    `{ at: ${Number(c[4])}, label: '${c[3]}', kind: '${c[1] === '장면' ? 'scene' : 'step'}'${c[9] === '바로 가기' ? ', isShortcut: true' : ''} }`,
  );
}
let block = 'export const VIDEO_SCENES: Readonly<Record<string, readonly VideoMark[]>> = {\n';
for (const [id, v] of by) block += `  // ${v.name}\n  '${id}': [\n${v.marks.map((m) => `    ${m},`).join('\n')}\n  ],\n`;
block += '};';
const file = join(ROOT, 'src', 'lib', 'youtube.ts');
const src = readFileSync(file, 'utf8');
const start = src.indexOf('export const VIDEO_SCENES');
const end = src.indexOf('\n};', start) + 3;
writeFileSync(file, src.slice(0, start) + block + src.slice(end));
console.log(`VIDEO_SCENES: ${[...by.values()].map((v) => `${v.name} ${v.marks.length}`).join(', ')}`);
