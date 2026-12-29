/**
 * 기술마다 공유 미리보기 이미지(1200×630)를 빌드 때 만든다. 글꼴은 빌드에만 쓰는 Pretendard(OFL)이고
 * 페이지에는 싣지 않는다. Pretendard에 한자가 없어 한자 대신 로마자를 쓴다.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { ALL_TECHNIQUES, buildTechniquePage, plain, type TechniquePage } from '../../../lib/technique-page';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('pretendard/package.json').replace(/package\.json$/, 'dist/public/static/');
const bold = readFileSync(`${fontDir}Pretendard-Bold.otf`);
const regular = readFileSync(`${fontDir}Pretendard-Regular.otf`);

export const getStaticPaths: GetStaticPaths = () =>
  ALL_TECHNIQUES.map((t) => ({ params: { id: t.id }, props: { page: buildTechniquePage(t) } }));

type Node = { type: string; props: { style?: Record<string, unknown>; children?: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

export const GET: APIRoute = async ({ props }) => {
  const page = (props as { page: TechniquePage }).page;
  // 조용한 언어 v3: 흰 바탕, 먹 글자, 분류는 회색(t2) 글자. 빨강은 「시합 금지」에만
  const INK = '#16181D';
  const T2 = '#5F6570';
  const RED = '#B3261E';
  const glance = page.glance ? plain(page.glance) : '';
  const tree = h(
    'div',
    { width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 80px 64px', background: '#FFFFFF', color: INK, fontFamily: 'Pretendard' },
    [
      h('div', { display: 'flex', alignItems: 'center', gap: 14, fontSize: 30, fontWeight: 700, color: T2 }, [
        h('div', {}, page.categoryLabel),
        page.isForbidden ? h('div', { color: T2, fontWeight: 400 }, '·') : h('div', {}, ''),
        page.isForbidden ? h('div', { color: RED }, '시합 금지') : h('div', {}, ''),
      ]),
      h('div', { display: 'flex', flexDirection: 'column', gap: 14 }, [
        h('div', { fontSize: 104, fontWeight: 700, letterSpacing: -3, lineHeight: 1.1 }, page.ko),
        h('div', { fontSize: 36, color: T2 }, `${page.jp} · ${page.romaji}`),
        glance ? h('div', { fontSize: 34, lineHeight: 1.45, marginTop: 12, maxWidth: 1000, wordBreak: 'keep-all' }, glance) : h('div', {}, ''),
      ]),
      h('div', { display: 'flex', fontSize: 36, fontWeight: 700, letterSpacing: -1, color: INK }, 'JudoKit'),
    ],
  );
  const svg = await satori(tree as never, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Pretendard', data: regular, weight: 400, style: 'normal' },
      { name: 'Pretendard', data: bold, weight: 700, style: 'normal' },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
