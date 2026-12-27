import { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useReducedMotion } from './use-reduced-motion';

/** Emil / Apple UI 기본 강도 ease-out 커브 */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** 손가락이 약간 미끄러져도 탭을 유지하는 여유 영역 */
export const PRESS_RETENTION_OFFSET = {
  top: 12,
  bottom: 12,
  left: 12,
  right: 12,
} as const;

/**
 * 무바운스 커스텀 ease-out 터치 축소 피드백 훅.
 * - 네이티브 UI 스레드(useNativeDriver: true)에서 transform만 애니메이션한다.
 * - 동작 줄이기(Reduced Motion)가 켜져 있으면 scale 변화를 생략한다.
 */
export function usePressScale(pressedScale = 0.965) {
  const scale = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      scale.stopAnimation();
      scale.setValue(1);
    }
  }, [reducedMotion, scale]);

  const onPressIn = useCallback(() => {
    if (reducedMotion) return;
    scale.stopAnimation();
    Animated.timing(scale, {
      toValue: pressedScale,
      duration: 90,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [pressedScale, reducedMotion, scale]);

  const onPressOut = useCallback(() => {
    if (reducedMotion) return;
    scale.stopAnimation();
    // 임계 감쇠 스프링(ζ ≈ 1.0): 오버슈트 없이 즉각 복원되고 중간 인터럽트가 자연스럽다.
    Animated.spring(scale, {
      toValue: 1,
      stiffness: 420,
      damping: 41,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [reducedMotion, scale]);

  return { scale, reducedMotion, onPressIn, onPressOut };
}
