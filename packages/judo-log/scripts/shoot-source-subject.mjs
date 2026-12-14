#!/usr/bin/env node
/**
 * 출처 이름 주어 문장 다듬기(2026-12-15) 화면 확인. 375×812와 320×568에서 찍고 가로 넘침(scrollWidth <= clientWidth)을 본다.
 *
 *   node scripts/shoot-source-subject.mjs [기준 주소]   # docs/design-pass/source-subject-*.png
 *
 * 안다리후리기 상세 실전 상황(「IJF 설명은 …」 → 「이 상태를 만든 뒤 깊이 들어가 후려요.」),
 * 배대뒤치기 상세 맨 위 노란 안전 카드의 거는 쪽 주의(「문부과학성 교본은 …」·「전일본유도연맹 연습 단계는 …」 → 출처 이름 없이).
 * 바뀐 글이 보이고 옛 글이 없어야 하며, 출처 칸은 남아 있어야 한다. 기대와 다르면 실패로 끝난다.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed, fixtureState } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (!ok) failed += 1;
};
const body = (p) => p.eval('document.body.innerText');
const SIZES = [
  { width: 375, height: 812, tag: '375' },
  { width: 320, height: 568, tag: '320' },
];
const noOverflow = (p) =>
  p.eval(`(() => {
    const boxes = [document.documentElement, ...document.querySelectorAll('.astryx-bottom-sheet')];
    const bad = boxes.filter((b) => b.scrollWidth > b.clientWidth).map((b) => (b.className || b.tagName) + ' ' + b.scrollWidth + '>' + b.clientWidth);
    return { ok: bad.length === 0, bad };
  })()`);
async function check(p, label, tag) {
  const o = await noOverflow(p);
  expect(o.ok, `${tag} ${label} 넘침 없음 ${o.ok ? '' : JSON.stringify(o.bad)}`);
  await p.screenshot(join(OUT, `source-subject-${tag}-${label}.png`));
}
async function open(hash, size) {
  const p = await browser.newPage({ width: size.width, height: size.height });
  await seed(p, BASE, fixtureState({ autoplayVideo: false }));
  await p.goto(`${BASE}/${hash}`, 1500);
  await sleep(800);
  return p;
}
/** 화면 문장(출처 칸 링크 글은 기관 이름이라 빼고 본다)에 출처 이름 주어가 없는지 */
const SUBJECT = /(?:IJF|강도관|문부과학성|전일본유도연맹|영국유도협회|이와테현|학습지도요령|교본)[가-힣 ]{0,8}?(?:은|는|이|가) /;
const shownText = (p) =>
  p.eval(`(() => { const c = document.body.cloneNode(true); c.querySelectorAll('a').forEach((a) => a.remove()); return c.innerText; })()`);

try {
  for (const size of SIZES) {
    const tag = size.tag;
    {
      const p = await open('#/tech/o-uchi-gari', size);
      await p.click('실전 상황', 500);
      const text = await body(p);
      expect(text.includes('이 상태를 만든 뒤 깊이 들어가 후려요.'), `${tag} 안다리후리기 실전 상황: 「이 상태를 만든 뒤 깊이 들어가 후려요.」`);
      expect(!text.includes('IJF 설명은'), `${tag} 안다리후리기: 「IJF 설명은」 없음`);
      expect(text.includes('출처'), `${tag} 안다리후리기: 출처 칸 남음`);
      const shown = await shownText(p);
      expect(!SUBJECT.test(shown), `${tag} 안다리후리기 펼친 칸에 출처 이름 주어 없음 ${(shown.match(SUBJECT) ?? [''])[0]}`);
      await p.scrollTo('실전 상황', 400);
      await check(p, 'ouchi-situations', tag);
      await p.close();
    }
    {
      const p = await open('#/tech/tomoe-nage', size);
      // 안전 high라 맨 위 노란 카드에 접혀 있다: 카드 → 거는 쪽 주의
      await p.click('받는 쪽 주의 1가지 · 거는 쪽 주의 2가지', 600);
      await p.click('거는 쪽 주의 2가지', 600);
      const text = await body(p);
      expect(text.includes('일본 학교에선 고등학교 단계에서 배우는 기술이에요'), `${tag} 배대뒤치기 안전: 「일본 학교에선 고등학교 단계에서 배우는 기술이에요」`);
      expect(text.includes('누우며 던지는 기술은 연습 단계의'), `${tag} 배대뒤치기 안전: 「누우며 던지는 기술은 연습 단계의 …」`);
      expect(!text.includes('문부과학성 교본은') && !text.includes('전일본유도연맹 연습 단계는'), `${tag} 배대뒤치기: 옛 출처 주어 문장 없음`);
      expect(text.includes('출처'), `${tag} 배대뒤치기: 출처 칸 남음`);
      await p.scrollTo('거는 쪽 주의 2가지', 400);
      await check(p, 'tomoe-safety', tag);
      await p.close();
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? '모두 통과' : `실패 ${failed}개`);
process.exit(failed === 0 ? 0 : 1);
