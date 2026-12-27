import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const COLLAPSE_LAYOUT_CONFIG = {
  duration: 220,
  create: {
    type: LayoutAnimation.Types.easeOut,
    property: LayoutAnimation.Properties.opacity,
  },
  update: {
    type: LayoutAnimation.Types.easeOut,
  },
  delete: {
    type: LayoutAnimation.Types.easeOut,
    property: LayoutAnimation.Properties.opacity,
  },
};

interface CollapsibleSectionProps {
  title: string;
  count?: number;
  icon?: keyof typeof Ionicons.glyphMap;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function CollapsibleSection({
  title,
  count,
  icon,
  defaultOpen = false,
  children,
}: CollapsibleSectionProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen);
  const rotateAnim = useRef(new Animated.Value(defaultOpen ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      rotateAnim.stopAnimation();
      rotateAnim.setValue(open ? 1 : 0);
      return;
    }
    Animated.timing(rotateAnim, {
      toValue: open ? 1 : 0,
      duration: 200,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [open, reducedMotion, rotateAnim]);

  const toggle = () => {
    void Haptics.selectionAsync();
    if (!reducedMotion) {
      LayoutAnimation.configureNext(COLLAPSE_LAYOUT_CONFIG);
    }
    setOpen((prev) => !prev);
  };

  const chevronRotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        onPress={toggle}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.header,
          { backgroundColor: pressed ? colors.surfaceSecondary : 'transparent' },
        ]}
      >
        <View style={styles.headerLeft}>
          {icon && <Ionicons name={icon} size={18} color={colors.accent} />}
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {typeof count === 'number' && (
            <View style={[styles.countBadge, { backgroundColor: colors.surfaceSecondary }]}>
              <Text
                style={[styles.countText, { color: colors.textSecondary }]}
                maxFontSizeMultiplier={1.15}
              >
                {count}
              </Text>
            </View>
          )}
        </View>
        <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
          <Ionicons name="chevron-down" size={18} color={colors.textTertiary} />
        </Animated.View>
      </Pressable>
      {open && (
        <View style={[styles.body, { borderTopColor: colors.border }]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    minHeight: 52,
    paddingHorizontal: SPACE.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  title: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
});
