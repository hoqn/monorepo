#!/usr/bin/env node
/**
 * 영상 멈춤이 그 프레임에 서는지(기술 찾아보기 2차 다듬기 1). 실제 YouTube, 헤드리스 375×812(도구 줄은 320×568도).
 *   node scripts/check-video-pause.mjs [주소]
 * 업어치기 영상의 60초 안 던지기 장면(16초 무렵)에서 멈추고, 멈추기 직전·직후의 영상 칸을 잘라 docs/design-pass에 남긴다.
 *   video-pause-1-before.png  멈추기 직전(재생 중)
 *   video-pause-2-after.png   멈춘 직후(0.3초)
 *   video-pause-3-hold.png    멈추고 1.5초 뒤(덮개가 다시 덮이지 않는가)
 *   video-pause-4-step.png    +0.2초 세 번
 *   video-pause-5-resume.png  재생으로 이어서
 *   video-pause-6-quick-pause.png  이어 틀고 1초 만에 멈춤(YouTube 표시가 사라진 뒤 그 자리에 선다)
 *   video-tools-{375|320}-{off|on}-{playing|paused}.png  도구 줄(0.5배 끔/켬 × 재생 중/멈춤)
 *   video-scrub-1-drag.png / video-scrub-2-drag.png  영상 막대를 끄는 중(스펙 9-2-1, 서로 다른 프레임)
 *   video-scrub-3-release.png  놓은 자리에 멈춘 프레임
 * 영상 막대(스펙 9 확인 4): 덮개 전 흐림 → 걷힌 뒤 살아남, 재생 중 끌면 멈춤, 끄는 동안 프레임이 바뀜, 놓은 자리에 멈춤, 이어서 +0.2초가 그 자리 + 0.2초.
 * 도구 줄은 어느 폭에서도 한 줄·넘침 없음·44px이고, 단추 글자가 말줄임되지 않는다(글자 칸 scrollWidth <= clientWidth).
 * 기대와 다르면 실패로 끝난다.
 */
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const PROBE = `(() => { try {
  const x = YT.get(document.querySelector('[data-video-stage] iframe').id);
  const img = document.querySelector('[data-video-stage] img');
  return { t: Math.round(x.getCurrentTime() * 100) / 100, state: x.getPlayerState(),
    poster: img ? Number(getComputedStyle(img.parentElement).opacity) : null,
    status: document.querySelector('[data-video-stage] [role="status"]')?.innerText ?? null };
} catch { return null; } })()`;
const BAR = `(() => { const g = document.querySelector('[aria-label="영상 도구"]'); const bs = [...g.querySelectorAll('button')];
  return { rows: new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top))).size,
    right: Math.round(Math.max(...bs.map((b) => b.getBoundingClientRect().right))), vw: innerWidth,
    minH: Math.round(Math.min(...bs.map((b) => b.getBoundingClientRect().height))),
    minW: Math.round(Math.min(...bs.map((b) => b.getBoundingClientRect().width))),
    labels: bs.map((b) => (b.innerText.trim() || '·') + '/' + (b.getAttribute('aria-label') ?? b.innerText.trim())),
    texts: bs.flatMap((b) => [...b.querySelectorAll('*')].filter((n) => n.children.length === 0 && n.textContent.trim() !== '')
      .map((n) => ({ t: n.textContent.trim(), sw: n.scrollWidth, cw: n.clientWidth, ellipsis: getComputedStyle(n).textOverflow === 'ellipsis' }))) }; })()`;
/** 영상 막대 손잡이와 막대 줄(누르는 자리) */
const SLIDER = `(() => { const th = document.querySelector('[role="slider"]'); if (!th) return null;
  let track = th.parentElement; while (track && track.getBoundingClientRect().width < innerWidth * 0.6) track = track.parentElement;
  const r = track.getBoundingClientRect(); const lb = document.getElementById(th.getAttribute('aria-labelledby') ?? '');
  return { name: th.getAttribute('aria-label') ?? lb?.textContent ?? null, now: Number(th.getAttribute('aria-valuenow')), text: th.getAttribute('aria-valuetext'),
    max: Number(th.getAttribute('aria-valuemax')), disabled: th.getAttribute('aria-disabled') === 'true',
    x: r.left, w: r.width, y: r.top + r.height / 2, h: Math.round(r.height) }; })()`;
/** 단추 글자가 다 보이는가(말줄임 없음) */
const textsFit = (bar) => bar.texts.every((x) => x.sw <= x.cw);
const textsLine = (bar) => bar.texts.map((x) => `${x.t} ${x.sw}/${x.cw}`).join(', ');

const browser = await launch();
async function open(size) {
  const p = await browser.newPage(size);
  await seed(p, BASE, fixtureState({ autoplayVideo: true }));
  await p.goto(`${BASE}/#/tech/seoi-nage`, 1500);
  return p;
}
async function until(p, ok, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await p.eval(PROBE);
    if (v !== null && ok(v)) return v;
    await sleep(100);
  }
  return null;
}
/** 영상 칸만 잘라 찍는다 */
async function shotStage(p, name) {
  const r = await p.eval(`(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
  const { data } = await p.cdp('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 2 } });
  writeFileSync(join(OUT, name.startsWith('scrub-') ? `video-${name}.png` : `video-pause-${name}.png`), Buffer.from(data, 'base64'));
}

try {
  const p = await open({ width: 375, height: 812 });
  await p.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'center' }); true`);
  // 「영상 준비 중」은 재생이 시작되면 사라진다
  const started = await until(p, (v) => v.state === 1, 30000);
  await sleep(300);
  const atStart = await p.eval(PROBE);
  expect(started !== null && atStart.status === null, `재생이 시작되면 「영상 준비 중」이 없다 (${JSON.stringify(atStart)})`);
  const early = await p.eval(SLIDER);
  expect(early !== null && early.disabled, `덮개가 걷히기 전에는 막대가 흐리다(처음부터 자리는 있다) (${JSON.stringify(early)})`);
  const stageEarly = await p.eval(`Math.round(document.querySelector('[aria-label="영상 도구"]').getBoundingClientRect().top)`);
  const bar = await p.eval(BAR);
  expect(bar.rows === 1 && bar.right <= bar.vw - 16 && bar.minH >= 44 && bar.minW >= 44, `375 도구 한 줄·넘침 없음·44px (${JSON.stringify(bar)})`);
  expect(
    bar.labels.join(' ') === '0.5배/0.5배 −0.2초/0.2초 뒤로 멈춤/멈춤 +0.2초/0.2초 앞으로 소리/소리',
    `도구 순서와 이름 (${bar.labels.join(' ')})`,
  );

  await sleep(5000);
  const live = await p.eval(SLIDER);
  const stageLate = await p.eval(`Math.round(document.querySelector('[aria-label="영상 도구"]').getBoundingClientRect().top)`);
  expect(!live.disabled && live.max > 60 && live.name === '영상 위치', `덮개가 걷히면 막대가 살아난다, 길이 ${live.max}초, 이름 「${live.name}」 (${live.text})`);
  expect(stageEarly === stageLate, `막대가 살아나도 도구 줄이 밀리지 않는다 (${stageEarly} → ${stageLate})`);
  await sleep(1000);
  const moved = await p.eval(SLIDER);
  expect(moved.now > live.now, `재생 중 손잡이가 따라간다 (${live.text} → ${moved.text})`);

  // 던지기 장면(16초 무렵)까지
  await until(p, (v) => v.state === 1 && v.t >= 16, 40000);
  await shotStage(p, '1-before');
  const before = await p.eval(PROBE);
  await p.click('멈춤', 300);
  await shotStage(p, '2-after');
  const after = await p.eval(PROBE);
  await sleep(1200);
  await shotStage(p, '3-hold');
  const hold = await p.eval(PROBE);
  console.log(`     직전 ${JSON.stringify(before)} → 직후 ${JSON.stringify(after)} → 1.5초 뒤 ${JSON.stringify(hold)}`);
  expect(after.state !== 1 && Math.abs(after.t - before.t) < 0.5, `멈추면 그 시각에 선다 (${before.t} → ${after.t})`);
  expect(after.poster < 0.1 && hold.poster < 0.1, `멈춘 뒤 정지 화면(처음 장면)이 다시 덮지 않는다 (덮개 ${after.poster} → ${hold.poster})`);
  const paused = await p.eval(BAR);
  expect(paused.rows === 1 && paused.labels[2] === '재생/재생', `멈춰도 한 줄, 가운데만 「재생」 (${paused.labels.join(' ')})`);

  for (let i = 0; i < 3; i += 1) await p.click('0.2초 앞으로', 500);
  const stepped = await p.eval(PROBE);
  await shotStage(p, '4-step');
  expect(Math.abs(stepped.t - (hold.t + 0.6)) < 0.15 && stepped.state !== 1, `+0.2초 세 번 = 0.6초 앞, 멈춘 채 (${hold.t} → ${stepped.t})`);

  await p.click('재생', 900);
  const resumed = await until(p, (v) => v.state === 1, 5000);
  const coveredOnResume = await p.eval(PROBE);
  await sleep(5000);
  const revealedAgain = await p.eval(PROBE);
  await shotStage(p, '5-resume');
  expect(
    // YouTube API 정책(RMF 「Overlays and frames」): 이어 틀 때도 플레이어 앞을 덮지 않는다(docs/content/youtube-policy-check.md)
    resumed !== null && coveredOnResume.poster < 0.1 && revealedAgain.state === 1 && revealedAgain.poster < 0.1,
    `「재생」으로 이어서 틀고, 플레이어 앞을 덮지 않는다 (${coveredOnResume.poster} → ${revealedAgain.poster})`,
  );

  // 이어서 튼 직후(YouTube 표시가 떠 있을 때) 멈추면: 표시가 사라지길 기다렸다가 누른 자리에 선다
  await sleep(1000);
  const pressedAt = (await p.eval(PROBE)).t;
  await p.click('멈춤', 0);
  await sleep(5500);
  const late = await p.eval(PROBE);
  await shotStage(p, '6-quick-pause');
  expect(late.state !== 1 && Math.abs(late.t - pressedAt) < 0.5 && late.poster < 0.1, `이어 틀고 1초 만에 멈춰도 누른 자리(${pressedAt})에 서서 프레임이 보인다 (${JSON.stringify(late)})`);
  await p.click('재생', 900);
  await until(p, (v) => v.state === 1, 5000);

  // 재생 중에 ‹ ›를 누르면 멈춘 뒤 그만큼 옮긴다
  await sleep(5500);
  const playingAt = await p.eval(PROBE);
  await p.click('0.2초 뒤로', 600);
  const back = await p.eval(PROBE);
  expect(back.state !== 1 && back.t < playingAt.t + 0.3 && back.poster < 0.1, `재생 중 −0.2초 → 멈추고 뒤로 (${playingAt.t} → ${back.t})`);

  // 영상 막대(스펙 9-2-1): 재생 중에 끌면 멈추고, 끄는 동안 프레임이 바뀌고, 놓은 자리에 멈춘다. 이어서 +0.2초는 그 자리부터
  await p.click('재생', 900);
  await until(p, (v) => v.state === 1, 5000);
  await sleep(5500);
  const sl = await p.eval(SLIDER);
  const xAt = (sec) => sl.x + (sec / sl.max) * sl.w;
  const path = [12, 16, 20, 24, 28, 32, 36].map(xAt);
  const during = [];
  await p.drag({
    x0: xAt(10),
    y: sl.y,
    points: path,
    stepMs: 300,
    onMove: async (i) => {
      const v = await p.eval(PROBE);
      during.push({ t: v.t, state: v.state });
      if (i === 1) await shotStage(p, 'scrub-1-drag');
      if (i === 5) await shotStage(p, 'scrub-2-drag');
    },
  });
  console.log(`     끄는 중 ${JSON.stringify(during)}`);
  expect(during.every((d) => d.state !== 1), '끄는 동안 영상은 멈춰 있다');
  expect(new Set(during.map((d) => Math.round(d.t))).size >= 4, `끄는 동안 프레임이 손잡이를 따라 바뀐다 (${during.map((d) => d.t).join(' → ')})`);
  await sleep(800);
  const releasedSlider = await p.eval(SLIDER);
  const released = await p.eval(PROBE);
  await shotStage(p, 'scrub-3-release');
  expect(
    released.state !== 1 && Math.abs(released.t - releasedSlider.now) < 0.15 && released.poster < 0.1,
    `놓은 자리(${releasedSlider.text})에 멈춘 프레임 (${JSON.stringify(released)})`,
  );
  await p.click('0.2초 앞으로', 600);
  const afterScrub = await p.eval(PROBE);
  const afterSlider = await p.eval(SLIDER);
  expect(
    Math.abs(afterScrub.t - (releasedSlider.now + 0.2)) < 0.1 && Math.abs(afterSlider.now - afterScrub.t) < 0.1,
    `이어서 +0.2초 = 놓은 자리 + 0.2초 (${releasedSlider.now} → ${afterScrub.t}, 손잡이 ${afterSlider.text})`,
  );
  console.log(`  정보 막대 누르는 높이 ${sl.h}px(Astryx Slider, 막대만 예외 — Z씨 결정 2)`);
  await p.close();

  // 폭별 도구 줄: 0.5배 끔/켬 × 재생 중/멈춤. 한 줄·넘침 없음·44px·말줄임 없음
  /** 0.5배 켜짐 꼴(6차 써 보기): 폭마다 체크 아이콘과 배경색 */
  const halfOn = {};
  for (const [w, h] of [
    [375, 812],
    [320, 568],
  ]) {
    const n = await open({ width: w, height: h });
    await until(n, (v) => v.state === 1, 30000);
    await sleep(5500);
    await n.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'start' }); true`);
    for (const speed of ['off', 'on']) {
      const isOn = (await n.eval(`[...document.querySelectorAll('[aria-label="영상 도구"] button')][0].getAttribute('aria-pressed')`)) === 'true';
      if ((speed === 'on') !== isOn) await n.click('0.5배', 500);
      for (const mode of ['playing', 'paused']) {
        const isPaused = (await n.eval(PROBE))?.state === 2;
        if (mode === 'paused' && !isPaused) await n.click('멈춤', 300);
        if (mode === 'playing' && isPaused) await n.click('재생', 300);
        // 멈춘 프레임이 보이거나(멈춤) 덮개가 걷힐 때(재생)까지. YouTube 표시가 떠 있으면 사라질 때까지 기다린다
        await until(n, (v) => v.poster < 0.1 && (mode === 'paused' ? v.state !== 1 : v.state === 1), 7000);
        await sleep(300);
        const bar = await n.eval(BAR);
        const o = await n.overflow();
        const name = `${w}-${speed}-${mode}`;
        expect(
          bar.rows === 1 && bar.right <= bar.vw - 16 && bar.minH >= 44 && bar.minW >= 44 && o.ok,
          `${name} 한 줄·넘침 없음·44px (오른쪽 ${bar.right}/${bar.vw}, 최소 ${bar.minW}×${bar.minH})`,
        );
        expect(textsFit(bar), `${name} 글자 말줄임 없음 (${textsLine(bar)})`);
        console.log(`     ${name}: ${bar.labels.join(' | ')}`);
        if (speed === 'on' && mode === 'playing') {
          halfOn[w] = await n.eval(`(() => { const b = [...document.querySelectorAll('[aria-label="영상 도구"] button')][0];
            return { svg: b.querySelectorAll('svg').length, bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color }; })()`);
        }
        const r = await n.eval(`(() => { const a = document.querySelector('[data-video-stage]').getBoundingClientRect(); const b = document.querySelector('[aria-label="영상 도구"]').getBoundingClientRect(); return { x: 0, y: a.top - 8, width: innerWidth, height: b.bottom - a.top + 16 }; })()`);
        const { data } = await n.cdp('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 2 } });
        writeFileSync(join(OUT, `video-tools-${name}.png`), Buffer.from(data, 'base64'));
      }
    }
    if (w === 320) {
      const bar = await n.eval(BAR);
      const names = bar.labels.map((l) => l.split('/'));
      expect(
        names[0][0] === '0.5배' && names[1][0] === '−0.2초' && names[2][0] === '·' && names[3][0] === '+0.2초' && names[4][0] === '·',
        `320: 0.5배·±0.2초는 글자, 재생/멈춤·소리는 아이콘만 (${bar.labels.join(' | ')})`,
      );
      expect(['재생', '멈춤'].includes(names[2][1]) && names[4][1] === '소리', `320: 아이콘만인 단추의 이름 (${names[2][1]}, ${names[4][1]})`);
      await n.screenshot(join(OUT, 'video-pause-320.png'));
    }
    await n.close();
  }
  expect(
    halfOn[375]?.svg > 0 && JSON.stringify(halfOn[375]) === JSON.stringify(halfOn[320]),
    `0.5배 켜짐은 375·320에서 같은 꼴(「✓ 0.5배」) (375 ${JSON.stringify(halfOn[375])}, 320 ${JSON.stringify(halfOn[320])})`,
  );
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
