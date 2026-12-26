import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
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

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const colors = useThemeColors();

  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceSecondary }]}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) {
                void Haptics.selectionAsync();
                onChange(opt.value);
              }
            }}
            style={[
              styles.segment,
              active && [
                styles.activeSegment,
                {
                  backgroundColor: colors.surface,
                  shadowColor: '#000',
                  shadowOpacity: colors.isDark ? 0.35 : 0.08,
                },
              ],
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
    padding: 3,
    borderRadius: RADIUS.md,
    height: 40,
  },
  segment: {
    flex: 1,
    borderRadius: RADIUS.sm + 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSegment: {
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  label: {
    fontSize: 14,
  },
});
