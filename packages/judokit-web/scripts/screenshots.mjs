/**
 * 네 기준 페이지를 360·768·1440px, 라이트·다크로 찍는다. 헤드리스 Chrome(임시 프로필)을 쓴다.
 * 사용: node scripts/screenshots.mjs <출력 폴더> [기준 주소]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2];
const base = process.argv[3] ?? 'http://localhost:4321';
if (!out) throw new Error('출력 폴더를 주세요');
mkdirSync(out, { recursive: true });

const pages = ['o-soto-gari', 'ude-hishigi-waki-gatame', 'ashi-garami', 'uki-otoshi'];
const widths = [360, 768, 1440];
const schemes = ['light', 'dark'];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const scheme of schemes) {
  for (const width of widths) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const external = [];
    page.on('request', (r) => { if (!r.url().startsWith(base)) external.push(r.url()); });
    for (const id of pages) {
      await page.goto(`${base}/techniques/${id}/`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: `${out}/${id}-${width}-${scheme}.png`, fullPage: true });
      await page.screenshot({ path: `${out}/${id}-${width}-${scheme}-top.png`, fullPage: false });
    }
    if (external.length) console.log('외부 요청', scheme, width, external);
    await ctx.close();
  }
}
await browser.close();
console.log('done');
