/**
 * 손잡이(≡) 드래그 순서 바꾸기의 순수 배치 계산.
 * React Native에 의존하지 않아 Vitest에서 바로 검증한다 (`DraggableComboList`가 재노출).
 */

/** 편집 모드 행 높이 (고정이어야 칸 계산이 정확하다) */
export const ROW_HEIGHT = 68;
/** 행 사이 간격 */
export const ROW_GAP = 8;
/** 한 칸 = 행 높이 + 간격 */
export const ROW_STRIDE = ROW_HEIGHT + ROW_GAP;

function clampIndex(value: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  return Math.min(itemCount - 1, Math.max(0, value));
}

/**
 * 끌고 있는 행이 지금 놓일 칸.
 * 원래 칸의 위치 + 이동 거리를 칸 크기로 반올림하고 목록 범위로 자른다.
 */
export function computeDragTargetIndex(
  fromIndex: number,
  dy: number,
  itemCount: number,
  stride: number = ROW_STRIDE,
): number {
  if (itemCount <= 0 || !Number.isFinite(dy) || stride <= 0) return clampIndex(fromIndex, itemCount);
  const raw = Math.round((fromIndex * stride + dy) / stride);
  // -0 대신 0을 돌려준다
  return clampIndex(raw, itemCount) + 0;
}

/**
 * 끌고 있지 않은 행이 비켜 설 거리.
 * - 아래로 끌면 사이에 있던 행들이 한 칸 위로(-stride)
 * - 위로 끌면 사이에 있던 행들이 한 칸 아래로(+stride)
 * - 끌고 있는 행 자신은 0 (dragY를 그대로 쓴다)
 */
export function computeSiblingOffset(
  index: number,
  fromIndex: number,
  targetIndex: number,
  stride: number = ROW_STRIDE,
): number {
  if (index === fromIndex) return 0;
  if (fromIndex < targetIndex && index > fromIndex && index <= targetIndex) return -stride;
  if (fromIndex > targetIndex && index >= targetIndex && index < fromIndex) return stride;
  return 0;
}

/**
 * iOS식 고무줄 저항: 넘친 거리 x가 커질수록 점점 덜 따라온다 (dimension에 수렴).
 */
export function rubberBand(overshoot: number, dimension: number = ROW_STRIDE, constant = 0.55): number {
  if (overshoot <= 0 || dimension <= 0) return 0;
  return (1 - 1 / ((overshoot * constant) / dimension + 1)) * dimension;
}

/**
 * 손가락 이동 거리 dy를 목록 처음·끝 칸 너머에서만 고무줄처럼 줄여 준다.
 * 범위 안에서는 1:1 그대로다.
 */
export function rubberBandDragDy(
  dy: number,
  fromIndex: number,
  itemCount: number,
  stride: number = ROW_STRIDE,
): number {
  if (itemCount <= 0) return 0;
  const minDy = -fromIndex * stride;
  const maxDy = (itemCount - 1 - fromIndex) * stride;
  if (dy < minDy) return minDy - rubberBand(minDy - dy, stride);
  if (dy > maxDy) return maxDy + rubberBand(dy - maxDy, stride);
  return dy;
}
