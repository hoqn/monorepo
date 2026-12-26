import { useCallback, useRef } from 'react';
import { Animated } from 'react-native';

/**
 * Apple App Store · CardButtonStyle 감성의 절제된 터치 축소 스프링 훅.
 * 네이티브 UI 스레드(useNativeDriver: true)로 동작해 스크롤·줌 전환과 충돌하지 않는다.
 */
export function usePressScale(pressedScale = 0.965) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: pressedScale,
      speed: 32,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  }, [pressedScale, scale]);

  const onPressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      speed: 24,
      bounciness: 2,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  return { scale, onPressIn, onPressOut };
}
