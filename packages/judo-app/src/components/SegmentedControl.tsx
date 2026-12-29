import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SETTLE } from '@/lib/motion';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const UNDERLINE = 2;

/**
 * 내용 탭 (quiet v7): 낱말 탭, 높이 44. 고른 낱말은 먹색 700과 2pt 먹색 밑줄.
 * 밑줄은 고른 내용 탭에만 쓴다. 상자 · 그림자 없이, 탭 줄 아래에만 가는 선.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<string, { x: number; y: number; w: number; h: number }>>({});
  const x = useRef(new Animated.Value(0)).current;
  const w = useRef(new Animated.Value(1)).current;
  const didMeasureRef = useRef(false);

  const active = layouts[value];

  useEffect(() => {
    if (!active) return;
    // 1pt 너비 막대를 가운데 기준으로 늘리므로 가운데 위치로 옮긴다
    const targetX = active.x + active.w / 2 - 0.5;
    if (!didMeasureRef.current || reducedMotion) {
      didMeasureRef.current = true;
      x.setValue(targetX);
      w.setValue(active.w);
      return;
    }
    Animated.parallel([
      Animated.spring(x, { toValue: targetX, ...SETTLE, useNativeDriver: true }),
      Animated.spring(w, { toValue: active.w, ...SETTLE, useNativeDriver: true }),
    ]).start();
  }, [active, reducedMotion, x, w]);

  const handleLayout = (key: string) => (e: LayoutChangeEvent) => {
    const { x: lx, y: ly, width, height } = e.nativeEvent.layout;
    setLayouts((prev) => {
      const cur = prev[key];
      if (
        cur &&
        Math.abs(cur.x - lx) < 0.5 &&
        Math.abs(cur.y - ly) < 0.5 &&
        Math.abs(cur.w - width) < 0.5 &&
        Math.abs(cur.h - height) < 0.5
      ) {
        return prev;
      }
      return { ...prev, [key]: { x: lx, y: ly, w: width, h: height } };
    });
  };

  return (
    <View accessibilityRole="tablist" style={[styles.track, { borderBottomColor: colors.line }]}>
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onLayout={handleLayout(opt.value)}
            onPress={() => {
              if (!isActive) {
                void Haptics.selectionAsync();
                onChange(opt.value);
              }
            }}
            style={({ pressed }) => [styles.segment, !isActive && pressed ? { opacity: 0.6 } : null]}
          >
            <Text
              style={[
                styles.label,
                { color: isActive ? colors.ink : colors.t2, fontWeight: isActive ? '700' : '500' },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
      {active && (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.underline,
            // 큰 글자에서 두 줄로 넘어가도 고른 낱말이 있는 줄 바로 아래에 붙는다
            { top: active.y + active.h - UNDERLINE },
            { backgroundColor: colors.ink, transform: [{ translateX: x }, { scaleX: w }] },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACE.xl + SPACE.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    position: 'relative',
  },
  segment: {
    minHeight: 44,
    justifyContent: 'center',
  },
  label: {
    ...TYPE.body,
  },
  underline: {
    position: 'absolute',
    left: 0,
    width: 1,
    height: UNDERLINE,
  },
});
