#!/usr/bin/env node
/**
 * `check-sw-update.mjs`에 넘길 「옛 빌드」와 「새 빌드」를 지금 코드로 만든다. GitHub Pages와 같은 BASE_PATH.
 * 두 빌드는 main.tsx 끝에 붙인 한 줄(`globalThis.__swCheck`)만 달라 파일 이름(해시)과 사전 캐시 목록이 바뀐다.
 * 소스 파일은 건드리지 않는다(이 빌드 안에서만 붙인다).
 *
 *   node scripts/build-sw-pair.mjs <옛 빌드 폴더> <새 빌드 폴더>
 */
import { build } from 'vite';

const [oldDir, newDir] = process.argv.slice(2);
if (oldDir === undefined || newDir === undefined) {
  console.error('쓰는 법: node scripts/build-sw-pair.mjs <옛 빌드 폴더> <새 빌드 폴더>');
  process.exit(2);
}
process.env.BASE_PATH = '/monorepo/judo-log/';
for (const [outDir, mark] of [
  [oldDir, 'old'],
  [newDir, 'new'],
]) {
  await build({
    logLevel: 'warn',
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: 'sw-check-mark',
        transform(code, id) {
          if (!id.endsWith('/src/main.tsx')) return null;
          return `${code}\nglobalThis.__swCheck = ${JSON.stringify(mark)};\n`;
        },
      },
    ],
  });
  console.log(`${mark}: ${outDir}`);
}
