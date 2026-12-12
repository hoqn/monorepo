#!/usr/bin/env node
/**
 * 저장 알림이 정리 화면까지 따라오는 문제와 기술 설명 문구(업어치기) 전후 스크린샷. 375×812.
 *
 *   node scripts/shoot-toast-copy.mjs [기준 주소] before|after   # docs/design-pass/toast-copy-{before|after}-*.png
 *
 * after에서는 기대와 다르면 실패로 끝난다(정리 화면에 저장 알림이 없을 것, 요약·핵심 감각에 기술 ID·평서체가 없을 것).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const WHEN = process.argv[3] ?? 'after';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });

const browser = await launch();
let failed = 0;
const expect = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '실패  '}${what}`);
  if (WHEN === 'after' && !ok) failed += 1;
};

try {
  const p = await browser.newPage({ width: 375, height: 812 });
  const shot = (name) => p.screenshot(join(OUT, `toast-copy-${WHEN}-${name}.png`));
  const body = () => p.eval('document.body.innerText');
  /** 보이는 토스트 글과 「다음 기술」 버튼 사이 세로 간격(토스트 아래 − 버튼 위). 음수면 겹친다 */
  const toastGap = () =>
    p.eval(`(() => {
      const t = [...document.querySelectorAll('[role="status"], [role="alert"], li')].find((n) => { const r = n.getBoundingClientRect(); return n.textContent.includes('저장했어요') && r.height > 0 && r.top < innerHeight && r.bottom > 0; });
      const b = [...document.querySelectorAll('button')].find((n) => n.textContent.trim() === '다음 기술' && n.getBoundingClientRect().height > 0);
      if (!t || !b) return { toast: Boolean(t), button: Boolean(b) };
      return { toast: true, button: true, gap: Math.round(b.getBoundingClientRect().top - t.getBoundingClientRect().bottom) };
    })()`);

  // ── 1. 빈 상태 → 오늘 도장 다녀왔어요 → 기술 2개 → 저장 · 2개 → 바로 정리하기 ──
  await p.goto(`${BASE}/#/`, 300);
  await p.eval('localStorage.clear(); true');
  await p.goto(`${BASE}/#/`, 1500);
  await p.click('오늘 도장 다녀왔어요', 900);
  await p.click('밭다리후리기');
  await p.click('업어치기');
  await p.click('저장 · 2개', 400);
  const afterSave = await body();
  expect(afterSave.includes('저장했어요'), '저장하면 「저장했어요」 알림이 뜬다');
  await p.click('정리하기', 900);
  const gap = await toastGap();
  console.log('      정리 화면 알림·「다음 기술」', JSON.stringify(gap));
  // 닫힌 토스트의 글이 화면 밖(나가는 움직임·알림 영역)에 남을 수 있어 화면 안에 보이는 것만 센다
  expect(gap.toast === false, '정리 화면에 저장 알림이 남지 않는다');
  await shot('organize-toast');

  // ── 2. 업어치기 상세 요약 · 핵심 감각 ──
  await p.goto(`${BASE}/#/tech/seoi-nage`, 2000);
  await p.scrollTo('상대를 앞이나 오른쪽 앞으로');
  await sleep(300);
  const text = await body();
  expect(!/ippon-seoi-nage/.test(text), '요약에 기술 ID가 없다');
  await shot('seoi-summary');
  await p.scrollTo('핵심 감각');
  await sleep(300);
  const cue = await body();
  expect(!cue.includes('연구가 꼽았다'), '핵심 감각이 해요체로 끝난다');
  await shot('seoi-cue');
} finally {
  await browser.close();
}
if (failed > 0) {
  console.error(`실패 ${failed}개`);
  process.exit(1);
}
