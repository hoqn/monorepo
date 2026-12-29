import { Easing } from 'react-native';

/**
 * 움직임은 청색만큼 드물게 (디자인 시스템 개정). 화면 코드에 숫자를 흩어 두지 않고 여기서만 정한다.
 *
 * 움직이지 않는 것: 글자 입력과 검색 결과, 끄는 동안의 시크바(1:1), 숫자 변화, 목록 등장,
 * 열 때의 잔디와 달력. 차례로 늦게 나오기(stagger)와 숫자 올라가기(count-up)는 쓰지 않는다.
 * 동작 줄이기에서는 움직임 없이 FADE_MS 불투명도 변화만 쓰고, 햅틱은 그대로 둔다.
 */

/** Emil / Apple UI 기본 강도 ease-out */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** 누르는 순간 줄어드는 정도와 시간. 손을 떼면 SETTLE로 돌아온다 */
export const PRESS = { scale: 0.97, durationMs: 90 } as const;

/**
 * 제자리에 앉기: 임계 감쇠(응답 약 0.31초). 탭 알약, 세그먼트, 달 복귀, 순서 바꾸기, 미니 플레이어.
 * 예전 420/42 · 420/40 · 380/38 · 380/39를 대신한다.
 */
export const SETTLE = { stiffness: 420, damping: 41, mass: 1 } as const;

/** 내용을 제자리에서 바꿀 때 */
export const FADE_MS = 140;
/** 나갈 때 (들어온 길로 나간다) */
export const EXIT_MS = 160;
/** 물듦: 오늘 배움 · 오늘 기록을 켤 때만. 다른 곳에서는 쓰지 않는다 */
export const FILL_MS = 280;

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

/** 감쇠비 ζ = c / (2√(km)). 1이면 임계 감쇠 */
export function dampingRatio({ stiffness, damping, mass }: SpringConfig): number {
  return damping / (2 * Math.sqrt(stiffness * mass));
}

/** 놓을 때 속도의 최대값 (pt/s). 손가락보다 빨리 튀어 나가지 않게 */
export const MAX_RELEASE_VELOCITY = 1500;

/**
 * PanResponder의 vx · vy는 pt/ms, Animated.spring의 velocity는 pt/s다. 바꾸고 범위를 자른다.
 */
export function releaseVelocity(gestureVelocityPtPerMs: number, max = MAX_RELEASE_VELOCITY): number {
  const perSecond = (Number.isFinite(gestureVelocityPtPerMs) ? gestureVelocityPtPerMs : 0) * 1000;
  return Math.max(-max, Math.min(max, perSecond));
}

/**
 * 물듦 원이 알약을 다 덮는 배율. 원은 고리 자리(`originX`, 알약 왼쪽에서 고리 중심까지)에서
 * 고리 지름(`ringSize`)으로 시작해, 알약의 가장 먼 모서리까지 닿을 만큼 커진다.
 */
export function fillCoverScale(pillWidth: number, pillHeight: number, originX: number, ringSize: number): number {
  const farX = Math.max(originX, pillWidth - originX);
  const farY = pillHeight / 2;
  const radius = Math.sqrt(farX * farX + farY * farY);
  return Math.max(1, (radius * 2) / Math.max(1, ringSize));
}
