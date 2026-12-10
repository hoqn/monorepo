#!/usr/bin/env node
/**
 * 인트로 건너뛰기 지점 확인(헤드리스 Chrome, 실제 YouTube). 사람이 프레임을 **눈으로** 보고 결론을 적는 도구다.
 * 자동 판정은 하지 않는다. 결과·결론은 `docs/content/video-intro-check.md`.
 *
 *   node scripts/video-intro-check.mjs [기준 주소] [영상ID ...]   # /tmp/judo-intro/<id>-<초>s.png + contact sheet
 *   INTRO_TIMES=2,4,4.5,8 INTRO_OUT=<폴더> node scripts/…         # 볼 시점과 저장할 곳 바꾸기
 *
 * 영상마다 플레이어를 새로 만들고(무음·controls=0, 앱과 같은 playerVars), 재생을 한 번 시작한 뒤 멈춘 채 각 시점으로
 * seekTo하고 프레임이 그려질 때까지 기다렸다 찍는다. 멈춤 화면에 YouTube 표시가 덮일 수 있지만 그 아래 영상 프레임은 보인다.
 * ImageMagick(`magick`)이 있으면 영상별로 한 줄짜리 접촉 시트를 만든다.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const ids = process.argv.slice(3);
const TIMES = (process.env.INTRO_TIMES ?? '2,3,4,4.5,5,5.5,6').split(',').map(Number);
const OUT = process.env.INTRO_OUT ?? '/tmp/judo-intro';
mkdirSync(OUT, { recursive: true });

const browser = await launch();
try {
  const p = await browser.newPage({ width: 480, height: 270 });
  for (const id of ids) {
    await p.goto(`${BASE}/#/settings`, 800);
    await p.eval(`(async () => {
      document.body.innerHTML = '<div id="stage" style="position:fixed;inset:0;background:#000;z-index:99999"><div id="pl"></div></div>';
      if (!window.YT || !window.YT.Player) {
        await new Promise((resolve) => {
          window.onYouTubeIframeAPIReady = resolve;
          const s = document.createElement('script');
          s.src = 'https://www.youtube.com/iframe_api';
          document.head.appendChild(s);
        });
      }
      window.__ready = new Promise((resolve) => {
        window.__pl = new YT.Player('pl', {
          videoId: ${JSON.stringify(id)}, width: '100%', height: '100%',
          playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, start: 0, origin: location.origin },
          events: { onReady: (e) => { e.target.mute(); e.target.playVideo(); resolve(); } },
        });
      });
      await window.__ready;
      document.querySelector('#stage iframe').style.cssText = 'width:100%;height:100%;border:0';
      return true;
    })()`);
    // 재생이 한 번 시작될 때까지(프레임을 받아 두려고)
    for (let i = 0; i < 200; i += 1) {
      if ((await p.eval('window.__pl.getPlayerState()')) === 1) break;
      await sleep(50);
    }
    const duration = await p.eval('window.__pl.getDuration()');
    const files = [];
    for (const t of TIMES) {
      // 멈춘 채 seekTo하면 그 시점 프레임이 그려진다(재생 뒤 멈추면 0.2~0.3초 밀린다)
      await p.eval(`window.__pl.pauseVideo(); window.__pl.seekTo(${t}, true);`);
      for (let i = 0; i < 100; i += 1) {
        if (Math.abs((await p.eval('window.__pl.getCurrentTime()')) - t) < 0.15) break;
        await sleep(30);
      }
      await sleep(900);
      const at = await p.eval('window.__pl.getCurrentTime()');
      const file = join(OUT, `${id}-${t}s.png`);
      await p.screenshot(file);
      files.push({ file, at });
    }
    console.log(`${id}\t길이 ${duration.toFixed(1)}초\t${files.map((f) => f.at.toFixed(2)).join(' · ')}`);
    try {
      const labeled = files.map((f, i) => {
        const out = join(OUT, `${id}-${TIMES[i]}s-l.png`);
        execFileSync('magick', [f.file, '-resize', '320x', '-gravity', 'NorthWest', '-fill', 'yellow', '-undercolor', 'black', '-pointsize', '22', '-annotate', '+6+6', `${TIMES[i]}s (${f.at.toFixed(2)})`, out]);
        return out;
      });
      execFileSync('magick', [...labeled, '+append', join(OUT, `sheet-${id}.png`)]);
    } catch {
      // ImageMagick이 없으면 낱장만 남긴다
    }
  }
} finally {
  await browser.close();
}
