/** 상호작용 확인: 키보드로 용어 풀이 열기, 포스터 누르기, 단계 시각 누르기. 사용: node scripts/interact.mjs <출력 폴더> */
import { chromium } from 'playwright';
const out = process.argv[2];
const base = 'http://localhost:4321';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const [w, scheme] of [[1440, 'light'], [360, 'dark']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.goto(`${base}/techniques/o-soto-gari/`);
  // 키보드: 첫 용어 버튼까지 Tab
  let found = false;
  for (let i = 0; i < 80 && !found; i++) {
    await page.keyboard.press('Tab');
    found = await page.evaluate(() => document.activeElement?.classList.contains('term') ?? false);
  }
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const open = await page.evaluate(() => document.querySelector('.term-pop:popover-open')?.id ?? null);
  console.log(w, '용어 팝오버 열림:', open);
  await page.screenshot({ path: `${out}/term-${w}-${scheme}.png` });
  await page.keyboard.press('Escape');
  console.log(w, 'Esc 뒤 닫힘:', await page.evaluate(() => !document.querySelector('.term-pop:popover-open')));
  // 단계 시각을 누르면 플레이어가 그 시각으로 들어온다
  await page.click('.step-time >> nth=0');
  await page.waitForTimeout(800);
  const src = await page.evaluate(() => document.querySelector('#player-o-soto-gari iframe')?.getAttribute('src'));
  console.log(w, 'iframe:', src);
  await page.screenshot({ path: `${out}/after-step-click-${w}-${scheme}.png` });
  await ctx.close();
}
await browser.close();
