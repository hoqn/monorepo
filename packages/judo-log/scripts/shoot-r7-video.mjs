#!/usr/bin/env node
/**
 * 7라운드 YouTube 제보 확인(헤드리스 Chrome, 실제 YouTube). 375×812, 밭다리후리기 자동 재생.
 *
 *   node scripts/shoot-r7-video.mjs [기준 주소]   # docs/design-pass/r7-video-*.png
 *
 * 1. 재생 시작(PLAYING) 뒤 0.5·1.5·3·5초에 찍고 덮개(정지 화면)가 덮여 있는지 잰다. 5초에는 걷혀 있어야 한다.
 * 2. getCurrentTime: 첫 재생이 인트로 건너뛰기 지점 이후에서 시작하는지, 끝까지 간 뒤 다시 그 지점으로 돌아오는지.
 * 3. 「인트로 건너뛰기」를 끄면 0초로, 켜면 건너뛰기 지점으로 가는지.
 * 4. 「멈춤」을 누르면 덮개와 「재생」이 다시 덮이는지(YouTube 일시정지 화면을 가린다).
 */
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
const SKIP = 2;

const browser = await launch();
const failures = [];
const log = (m) => console.log(`  ${m}`);
try {
  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, fixtureState());
  await p.goto(`${BASE}/#/tech/o-soto-gari`, 0);
  const pl = `YT.get(document.querySelector('[data-video-stage] iframe').id)`;
  const state = () => p.eval(`(() => { try { return ${pl}.getPlayerState(); } catch { return null; } })()`);
  const time = () => p.eval(`${pl}.getCurrentTime()`);
  /** 덮개(정지 화면 img를 품은 층)의 opacity */
  const poster = () =>
    p.eval(`(() => { const img = document.querySelector('[data-video-stage] img'); return img ? Number(getComputedStyle(img.parentElement).opacity) : null; })()`);

  let t0 = null;
  for (let i = 0; i < 400 && t0 === null; i += 1) {
    if ((await state()) === 1) t0 = Date.now();
    else await sleep(25);
  }
  if (t0 === null) throw new Error('재생이 시작되지 않았어요(YouTube 연결 확인)');
  const first = await time();
  log(`첫 재생 시점 ${first.toFixed(2)}초 (건너뛰기 ${SKIP}초)`);
  if (first < SKIP - 0.1) failures.push(`첫 재생이 인트로 앞(${first})에서 시작`);
  await p.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'center' })`);

  for (const t of [0.5, 1.5, 3, 5]) {
    const wait = t * 1000 - (Date.now() - t0);
    if (wait > 0) await sleep(wait);
    const o = await poster();
    await p.screenshot(join(OUT, `r7-video-${String(t).replace('.', '_')}s.png`));
    log(`시작 뒤 ${t}초: 덮개 opacity ${o} · 영상 ${(await time()).toFixed(2)}초`);
    if (t < 4 && o !== 1) failures.push(`${t}초에 덮개가 벌써 걷혔어요(${o})`);
    if (t >= 5 && o !== 0) failures.push(`${t}초에 덮개가 안 걷혔어요(${o})`);
  }

  // 반복: 끝 1초 앞으로 보내고 ENDED 뒤 건너뛰기 지점으로 돌아오는지
  const duration = await p.eval(`${pl}.getDuration()`);
  await p.eval(`${pl}.seekTo(${duration - 1}, true)`);
  let looped = null;
  for (let i = 0; i < 80; i += 1) {
    await sleep(100);
    const now = await time();
    if (now < duration - 5) {
      looped = now;
      break;
    }
  }
  log(`반복 뒤 시점 ${looped?.toFixed(2)}초 (영상 길이 ${duration.toFixed(1)}초)`);
  if (looped === null || looped < SKIP - 0.1 || looped > SKIP + 1.5) failures.push(`반복이 건너뛰기 지점으로 안 돌아왔어요(${looped})`);

  // 인트로 건너뛰기 끄기/켜기
  await p.click('인트로 건너뛰기', 600);
  const off = await time();
  log(`건너뛰기 끔 → ${off.toFixed(2)}초`);
  if (off > 1.2) failures.push(`건너뛰기를 꺼도 0초로 안 갔어요(${off})`);
  await p.click('인트로 건너뛰기', 600);
  const on = await time();
  log(`건너뛰기 켬 → ${on.toFixed(2)}초`);
  if (on < SKIP - 0.1 || on > SKIP + 1.2) failures.push(`건너뛰기를 켜도 건너뛰기 지점으로 안 갔어요(${on})`);

  // 멈춤 → 덮개
  await p.click('멈춤', 800);
  const paused = await poster();
  const hasPlay = await p.eval(`!!document.querySelector('[data-video-stage] button[aria-label^="재생"]')`);
  await p.screenshot(join(OUT, 'r7-video-paused.png'));
  log(`멈춤: 덮개 opacity ${paused} · 재생 단추 ${hasPlay}`);
  if (paused !== 1 || !hasPlay) failures.push('멈춤 뒤 덮개·재생 단추가 안 덮였어요');
  await p.click('재생', 600);
  const st = await state();
  log(`다시 재생: 상태 ${st}`);
  if (st !== 1 && st !== 3) failures.push(`다시 재생이 안 됐어요(${st})`);
  const pe = await p.eval(`getComputedStyle(document.querySelector('[data-video-stage] iframe')).pointerEvents`);
  log(`iframe pointer-events: ${pe}`);
  if (pe !== 'none') failures.push('iframe을 누를 수 있어요');
  await p.close();
} finally {
  await browser.close();
}

if (failures.length > 0) {
  failures.forEach((f) => console.log(`  ✗ ${f}`));
  process.exit(1);
}
console.log('\n통과');
