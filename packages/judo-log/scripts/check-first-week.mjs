#!/usr/bin/env node
/**
 * 스펙 8 구현 전 확인 두 가지(375×812). 결과는 콘솔과 캡처(docs/design-pass/first-week-check-*.png).
 *   node scripts/check-first-week.mjs [주소]
 * 1. S씨 흐름(기술 2개, 첫 기술에서 「기억 안 나요」)에서 「정리 1 / 2」가 보이는지
 * 2. 정리한 기록에 기술을 더해 고친 뒤 정리 목록에 무엇이 보이는지
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const TODAY = day(0);
const base = (extra) => ({
  schemaVersion: 2, notes: {}, reps: {}, reviewLog: [], cards: [],
  settings: { trainingWeekdays: [], autoplayVideo: false }, reviewProgress: null, checkins: [], questions: [], planChecks: [], restWeeks: [],
  ...extra,
});
const browser = await launch();
const body = (p) => p.eval('document.body.innerText');
const header = (p) => p.eval(`(document.querySelector('header')?.innerText ?? '') + ' | ' + [...document.querySelectorAll('[role=progressbar]')].map((e) => e.getAttribute('aria-valuenow') + '/' + e.getAttribute('aria-valuemax')).join(',')`);
const stored = (p) => p.eval(`JSON.parse(localStorage.getItem('judo-log:state:v2'))`);
try {
  // 1
  {
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, base({ sessions: [{ id: 's1', date: TODAY, techniqueIds: ['seoi-nage', 'o-soto-gari'], unknownNotes: [] }] }));
    await p.goto(`${BASE}/#/organize`, 1500);
    console.log('1-a 들어온 직후 머리:', JSON.stringify(await header(p)));
    console.log('1-a 본문에 「정리 1 / 2」:', (await body(p)).includes('정리 1 / 2'));
    await p.screenshot(join(OUT, 'first-week-check-1a-enter.png'));
    await p.click('기억 안 나요', 900);
    console.log('1-b 건너뛴 뒤 머리:', JSON.stringify(await header(p)));
    await p.screenshot(join(OUT, 'first-week-check-1b-after-skip.png'));
    await p.close();
  }
  // 2
  {
    const p = await browser.newPage({ width: 375, height: 812 });
    await seed(p, BASE, base({
      sessions: [{ id: 's1', date: day(-1), techniqueIds: ['seoi-nage'], unknownNotes: [], organizedAt: day(-1) }],
      notes: { 'seoi-nage': [{ memo: '등을 붙여요', date: day(-1), sessionId: 's1' }] },
      cards: [{ id: 'm1', techniqueId: 'seoi-nage', type: '내 메모', front: '업어치기 — 내가 적어둔 포인트는?', back: '등을 붙여요', step: 0, dueDate: TODAY, organizedAt: day(-1), sessionId: 's1', memoDate: day(-1) }],
      reps: { 'seoi-nage': 1 },
    }));
    await p.goto(`${BASE}/#/log/s1`, 1500);
    await p.click('밭다리후리기', 500);
    await p.screenshot(join(OUT, 'first-week-check-2a-edit.png'));
    await p.click('저장', 1000);
    const s = await stored(p);
    console.log('2-a 고친 뒤 기록:', JSON.stringify(s.sessions[0]));
    await p.goto(`${BASE}/#/`, 1200);
    const week = await body(p);
    console.log('2-b 이번 주:', week.split('\n').filter((l) => /정리|업어치기|밭다리/.test(l)).join(' / '));
    await p.screenshot(join(OUT, 'first-week-check-2b-week.png'));
    await p.goto(`${BASE}/#/organize`, 1200);
    console.log('2-c 정리 머리:', JSON.stringify(await header(p)), '본문 기술:', (await body(p)).match(/(업어치기|밭다리후리기)/g));
    await p.screenshot(join(OUT, 'first-week-check-2c-organize.png'));
    await p.close();
  }
} finally {
  await browser.close();
}
await sleep(10);
