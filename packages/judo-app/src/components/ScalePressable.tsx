import React from 'react';
import {
  Animated,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PRESS_RETENTION_OFFSET, usePressScale } from '@/lib/use-press-scale';

interface ScalePressableProps extends Omit<PressableProps, 'style' | 'children'> {
  /** 무시한다: 누름 크기는 motion.ts의 PRESS.scale 하나로 통일했다 (예전 호출 호환용) */
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * 일반 버튼·CTA·아이콘 액션용 촉각 프레스 래퍼.
 * 주의: <Link asChild> 또는 <Link.AppleZoom> 직계 자식에는 사용하지 않는다.
 */
export function ScalePressable({
  scaleTo: _ignoredScaleTo,
  style,
  contentStyle,
  disabled,
  onPressIn,
  onPressOut,
  pressRetentionOffset = PRESS_RETENTION_OFFSET,
  children,
  ...rest
}: ScalePressableProps) {
  const {
    scale,
    reducedMotion,
    onPressIn: scaleIn,
    onPressOut: scaleOut,
  } = usePressScale();

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) scaleIn();
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    scaleOut();
    onPressOut?.(e);
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={pressRetentionOffset}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={({ pressed }) => [
        style,
        reducedMotion && pressed && !disabled ? { opacity: 0.76 } : null,
      ]}
    >
      <Animated.View style={[contentStyle, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
