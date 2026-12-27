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
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { SPACE, useThemeColors } from '@/theme/colors';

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
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function CollapsibleSection({
  title,
  count,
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
    // 임계 감쇠 스프링(ζ = 1.0): 빠른 토글 시 현재 회전각에서 인터럽트되어 매끄럽게 전환된다.
    Animated.spring(rotateAnim, {
      toValue: open ? 1 : 0,
      stiffness: 360,
      damping: 38,
      mass: 1,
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
    <View style={[styles.section, { borderTopColor: colors.border }]}>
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
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {typeof count === 'number' && (
            <Text
              style={[styles.countText, { color: colors.textTertiary }]}
              maxFontSizeMultiplier={1.15}
            >
              {count}
            </Text>
          )}
        </View>
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ transform: [{ rotate: chevronRotate }] }}
        >
          <Ionicons name="chevron-down" size={17} color={colors.textTertiary} />
        </Animated.View>
      </Pressable>
      {open && <View style={styles.body}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  header: {
    minHeight: 52,
    paddingVertical: SPACE.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACE.sm,
  },
  title: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  countText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  body: {
    paddingTop: SPACE.xs,
    paddingBottom: SPACE.lg,
    gap: SPACE.md,
  },
});
