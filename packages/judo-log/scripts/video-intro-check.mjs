#!/usr/bin/env node
/**
 * 인트로 건너뛰기 지점 확인(헤드리스 Chrome, 실제 YouTube). 사람이 프레임을 **눈으로** 보고 결론을 적는 도구다.
 * 자동 판정은 하지 않는다. 결과·결론은 `docs/content/video-intro-check.md`.
 *
 *   node scripts/video-intro-check.mjs [기준 주소] [영상ID ...]   # /tmp/judo-intro/<id>-<초>s.png + contact sheet
 *   INTRO_TIMES=2,4,4.5,8 INTRO_OUT=<폴더> node scripts/…         # 볼 시점과 저장할 곳 바꾸기
 *   INTRO_EVERY=0.5 node scripts/…                                 # 영상 전체를 0.5초 간격으로(장면 찾기, 스펙 7-3)
 *   INTRO_EVERY=0.25 INTRO_FROM=30 INTRO_TO=40 node scripts/…      # 느린 화면 구간만 0.25초 간격으로(단계 찾기)
 *   INTRO_CLEAN=1 …                                                # 멈춤 화면의 YouTube 표시(재생 단추·제목·「동영상 더보기」)를 숨기고 영상 프레임만 찍기(발이 가려질 때)
 * 간격 모드는 낱장 이름이 `<id>-<초 소수 둘째 자리>.png`이고, 접촉 시트는 10열 격자(`grid-<id>.png`)다.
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
const EVERY = process.env.INTRO_EVERY === undefined ? null : Number(process.env.INTRO_EVERY);
const FROM = Number(process.env.INTRO_FROM ?? 0);
const TO = process.env.INTRO_TO === undefined ? null : Number(process.env.INTRO_TO);
const FIXED_TIMES = (process.env.INTRO_TIMES ?? '2,3,4,4.5,5,5.5,6').split(',').map(Number);
/** 간격 모드면 [FROM, TO 또는 영상 끝) 사이를 EVERY 간격으로(끝 0.3초 안은 빼서 마지막 프레임 검은 화면을 피한다) */
function timesFor(duration) {
  if (EVERY === null) return FIXED_TIMES;
  const end = Math.min(TO ?? duration, duration - 0.3);
  const out = [];
  for (let t = FROM; t <= end + 1e-9; t += EVERY) out.push(Math.round(t * 100) / 100);
  return out;
}
const OUT = process.env.INTRO_OUT ?? '/tmp/judo-intro';
/**
 * 멈춤 화면 위 YouTube 표시가 영상 아래쪽(발)을 가릴 때만 쓴다. 측정용 헤드리스 Chrome에서만 웹 보안을 꺼 iframe 문서에 닿아
 * 표시 층을 숨긴다(찍는 프레임만 보려는 것. 앱 화면은 그대로다). 이때 낱장은 영상이 화면 전체(960×540)를 채운다.
 */
const CLEAN = process.env.INTRO_CLEAN === '1';
const HIDE_YT_UI = `(() => {
  const d = document.querySelector('#stage iframe')?.contentDocument;
  if (!d) return false;
  if (!d.getElementById('judo-clean')) {
    const st = d.createElement('style');
    st.id = 'judo-clean';
    st.textContent = '*{visibility:hidden!important} video{visibility:visible!important}';
    d.head.appendChild(st);
  }
  return true;
})()`;
mkdirSync(OUT, { recursive: true });

const browser = await launch(CLEAN ? { args: ['--disable-web-security', '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process'] } : {});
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
          playerVars: { autoplay: 1, mute: 1, playsinline: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, start: ${Math.floor(FROM)}, origin: location.origin },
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
    const TIMES = timesFor(duration);
    for (const t of TIMES) {
      // 멈춘 채 seekTo하면 그 시점 프레임이 그려진다(재생 뒤 멈추면 0.2~0.3초 밀린다)
      await p.eval(`window.__pl.pauseVideo(); window.__pl.seekTo(${t}, true);`);
      for (let i = 0; i < 100; i += 1) {
        if (Math.abs((await p.eval('window.__pl.getCurrentTime()')) - t) < 0.15) break;
        await sleep(30);
      }
      await sleep(900);
      if (CLEAN && !(await p.eval(HIDE_YT_UI))) throw new Error('YouTube 표시를 숨기지 못했어요(INTRO_CLEAN)');
      if (CLEAN) await sleep(150);
      const at = await p.eval('window.__pl.getCurrentTime()');
      const file = join(OUT, EVERY === null ? `${id}-${t}s.png` : `${id}-${t.toFixed(2)}.png`);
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
      if (EVERY === null) execFileSync('magick', [...labeled, '+append', join(OUT, `sheet-${id}.png`)]);
      else execFileSync('magick', ['montage', ...labeled, '-tile', '10x', '-geometry', '+2+2', join(OUT, `grid-${id}${FROM > 0 ? `-${FROM}` : ''}.png`)]);
    } catch {
      // ImageMagick이 없으면 낱장만 남긴다
    }
  }
} finally {
  await browser.close();
}
