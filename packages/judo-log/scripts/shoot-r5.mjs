#!/usr/bin/env node
/**
 * 5라운드(디자인 엔지니어링 다듬기) 전후 스크린샷과 수치. 375×812.
 *
 *   node scripts/shoot-r5.mjs before|after [기준 주소]     # docs/design-pass/r5-<before|after>-*.png
 *   node scripts/shoot-r5.mjs frames [기준 주소]           # 움직임 중간 프레임(r5-frames-*.png). 애니메이션을 1/10로 늦춰 찍는다
 *
 * 수치(콘솔): 밭다리후리기 상세에서 영상 상자의 위쪽 y(첫 화면 812 안에 들어오는지), 입력창 글자 크기(16px 미만이면
 * iOS Safari가 확대), 버튼의 touch-action·user-select.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const MODE = process.argv[2] ?? 'after';
const BASE = (process.argv[3] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const todayWeekday = new Date().getDay();
const browser = await launch();

async function page(state = fixtureState(), width = 375) {
  const p = await browser.newPage({ width, height: 812 });
  await seed(p, BASE, state);
  return p;
}

async function shoot(p, name) {
  const file = `r5-${MODE}-${name}.png`;
  await p.screenshot(join(OUT, file));
  console.log(file);
}

/** 화면에 보이는 첫 요소의 위치·크기 */
const rectOf = (p, selector) =>
  p.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), height: Math.round(r.height) }; })()`);

async function metrics(p) {
  return p.eval(`(() => {
    const input = document.querySelector('input[type="text"], input:not([type]), input[type="search"]');
    const button = document.querySelector('button');
    const cs = (el) => (el ? getComputedStyle(el) : null);
    return {
      inputFontSize: cs(input)?.fontSize ?? null,
      buttonTouchAction: cs(button)?.touchAction ?? null,
      buttonUserSelect: cs(button)?.webkitUserSelect ?? cs(button)?.userSelect ?? null,
      htmlOverscroll: getComputedStyle(document.documentElement).overscrollBehaviorY,
    };
  })()`);
}

/** 손가락 기기(pointer: coarse)로 흉내 내 입력창 글자 크기를 잰다. 16px 미만이면 iOS Safari가 확대한다. */
async function touchInputFont() {
  const p = await page();
  await p.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] });
  await p.goto(`${BASE}/#/tech`, 1000);
  const size = await p.eval(`getComputedStyle(document.querySelector('input')).fontSize`);
  console.log(`  pointer: coarse 입력창 글자 ${size}`);
  await p.close();
}

/** 홈 인디케이터(아래 34px)를 흉내 내 Dock 버튼 아래 여백을 잰다. */
async function dockSafeArea() {
  const p = await page();
  await p.cdp('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
  await p.goto(`${BASE}/#/`, 1000);
  const gap = await p.eval(`812 - Math.round(document.querySelector('.astryx-layout-footer button').getBoundingClientRect().bottom)`);
  console.log(`  안전 영역 34px에서 Dock 버튼 아래 ${gap}px`);
  await p.screenshot(join(OUT, `r5-${MODE}-week-safearea.png`));
  console.log(`r5-${MODE}-week-safearea.png`);
  await p.close();
}

async function shootAll() {
  await touchInputFont();
  await dockSafeArea();
  // 이번 주(비수련일·수련일)
  {
    const notTraining = fixtureState();
    notTraining.settings.trainingWeekdays = [(todayWeekday + 2) % 7, (todayWeekday + 4) % 7];
    const p = await page(notTraining);
    await p.goto(`${BASE}/#/`, 1000);
    await shoot(p, 'week');
    console.log('  metrics', JSON.stringify(await metrics(p)));
    await p.scrollTo('사범님께 물을 것');
    await shoot(p, 'week-questions');
    await p.close();

    const training = fixtureState();
    training.settings.trainingWeekdays = [todayWeekday];
    const q = await page(training);
    await q.goto(`${BASE}/#/`, 1000);
    await shoot(q, 'week-trainingday');
    await q.close();
  }

  // 기술 목록
  {
    const p = await page();
    await p.goto(`${BASE}/#/tech`, 1000);
    await shoot(p, 'tech');
    console.log('  metrics', JSON.stringify(await metrics(p)));
    await p.click('메치기');
    await shoot(p, 'tech-throws');
    await p.close();
  }

  // 기술 상세: 안전 high(밭다리후리기), 보통(업어치기). 자동 재생 끔 상태로 찍어 정지 화면이 늘 같게 한다.
  {
    const p = await page(fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/tech/o-soto-gari`, 1500);
    await shoot(p, 'detail-osoto-top');
    const video = await rectOf(p, '[data-video-stage]');
    console.log('  osoto video', JSON.stringify(video), video !== null && video.top + video.height <= 812 - 60 ? '첫 화면 안' : '첫 화면 밖');
    await p.scrollTo('오른쪽 맞잡기 기준');
    await shoot(p, 'detail-osoto-guide');
    await p.close();

    const q = await page(fixtureState({ autoplayVideo: false }));
    await q.goto(`${BASE}/#/tech/seoi-nage`, 1500);
    await shoot(q, 'detail-seoi-top');
    await q.close();
  }

  // 빠른 기록 시트
  {
    const p = await page();
    await p.goto(`${BASE}/#/log`, 1200);
    await shoot(p, 'quicklog');
    await p.click('밭다리후리기');
    await p.click('업어치기');
    await shoot(p, 'quicklog-picked');
    await p.click('목록에 없어요');
    console.log('  quicklog metrics', JSON.stringify(await metrics(p)));
    await p.close();
  }

  // 정리 · 복습
  {
    const p = await page();
    await p.goto(`${BASE}/#/organize`, 1200);
    await shoot(p, 'organize');
    await p.close();

    const q = await page();
    await q.goto(`${BASE}/#/review`, 1200);
    await shoot(q, 'review');
    await q.click('답 확인');
    await shoot(q, 'review-revealed');
    await q.close();
  }

  // 톱니 시트
  {
    const p = await page();
    await p.goto(`${BASE}/#/settings`, 1200);
    await shoot(p, 'settings');
    await p.close();
  }
}

/** 지금 돌고 있는 움직임의 종류·대상·지속시간·이징·키프레임 */
const ANIMS = `document.getAnimations().map((a) => {
  const e = a.effect; const t = e?.getTiming?.() ?? {};
  const kf = (e?.getKeyframes?.() ?? []).map((k) => [k.opacity, k.transform].filter((v) => v !== undefined).join(' ')).join(' → ');
  const target = e?.target; const name = target ? (target.className?.toString?.().match(/astryx-[a-z-]+/)?.[0] ?? target.tagName.toLowerCase()) : '?';
  return a.constructor.name.replace('CSS', '') + ' ' + name + ' ' + (a.transitionProperty ?? '') + ' ' + t.duration + 'ms ' + t.easing + ' [' + kf + ']';
})`;

/**
 * 움직임 중간 프레임: CDP Animation 도메인으로 문서 재생 속도를 1/10로 늦추고, 실제 시간 기준 t ms 지점을 찍는다.
 * 같은 장면을 prefers-reduced-motion: reduce로 한 번 더 돌려 키프레임만 찍어 본다(이동 없이 opacity만이어야 한다).
 */
async function shootFrames() {
  const scenes = [
    { name: 'sheet-open', url: '#/', state: fixtureState(), trigger: (p) => p.hash('#/log', 0), times: [40, 100, 200] },
    {
      name: 'safety-expand',
      url: '#/tech/o-soto-gari',
      state: fixtureState({ autoplayVideo: false }),
      trigger: (p) => p.click('받는 쪽 낙법 4단계', 0),
      times: [10, 30, 80],
    },
    {
      name: 'detail-push',
      url: '#/tech',
      state: fixtureState({ autoplayVideo: false }),
      trigger: (p) => p.click('밭다리후리기', 0),
      times: [40, 110, 230],
    },
    {
      name: 'review-next',
      url: '#/review',
      state: fixtureState(),
      before: (p) => p.click('답 확인', 400),
      trigger: (p) => p.click('기억나요', 0),
      times: [15, 50, 170],
    },
  ];
  for (const reduced of [false, true]) {
    for (const scene of scenes) {
      const p = await page(scene.state);
      if (reduced) await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await p.goto(`${BASE}/${scene.url}`, 1500);
      if (scene.before) await scene.before(p);
      await p.cdp('Animation.enable');
      await p.cdp('Animation.setPlaybackRate', { playbackRate: 0.1 });
      const start = Date.now();
      await scene.trigger(p);
      const list = await p.eval(ANIMS);
      console.log(`${scene.name}${reduced ? ' (reduced)' : ''}`);
      list.forEach((line) => console.log(`  ${line}`));
      if (!reduced) {
        for (const t of scene.times) {
          const wait = t * 10 - (Date.now() - start);
          if (wait > 0) await sleep(wait);
          const file = `r5-frames-${scene.name}-${t}ms.png`;
          await p.screenshot(join(OUT, file));
          console.log(`  ${file}`);
        }
      }
      await p.close();
    }
  }
}

try {
  if (MODE === 'frames') await shootFrames();
  else await shootAll();
} finally {
  await browser.close();
}
