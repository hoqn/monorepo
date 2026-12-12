#!/usr/bin/env node
/**
 * 첫 재생에서 덮개가 걷힐 때 첫 시연이 보이는지 확인(헤드리스 Chrome, 실제 YouTube, 앱 화면 그대로).
 *
 *   node scripts/video-first-play.mjs [기준 주소] [이름 ...]   # docs/design-pass/r10-video-<이름>.png (걷히는 순간과 그 뒤 1·2·3초)
 *
 * 재는 것: 재생이 시작된 시점, 덮개가 걷히기 시작할 때의 영상 시점(= 잰 시연 시작 지점 ±0.6초), 끝까지 가서 돌아온 시점
 * (1분 안쪽 영상만. 헤드리스에서는 60초 남짓에서 YouTube가 끊는다), 건너뛰기를 끈 채 열면 0초에서 시작하는지.
 * 도중에 컴퓨터가 잠들면 그 영상은 어긋난다. 벽시계와 단조 시계가 벌어지면 잠든 것으로 보고 그 영상을 다시 잰다(`MAX_TRIES`번까지).
 * 장면이 시연인지는 사람이 사진으로 본다. ImageMagick(`magick`)이 있으면 네 장을 한 줄로 붙인다.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
const TMP = mkdtempSync(join(tmpdir(), 'judo-first-play-'));
const COVER = 4.5;
const only = process.argv.slice(3);
const VIDEOS = [
  { name: 'uki-goshi', hash: '#/tech/uki-goshi', start: 4.5, loops: true },
  { name: 'seoi-nage', hash: '#/tech/seoi-nage', start: 4.5 },
  { name: 'hiza-guruma', hash: '#/tech/hiza-guruma', start: 4.75 },
  { name: 'ura-nage', hash: '#/tech/ura-nage', start: 5, loops: true },
  { name: 'o-soto-gari', hash: '#/tech/o-soto-gari', start: 5.5 },
  { name: 'kesa-gatame', hash: '#/tech/kesa-gatame', start: 5.5, loops: true },
  { name: 'ukemi', hash: '#/tech/basics', start: 21.5 },
].filter((v) => only.length === 0 || only.includes(v.name));

const MAX_TRIES = 12;
const failures = [];
const near = (a, b, d) => a !== null && Math.abs(a - b) <= d;

/** 영상 자리 하나의 상태. 기본기는 영상이 셋이라 첫째만 본다 */
const PROBE = `(() => {
  const stage = document.querySelector('[data-video-stage]');
  const iframe = stage?.querySelector('iframe');
  const img = stage?.querySelector('img');
  let t = null; let state = null; let duration = null;
  try { const p = YT.get(iframe.id); t = p.getCurrentTime(); state = p.getPlayerState(); duration = p.getDuration(); } catch {}
  return { t, state, duration, cover: img ? Number(getComputedStyle(img.parentElement).opacity) : null };
})()`;

async function until(p, ok, ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const s = await p.eval(PROBE);
    if (ok(s)) return s;
    await sleep(30);
  }
  return null;
}

async function check(browser, v) {
  const bad = [];
  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, fixtureState());
  await p.goto(`${BASE}/${v.hash}`, 0);
  const first = await until(p, (s) => s.state === 1, 30000);
  if (first === null) {
    bad.push(`${v.name}: 재생이 시작되지 않았어요`);
    await p.close();
    return bad;
  }
  await p.eval(`document.querySelector('[data-video-stage]').scrollIntoView({ block: 'center' })`);
  const lifted = await until(p, (s) => s.cover < 1, 10000);
  const shots = [];
  for (const after of [0.3, 1, 2, 3]) {
    const at = await until(p, (s) => s.t >= (lifted?.t ?? 0) + after, 8000);
    const file = join(TMP, `${v.name}-${after}.png`);
    await p.screenshot(file);
    shots.push({ file, at: at?.t ?? null });
  }
  let looped = null;
  if (v.loops) {
    await p.eval(`(() => { const x = YT.get(document.querySelector('[data-video-stage] iframe').id); x.seekTo(x.getDuration() - 3, true); return true; })()`);
    looped = (await until(p, (s) => s.duration > 0 && s.t > s.duration - 3.5, 5000)) && (await until(p, (s) => s.t < s.duration - 5 && s.state === 1, 15000));
  }
  const want = Math.max(0, v.start - COVER);
  const f = (n) => (n == null ? '-' : n.toFixed(2));
  console.log(`${v.name}\t시연 ${v.start}\t첫 재생 ${f(first.t)} (기대 ${want})\t걷힐 때 ${f(lifted?.t)}\t사진 ${shots.map((s) => f(s.at)).join('·')}\t반복 ${f(looped?.t)}`);
  if (!near(first.t, want, 0.6)) bad.push(`${v.name}: 첫 재생 ${f(first.t)}`);
  if (!near(lifted?.t ?? null, v.start, 0.6)) bad.push(`${v.name}: 걷힐 때 ${f(lifted?.t)}`);
  if (v.loops && !near(looped?.t ?? null, v.start, 0.6)) bad.push(`${v.name}: 반복 ${f(looped?.t)}`);
  try {
    const strip = shots.map((s) => {
      const out = `${s.file}-l.png`;
      execFileSync('magick', [s.file, '-resize', '375x', '-gravity', 'Center', '-crop', '375x300+0+0', '+repage', '-gravity', 'NorthWest', '-undercolor', 'black', '-fill', 'yellow', '-pointsize', '20', '-annotate', '+6+6', `${f(s.at)}s`, out]);
      return out;
    });
    execFileSync('magick', [...strip, '+append', join(OUT, `r10-video-${v.name}.png`)]);
  } catch {
    console.log('  (magick이 없어 사진을 붙이지 못했어요)');
  }
  await p.close();
  return bad;
}

const browser = await launch();
try {
  for (const v of VIDEOS) {
    for (let i = 1; i <= MAX_TRIES; i += 1) {
      const gap = () => Date.now() - performance.now();
      const before = gap();
      const bad = await check(browser, v).catch((e) => [`${v.name}: ${e.message}`]);
      const slept = gap() - before;
      if (bad.length === 0) break;
      if (slept > 500 && i < MAX_TRIES) {
        console.log(`  ${v.name}: 도중에 ${Math.round(slept / 1000)}초 잠들어 다시 재요`);
        continue;
      }
      failures.push(...bad);
      break;
    }
  }

  const p = await browser.newPage({ width: 375, height: 812 });
  await seed(p, BASE, fixtureState());
  await p.eval(`localStorage.setItem('judo:intro-skip-enabled', 'false'); true`);
  await p.goto(`${BASE}/#/tech/o-soto-gari`, 0);
  const off = await until(p, (s) => s.state === 1, 30000);
  console.log(`건너뛰기 끔 · o-soto-gari 첫 재생 ${off?.t?.toFixed(2)}`);
  if (!near(off?.t ?? null, 0, 0.6)) failures.push('건너뛰기를 껐는데 0초가 아니에요');
  await p.close();
} finally {
  await browser.close();
  rmSync(TMP, { recursive: true, force: true });
}
failures.forEach((x) => console.log(`  ✗ ${x}`));
console.log(failures.length === 0 ? '통과' : `실패 ${failures.length}건`);
process.exit(failures.length === 0 ? 0 : 1);
