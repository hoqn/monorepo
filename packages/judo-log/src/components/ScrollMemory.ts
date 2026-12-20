import { useEffect, useLayoutEffect, useRef } from 'react';
import { currentEntryKey, lastNavigation } from '../lib/router';
import { ScrollPositions, scrollTargetFor } from '../lib/scroll-memory';

/**
 * 본문 스크롤 자리를 화면 이동에 맞춘다(규칙은 `lib/scroll-memory.ts`). DOM을 직접 만지는 곳이라 `components/`에 둔다.
 * 본문은 Astryx `Layout`의 `LayoutContent`(`.astryx-layout-content`)가 스크롤한다. 시트(`role="dialog"`) 안의 것은 건드리지 않는다.
 */

const positions = new ScrollPositions();

/**
 * 지금 화면의 본문 스크롤 상자. AppShell 본문도 같은 이름이라 그 안쪽(문서 순서로 마지막, 보이는 것)을 고른다.
 * 시트 안의 것과 접힌 시트(높이 0)는 뺀다.
 */
function mainScroller(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>('.astryx-layout-content')).filter(
    (el) => el.clientHeight > 0 && el.closest('[role="dialog"]') === null,
  );
  return all.at(-1) ?? null;
}

/** 늦게 그려지는 본문(지연 로딩 가이드, 긴 목록)을 기다리며 자리를 맞춘다. 사용자가 그사이 스크롤하면 멈춘다 */
function scrollMainTo(top: number): void {
  const el = mainScroller();
  if (el === null) return;
  el.scrollTop = top;
  if (top === 0 || el.scrollTop >= top - 1) return;
  const started = performance.now();
  let last = el.scrollTop;
  const retry = () => {
    const now = mainScroller();
    if (now === null || now.scrollTop !== last) return; // 손으로 움직였거나 화면이 바뀌었다
    now.scrollTop = top;
    last = now.scrollTop;
    if (last >= top - 1 || performance.now() - started > 1500) return;
    requestAnimationFrame(retry);
  };
  requestAnimationFrame(retry);
}

/**
 * 본문을 이 요소가 위에서 `gap`만큼 떨어진 자리로 스크롤한다. 위쪽 지연 로딩(가이드 본문·영상)이 늦게 그려져 요소가 밀리면
 * 3초 동안 따라가 맞춘다. 사용자가 그사이 손대면(휠·터치·키) 멈춘다. scrollTop 변화로는 가르지 않는다: 위가 늘면 브라우저의
 * 스크롤 고정(scroll anchoring)이 scrollTop을 바꿔 사용자가 움직인 것처럼 보인다. 화면 이동 규칙(맨 위)이 먼저 돌고 난 뒤에 부른다
 */
export function followMainToElement(getElement: () => HTMLElement | null, gap = 16): void {
  const started = performance.now();
  let isStopped = false;
  const stop = () => {
    isStopped = true;
  };
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  events.forEach((name) => window.addEventListener(name, stop, { capture: true, passive: true, once: true }));
  const cleanup = () => events.forEach((name) => window.removeEventListener(name, stop, { capture: true }));
  const step = () => {
    const scroller = mainScroller();
    const el = getElement();
    if (isStopped || scroller === null || el === null) {
      cleanup();
      return;
    }
    const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - gap;
    if (Math.abs(scroller.scrollTop - top) > 1) scroller.scrollTop = Math.max(top, 0);
    if (performance.now() - started < 3000) requestAnimationFrame(step);
    else cleanup();
  };
  requestAnimationFrame(step);
}

/**
 * 화면 열쇠(`screenKey`)가 바뀌면 본문을 맨 위로, 뒤로 가기로 바뀐 것이면 그 칸에서 보던 자리로.
 * 앱에서 한 번만 부른다(`App`). 흐름 안의 단계 전환은 열쇠에 단계를 넣거나 `useScrollTopOn`을 쓴다.
 */
export function useScreenScroll(screenKey: string): void {
  // 본문 스크롤을 기록 칸별로 적어 둔다. 앞으로 갈 때는 주소가 먼저 바뀌므로 떠나는 칸의 값은 이미 적혀 있다
  useEffect(() => {
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target === mainScroller()) positions.set(currentEntryKey(), target.scrollTop);
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  const shownKey = useRef(screenKey);
  const handledSeq = useRef(lastNavigation().seq);
  useLayoutEffect(() => {
    if (shownKey.current === screenKey) return;
    shownKey.current = screenKey;
    const nav = lastNavigation();
    const top = scrollTargetFor(nav, handledSeq.current, positions.get(currentEntryKey()));
    handledSeq.current = nav.seq;
    scrollMainTo(top);
  }, [screenKey]);
}

/** 한 화면 안에서 단계가 바뀌면(주소는 그대로) 맨 위로. 처음 그릴 때는 움직이지 않는다 */
export function useScrollTopOn(stepKey: string): void {
  const shown = useRef(stepKey);
  useLayoutEffect(() => {
    if (shown.current === stepKey) return;
    shown.current = stepKey;
    scrollMainTo(0);
  }, [stepKey]);
}

/**
 * 같은 화면 안에서 한 묶음으로 데려간다(「도장 가는 날」 카드 → 사범님께 물을 것). 스크롤 규칙과 같게 움직임 없이 바로,
 * 그 묶음 머리가 본문 맨 위에 오게. 본문 스크롤 상자만 움직인다(시트·Dock은 그대로).
 */
export function scrollMainToElement(target: HTMLElement): void {
  const el = mainScroller();
  if (el === null) return;
  const top = target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
  scrollMainTo(Math.max(0, Math.round(top)));
}
