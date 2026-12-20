#!/usr/bin/env node
/**
 * 스펙 13(라이브 다듬기) 전후 캡처와 잰 값. 폭 320(×568)·390(×844), 밝음·어두움.
 *
 *   node scripts/shoot-polish13.mjs <before|after> [기준 주소]   # docs/redesign-2/polish13-<때>[-dark]-<폭>-<화면>.png
 *
 * 화면: 기술 상세(바로 가기 있는 안뒤축후리기 · 없는 누우면서던지기), 기술 목록(처음 연 사람), 홈(처음 · 기록 있음) 네 벌,
 * 멈춘 장면 이름(안뒤축후리기 「걸기」)은 밝음 두 폭. 찍으면서 넘침과 스펙 13 9장 확인 값을 잰다.
 * `after`일 때만 확인 값이 틀리면 실패(종료 코드 1). `before`는 값만 찍는다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const WHEN = process.argv[2] === 'before' ? 'before' : 'after';
const STRICT = WHEN === 'after';
const BASE = (process.argv[3] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'redesign-2');
mkdirSync(OUT, { recursive: true });

const SIZES = [
  [320, 568],
  [390, 844],
];
const SCHEMES = ['light', 'dark'];

let failed = 0;
const expect = (ok, msg) => {
  if (!ok && STRICT) failed += 1;
  console.log(`${ok ? '  ok  ' : STRICT ? '실패  ' : '  --  '}${msg}`);
};

/** 기술 상세 첫 화면 자리(보이는 높이 기준) */
const DETAIL = `(() => {
  const r = (n) => (n ? n.getBoundingClientRect() : null);
  const stage = r(document.querySelector('[data-video-stage]'));
  const slider = r(document.querySelector('[role="slider"]'));
  const row = r(document.querySelector('[aria-label="바로 가기"]'));
  const toolsEl = document.querySelector('[aria-label="영상 도구"]');
  const tools = r(toolsEl);
  // 영상 다음 덩어리(한눈에 카드). 상세 영상은 화면 위에 붙도록 도구 줄이 상세의 직접 자식이라(10차 써 보기 5) 도구 줄 다음, 아니면 영상 덩어리 다음
  const next = r(toolsEl?.nextElementSibling ?? toolsEl?.parentElement?.nextElementSibling ?? null);
  const mark = r(document.querySelector('h1')?.parentElement?.previousElementSibling ?? null);
  const thumb = document.querySelector('[role="slider"]');
  return {
    mark: mark ? Math.round(mark.height) : null,
    stage: stage ? [Math.round(stage.top), Math.round(stage.bottom), Math.round(stage.width), Math.round(stage.height)] : null,
    slider: slider ? Math.round(slider.top) : null,
    row: row ? [Math.round(row.top), Math.round(row.bottom)] : null,
    tools: tools ? [Math.round(tools.top), Math.round(tools.bottom)] : null,
    next: next ? Math.round(next.top) : null,
    thumbOpacity: thumb ? Number(getComputedStyle(thumb).opacity) : null,
  };
})()`;

/** 고르기 칸 글자 잘림 */
const SEGMENTS = `(() => {
  const items = [...document.querySelectorAll('[role="radiogroup"] [role="radio"], .astryx-segmented-control-item')].filter((e, i, a) => a.indexOf(e) === i && e.getBoundingClientRect().height > 0);
  return items.map((b) => {
    const els = [b, ...b.querySelectorAll('*')];
    const worst = els.reduce((m, e) => Math.max(m, e.scrollWidth - e.clientWidth), -Infinity);
    // scrollWidth는 정수로 반올림돼 0.x px 잘림을 놓친다. 글자 범위 폭과 칸 폭을 견준다
    const ellipsis = els.some((e) => {
      if (getComputedStyle(e).textOverflow !== 'ellipsis') return false;
      const range = document.createRange();
      range.selectNodeContents(e);
      return range.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.1;
    });
    return { text: b.textContent.trim(), clipped: worst > 0.5 || ellipsis };
  });
})()`;

const browser = await launch();
const open = async (width, height, scheme, state) => {
  const p = await browser.newPage({ width, height });
  await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  if (state === null) {
    await p.goto(`${BASE}/#/`, 300);
    await p.eval(`localStorage.clear(); true`);
  } else {
    await seed(p, BASE, state);
  }
  return p;
};
const finish = async (p, file, width) => {
  const o = await p.overflow();
  expect(o.ok || !STRICT, `${file} 넘침 ${o.ok ? '없음' : `${o.sw}>${o.vw}`}`);
  if (!o.ok && !STRICT) console.log(`      넘침 ${o.sw}>${width}`);
  await p.screenshot(join(OUT, file));
  await p.close();
};

try {
  for (const scheme of SCHEMES) {
    for (const [width, height] of SIZES) {
      const prefix = `polish13-${WHEN}${scheme === 'dark' ? '-dark' : ''}-${width}`;
      const tag = `${width} ${scheme === 'dark' ? '어두움' : '밝음'}`;

      // 1·4·7 기술 상세(바로 가기 있음)
      {
        const p = await open(width, height, scheme, fixtureState({ autoplayVideo: false }));
        await p.goto(`${BASE}/#/tech/ko-uchi-gari`, 2000);
        const d = await p.eval(DETAIL);
        console.log(`  정보 ${tag} 안뒤축후리기 ${JSON.stringify(d)}`);
        if (scheme === 'light') {
          if (width === 320) expect(d.row !== null && d.row[1] <= 488, `${tag} 바로 가기 줄 아래 끝 ${d.row?.[1]} ≤ 488`);
          else {
            expect(d.tools !== null && d.tools[1] <= 540, `${tag} 도구 줄 아래 끝 ${d.tools?.[1]} ≤ 540`);
            expect(d.next !== null && d.next < height - 80, `${tag} 한눈에 카드 위 끝 ${d.next} 첫 화면 안`);
          }
          expect(d.stage !== null && d.stage[2] >= 200 && d.stage[3] >= 200, `${tag} 영상 ${d.stage?.[2]}×${d.stage?.[3]} ≥ 200×200`);
          expect(d.thumbOpacity === 0, `${tag} 재생 전 막대 손잡이 감춤(opacity ${d.thumbOpacity})`);
        }
        await finish(p, `${prefix}-detail.png`, width);
      }
      // 기술 상세(바로 가기 없음)
      {
        const p = await open(width, height, scheme, fixtureState({ autoplayVideo: false }));
        await p.goto(`${BASE}/#/tech/ura-nage`, 2000);
        await finish(p, `${prefix}-detail-bare.png`, width);
      }
      // 2·6 기술 목록(처음 연 사람)
      {
        const p = await open(width, height, scheme, null);
        await p.goto(`${BASE}/#/tech`, 1500);
        const segs = await p.eval(SEGMENTS);
        if (scheme === 'light') expect(segs.length > 0 && segs.every((s) => !s.clipped), `${tag} 고르기 칸 말줄임 없음 ${JSON.stringify(segs)}`);
        const guide = await p.eval(`(() => { const b = [...document.querySelectorAll('button, a, [role="button"]')].find((n) => (n.getAttribute('aria-label') ?? n.textContent).includes('기본기')); let c = b; while (c && c.getBoundingClientRect().height < 40) c = c.parentElement; return c ? Math.round(c.getBoundingClientRect().height) : null; })()`);
        console.log(`  정보 ${tag} 「기본기」 칸 높이 ${guide}`);
        await finish(p, `${prefix}-tech.png`, width);
      }
      // 5 홈(처음)
      {
        const p = await open(width, height, scheme, null);
        await p.goto(`${BASE}/#/`, 1500);
        await p.scrollTo('지난 기록', 400);
        await finish(p, `${prefix}-home-first.png`, width);
      }
      // 3 홈(기록 있음)
      {
        const p = await open(width, height, scheme, fixtureState({ autoplayVideo: false }));
        await p.goto(`${BASE}/#/`, 1500);
        await finish(p, `${prefix}-home.png`, width);
      }
      // 3 홈(오늘 기록 있음 → 「지금 할 일」 정리하기 줄)
      {
        const state = fixtureState({ autoplayVideo: false });
        const d = new Date();
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        state.sessions.push({ id: 's3', date: iso, techniqueIds: ['ko-uchi-gari'], unknownNotes: [] });
        const p = await open(width, height, scheme, state);
        await p.goto(`${BASE}/#/`, 1500);
        const now = await p.eval(`(() => { const d = document.querySelector('[aria-label="지금 할 일"]'); if (!d) return null;
          const li = d.closest('li'); const t = li.querySelector('span[style*="font-weight"]');
          const others = [...d.closest('ul, [role="list"]').querySelectorAll('li span[style*="font-weight"]')].filter((x) => x !== t).map((x) => getComputedStyle(x).fontWeight);
          d.scrollIntoView({ block: 'center' });
          return { bg: getComputedStyle(d).backgroundColor, size: d.getBoundingClientRect().width, weight: getComputedStyle(t).fontWeight, others }; })()`);
        if (scheme === 'light') expect(now !== null && now.size === 10 && now.weight === '600' && now.others.every((w) => w === '400'), `${tag} 「지금 할 일」 채운 원 10px + 600, 나머지 400 ${JSON.stringify(now)}`);
        await sleep(300);
        await finish(p, `${prefix}-home-now.png`, width);
      }
      // 멈춘 장면 이름(밝음만)
      if (scheme === 'light') {
        const p = await open(width, height, scheme, fixtureState({ autoplayVideo: true }));
        await p.goto(`${BASE}/#/tech/ko-uchi-gari`, 2000);
        const end = Date.now() + 30000;
        let playing = false;
        while (Date.now() < end && !playing) {
          playing = await p.eval(`(() => { try { return YT.get(document.querySelector('[data-video-stage] iframe').id).getPlayerState() === 1; } catch { return false; } })()`);
          if (!playing) await sleep(200);
        }
        if (!playing) {
          console.log(`  건너뜀 ${tag} 영상이 재생되지 않아 멈춘 장면을 못 찍었어요`);
          await p.close();
        } else {
          await sleep(5200);
          const left = () => p.eval(`(() => { const g = document.querySelector('[aria-label="바로 가기"]'); return [...g.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().left)).join(','); })()`);
          const before = await left();
          await p.click('걸기', 1600);
          const scene = await p.eval(`document.querySelector('[data-scene-name]')?.innerText.trim() ?? null`);
          const after = await left();
          console.log(`  정보 ${tag} 멈춤 장면 「${scene}」 칩 왼쪽 ${before} → ${after}`);
          if (STRICT) expect(scene === '걸기' && before === after, `${tag} 멈추면 장면 이름이 바로 가기 줄 맨 앞, 칩이 움직이지 않음`);
          await p.eval(`(() => { const r = document.querySelector('[data-video-stage]').getBoundingClientRect(); document.querySelectorAll('.astryx-layout-content')[1].scrollBy(0, r.top - 70); return true; })()`);
          await sleep(400);
          await finish(p, `${prefix}-detail-paused.png`, width);
        }
      }
    }
  }
} finally {
  await browser.close();
}
if (failed > 0) {
  console.log(`실패 ${failed}`);
  process.exit(1);
}
