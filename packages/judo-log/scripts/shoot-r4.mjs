#!/usr/bin/env node
/**
 * 4라운드 스크린샷(375×812, 영상은 320·1280도). `docs/design-pass/r4-*.png`로 저장한다.
 *
 *   node scripts/shoot-r4.mjs [기준 주소]      # 기본 http://localhost:5180
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { fixtureState, seed } from './fixture-state.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:5180').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'design-pass');
mkdirSync(OUT, { recursive: true });
const out = (name) => join(OUT, `r4-${name}.png`);

const todayWeekday = new Date().getDay();
const browser = await launch();

async function page(state = fixtureState(), width = 375) {
  const p = await browser.newPage({ width, height: 812 });
  await seed(p, BASE, state);
  return p;
}

async function shoot(p, name) {
  await p.screenshot(out(name));
  console.log(`r4-${name}.png`);
}

try {
  // 밭다리후리기(안전 high): 재생 전(정지 화면) → 자동 재생 중 → 가이드
  {
    const p = await page();
    await p.goto(`${BASE}/#/tech/o-soto-gari`, 500);
    await shoot(p, 'detail-osoto-top');
    await sleep(6000);
    await p.scrollTo('받는 쪽 주의');
    await shoot(p, 'detail-osoto-playing');
    await p.scrollTo('오른쪽 맞잡기 기준');
    await shoot(p, 'detail-osoto-guide');
    await p.scrollTo('들어가는 법');
    await p.eval(`document.querySelector('[data-video-stage]') && true`);
    await p.scrollTo('핵심 포인트');
    await shoot(p, 'detail-osoto-guide-points');
    await p.click('연결');
    await p.click('되치기');
    await p.scrollTo('연결');
    await shoot(p, 'detail-osoto-combinations');
    await p.scrollTo('사범님께 물어보기');
    await p.click('물어볼 목록에 담기');
    await sleep(400);
    await shoot(p, 'detail-osoto-ask-added');
    await p.close();
  }

  // 업어치기(보통)
  {
    const p = await page();
    await p.goto(`${BASE}/#/tech/seoi-nage`, 500);
    await shoot(p, 'detail-seoi-top');
    await sleep(5000);
    await p.scrollTo('가이드');
    await shoot(p, 'detail-seoi-guide');
    await p.click('실전 상황');
    await p.scrollTo('실전 상황');
    await shoot(p, 'detail-seoi-situations');
    await p.close();
  }

  // 빈 칸이 많은 기술(나오는발차기): 「아직 확인된 자료가 없어요 · 사범님께 물어보기」
  {
    const p = await page(fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/tech/de-ashi-harai`, 800);
    await p.click('연결');
    await p.click('흔한 실수');
    await p.scrollTo('연결');
    await shoot(p, 'detail-deashi-empty');
    await p.close();
  }

  // 가이드 없는 기술(허리튀기), 자동 재생 끔(정지 화면 + 재생 버튼)
  {
    const p = await page(fixtureState({ autoplayVideo: false }));
    await p.goto(`${BASE}/#/tech/hane-goshi`, 1500);
    await shoot(p, 'detail-noguide');
    await p.click('표준');
    await p.scrollTo('표준');
    await shoot(p, 'detail-noguide-standard');
    await p.close();
  }

  // 오프라인 자리 표시
  {
    const p = await page();
    await p.goto(`${BASE}/#/tech`, 800);
    await p.offline(true);
    await p.hash('#/tech/ko-uchi-gari', 1500);
    await shoot(p, 'detail-offline');
    await p.offline(false);
    await p.close();
  }

  // 이번 주: 질문 목록(비수련일), 수련일(질문이 위, 「다녀왔어요」 한 곳)
  {
    const notTraining = fixtureState();
    notTraining.settings.trainingWeekdays = [(todayWeekday + 2) % 7, (todayWeekday + 4) % 7];
    const p = await page(notTraining);
    await p.goto(`${BASE}/#/`, 1000);
    await shoot(p, 'week');
    await p.scrollTo('사범님께 물을 것');
    await shoot(p, 'week-questions');
    await p.close();

    const training = fixtureState();
    training.settings.trainingWeekdays = [todayWeekday];
    const q = await page(training);
    await q.goto(`${BASE}/#/`, 1000);
    await shoot(q, 'week-trainingday');
    await q.click('답 들었어요', 600);
    await shoot(q, 'week-answered');
    await q.close();
  }

  // 설정 시트
  {
    const p = await page();
    await p.goto(`${BASE}/#/settings`, 1200);
    await shoot(p, 'settings');
    await p.scrollTo('백업');
    await shoot(p, 'settings-scrolled');
    await p.close();
  }

  // 기술: 기록이 있으면 「내 기술」 기본, 메치기(섹션 제목에만 픽토그램), 용어(섹션)
  {
    const p = await page();
    await p.goto(`${BASE}/#/tech`, 1000);
    await shoot(p, 'tech-mine');
    await p.click('메치기');
    await shoot(p, 'tech-throws');
    await p.hash('#/tech/glossary', 800);
    await shoot(p, 'glossary');
    await p.close();

    const empty = fixtureState({ questions: false });
    empty.sessions = [];
    empty.notes = {};
    empty.reps = {};
    const q = await page(empty);
    await q.goto(`${BASE}/#/tech`, 1000);
    await shoot(q, 'tech-empty-core');
    await q.close();
  }

  // 영상 상자: 좁은 폭·넓은 폭, 재생 전/후
  for (const width of [320, 1280]) {
    const p = await page(fixtureState(), width);
    await p.goto(`${BASE}/#/tech/seoi-nage`, 400);
    await shoot(p, `video-${width}-before`);
    await sleep(6000);
    await shoot(p, `video-${width}-after`);
    await p.close();
  }
} finally {
  await browser.close();
}
