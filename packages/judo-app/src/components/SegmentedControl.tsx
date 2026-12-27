import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, useThemeColors } from '@/theme/colors';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const TRACK_PADDING = 3;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const didMeasureRef = useRef(false);

  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const segmentWidth =
    trackWidth > TRACK_PADDING * 2 && options.length > 0
      ? (trackWidth - TRACK_PADDING * 2) / options.length
      : 0;

  useEffect(() => {
    if (segmentWidth <= 0) return;
    const targetX = activeIndex * segmentWidth;

    if (!didMeasureRef.current || reducedMotion) {
      didMeasureRef.current = true;
      translateX.setValue(targetX);
      return;
    }

    // 임계 감쇠 스프링(ζ = 1.0): 바운스 없이 즉각 도달하고 연속 탭 시 현재 위치에서 매끄럽게 전환된다.
    Animated.spring(translateX, {
      toValue: targetX,
      stiffness: 380,
      damping: 39,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, reducedMotion, segmentWidth, translateX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth);
    }
  };

  return (
    <View
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[styles.track, { backgroundColor: colors.surfaceSecondary }]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.indicator,
            {
              width: segmentWidth,
              backgroundColor: colors.surface,
              shadowColor: '#000',
              shadowOpacity: colors.isDark ? 0.35 : 0.08,
              transform: [{ translateX }],
            },
          ]}
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={() => {
              if (!active) {
                void Haptics.selectionAsync();
                onChange(opt.value);
              }
            }}
            style={({ pressed }) => [
              styles.segment,
              !active && pressed ? { opacity: 0.65 } : null,
            ]}
          >
            <Text
              style={[
                styles.label,
                {
                  color: active ? colors.text : colors.textSecondary,
                  fontWeight: active ? '700' : '500',
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              maxFontSizeMultiplier={1.25}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    height: 40,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    borderRadius: RADIUS.sm + 1,
    borderCurve: 'continuous',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  segment: {
    flex: 1,
    paddingHorizontal: 4,
    borderRadius: RADIUS.sm + 1,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
  },
});
