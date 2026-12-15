#!/usr/bin/env node
/**
 * 영상을 직접 눌러 재생/멈춤이 되는지(6차 써 보기 5). 실제 YouTube, 헤드리스 375×812·320×568.
 *   node scripts/check-video-click.mjs [주소]
 * 플레이어 앞에 앱이 겹친 것이 없는지(영상 칸 9곳의 elementFromPoint가 iframe인가)와,
 * 진짜 마우스 누름(Input.dispatchMouseEvent)을 영상 가운데에 보내 YouTube가 멈추고(2) 다시 트는지(1)를 본다.
 * 자동 재생을 끈 사람(기본값)은 재생 전 정지 화면에서 「재생」 단추 밖 썸네일을 눌러도 틀어지는지 본다.
 * 기대와 다르면 실패로 끝난다.
 */
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const STATE = `(() => { try { return YT.get(document.querySelector('[data-video-stage] iframe').id).getPlayerState(); } catch { return null; } })()`;
/** 영상 칸 3×3 자리에서 맨 위에 있는 요소. iframe이 아니면 앞을 가린 것이다 */
const HITS = `(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect();
  const out = [];
  for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
    const el = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
    out.push(el === null ? 'null' : el.tagName + (el.tagName === 'IFRAME' ? '' : '.' + (el.getAttribute('style') ?? '')));
  }
  return { hits: out, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`;

const browser = await launch();
async function until(p, ok, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await p.eval(STATE);
    if (ok(v)) return v;
    await sleep(100);
  }
  return await p.eval(STATE);
}
try {
  for (const [w, h] of [
    [375, 812],
    [320, 568],
  ]) {
    const p = await browser.newPage({ width: w, height: h });
    await seed(p, BASE, fixtureState({ autoplayVideo: true }));
    await p.goto(`${BASE}/#/tech/seoi-nage`, 1500);
    await p.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'center' }); true`);
    const playing = await until(p, (v) => v === 1, 30000);
    // YouTube 시작 표시가 사라지고 덮개가 걷힐 때까지
    await sleep(5500);
    const { hits, x, y } = await p.eval(HITS);
    expect(playing === 1 && hits.every((t) => t === 'IFRAME'), `${w}: 재생 중 영상 칸 9곳 모두 맨 위가 iframe (${hits.join(', ')})`);
    const tap = async () => {
      await p.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await p.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await p.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    };
    await tap();
    const paused = await until(p, (v) => v === 2, 3000);
    expect(paused === 2, `${w}: 영상 가운데를 누르면 멈춘다 (상태 ${paused})`);
    await sleep(800);
    const label = await p.eval(`(() => { const b = [...document.querySelectorAll('[aria-label="영상 도구"] button')][2]; return b.getAttribute('aria-label') ?? b.innerText.trim(); })()`);
    expect(label === '재생', `${w}: 영상을 눌러 멈추면 도구 줄 가운데도 「재생」 (${label})`);
    await tap();
    const resumed = await until(p, (v) => v === 1, 3000);
    expect(resumed === 1, `${w}: 한 번 더 누르면 다시 재생 (상태 ${resumed})`);
    await p.close();
  }
  // 자동 재생 끔(기본값): 정지 화면의 단추 밖 자리(왼쪽 위)를 눌러도 튼다
  {
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/tech/seoi-nage`, 1500);
    await p.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'center' }); true`);
    const at = await p.eval(`(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect();
      const x = r.left + r.width * 0.15, y = r.top + r.height * 0.2; const el = document.elementFromPoint(x, y);
      return { x, y, onButton: el?.closest('button') !== null, before: document.querySelector('[data-video-stage] iframe') !== null }; })()`);
    expect(!at.onButton && !at.before, `자동 재생 끔: 누르기 전 플레이어 없음, 누를 자리는 「재생」 단추 밖 (${JSON.stringify(at)})`);
    await p.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await p.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1 });
    await p.cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1 });
    const started = await until(p, (v) => v === 1, 30000);
    expect(started === 1, `자동 재생 끔: 썸네일을 누르면 재생이 시작된다 (상태 ${started})`);
    await p.close();
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
