#!/usr/bin/env node
/**
 * 덮개를 4.5초보다 줄여도 YouTube 제목 바가 안 보이는지(스펙 7-3 질문 3). 사람이 **눈으로** 보는 도구, 자동 판정 없음.
 *
 *   node scripts/video-titlebar-check.mjs [기준 주소] [영상ID …]   # TITLEBAR_OUT/<id>-r<회>-<초>.png + 접촉 시트 titlebar-<id>-r<회>.png
 *
 * 앱과 같은 playerVars(무음 자동 재생, controls=0, 같은 start)로 덮개 없이 플레이어를 띄우고, 처음 재생 상태가 된 때부터
 * 0.5초 간격으로 5초까지 찍는다. 모바일 흉내(안드로이드 Chrome UA, 375 폭, 터치). 같은 브라우저에서 반복하면 두 번째부터 캐시가 있다.
 * 한계: 헤드리스 데스크톱 Chrome이라 실제 휴대전화 YouTube 화면과 다를 수 있다(iOS는 못 봄).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const ids = process.argv.slice(3);
const OUT = process.env.TITLEBAR_OUT ?? '/tmp/judo-titlebar';
const REPS = Number(process.env.TITLEBAR_REPS ?? 2);
const AT = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const START = Number(process.env.TITLEBAR_START ?? 1); // firstPlayStart(5.5, 켬) = 1
mkdirSync(OUT, { recursive: true });
const UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const browser = await launch();
try {
  for (const id of ids) {
    for (let rep = 1; rep <= REPS; rep += 1) {
      const p = await browser.newPage({ width: 375, height: 211 });
      await p.cdp('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Android' });
      await p.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await p.goto(`${BASE}/#/settings`, 800);
      await p.eval(`(async () => {
        document.body.innerHTML = '<div id="stage" style="position:fixed;inset:0;background:#000;z-index:99999"><div id="pl"></div></div>';
        await new Promise((resolve) => {
          window.onYouTubeIframeAPIReady = resolve;
          const s = document.createElement('script');
          s.src = 'https://www.youtube.com/iframe_api';
          document.head.appendChild(s);
        });
        window.__t = null;
        window.__pl = new YT.Player('pl', {
          videoId: ${JSON.stringify(id)}, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
          playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, start: ${Math.floor(START)}, origin: location.origin },
          events: {
            onReady: (e) => { e.target.mute(); e.target.playVideo(); },
            onStateChange: (e) => { if (e.data === 1 && window.__t === null) window.__t = performance.now(); },
          },
        });
        return true;
      })()`);
      let t0 = null;
      for (let i = 0; i < 600 && t0 === null; i += 1) {
        t0 = await p.eval('window.__t');
        if (t0 === null) await sleep(25);
      }
      if (t0 === null) {
        console.log(`${id}\tr${rep}\t재생 시작 안 됨`);
        await p.close();
        continue;
      }
      await p.eval(`document.querySelector('#stage iframe').style.cssText = 'width:100%;height:100%;border:0'`);
      const files = [];
      for (const at of AT) {
        const wait = at * 1000 - ((await p.eval('performance.now()')) - t0);
        if (wait > 0) await sleep(wait);
        const real = ((await p.eval('performance.now()')) - t0) / 1000;
        const file = join(OUT, `${id}-r${rep}-${at.toFixed(1)}.png`);
        await p.screenshot(file);
        files.push({ file, at, real });
      }
      console.log(`${id}\tr${rep}\t${files.map((f) => f.real.toFixed(2)).join(' · ')}`);
      try {
        const labeled = files.map((f) => {
          const out = f.file.replace(/\.png$/, '-l.png');
          execFileSync('magick', [f.file, '-resize', '300x', '-gravity', 'SouthWest', '-fill', 'yellow', '-undercolor', 'black', '-pointsize', '18', '-annotate', '+4+4', `+${f.at.toFixed(1)}s`, out]);
          return out;
        });
        execFileSync('magick', ['montage', ...labeled, '-tile', '5x', '-geometry', '+2+2', join(OUT, `titlebar-${id}-r${rep}.png`)]);
      } catch {
        // ImageMagick이 없으면 낱장만
      }
      await p.close();
    }
  }
} finally {
  await browser.close();
}
