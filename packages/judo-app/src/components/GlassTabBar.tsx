import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GLASS_INK, LIQUID_GLASS, useReduceTransparency } from '@/lib/liquid-glass';
import {
  BOTTOM_BAR_SIDE,
  TAB_BAR_HEIGHT,
  emitTabReselect,
  tabBarBottom,
  type TabName,
} from '@/lib/tab-bar';
import { useKeyboardVisible } from '@/lib/use-keyboard-visible';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { useThemeColors } from '@/theme/colors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { name: TabName; label: string; href: Href; path: string; icon: IconName; iconSelected: IconName }[] = [
  { name: 'index', label: '도감', href: '/', path: '/', icon: 'grid-outline', iconSelected: 'grid' },
  { name: 'log', label: '기록', href: '/log', path: '/log', icon: 'calendar-outline', iconSelected: 'calendar' },
  { name: 'search', label: '검색', href: '/search', path: '/search', icon: 'search-outline', iconSelected: 'search' },
];

const INSET = 4;
/** 임계 감쇠에 가까운 스프링: 알약이 고른 칸으로 미끄러져 붙는다 */
const SPRING = { stiffness: 420, damping: 40, mass: 1, useNativeDriver: true } as const;

function tabIndexForPath(pathname: string): number {
  return TABS.findIndex((t) => t.path === pathname);
}

/**
 * v6.0b 꽉 찬 하단 탭 막대. 시스템 NativeTabs 막대(hidden)는 화면 폭의 70%만 차지해서
 * 같은 Liquid Glass 재질(GlassView)로 폭을 다 쓰는 막대를 직접 그린다.
 * 탭 화면 안에 있으므로 밀려 들어오는 화면 · 모달 · 시트가 그대로 덮는다.
 * 유리를 쓸 수 없거나 투명도 줄이기가 켜져 있으면 같은 모양의 불투명 막대가 된다.
 * 스크롤 때 줄어드는 시스템 동작은 흉내 내지 않는다.
 */
export function GlassTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const reduceTransparency = useReduceTransparency();
  const keyboardVisible = useKeyboardVisible();
  const glass = LIQUID_GLASS && !reduceTransparency;
  const ink = glass && GLASS_INK ? GLASS_INK : colors;

  // 탭 위로 다른 화면이 올라와 있을 때(pathname이 /basics 등)도 마지막 탭을 고른 채로 둔다.
  const [selected, setSelected] = useState(() => Math.max(0, tabIndexForPath(pathname)));
  const pathIndex = tabIndexForPath(pathname);
  useEffect(() => {
    if (pathIndex >= 0) setSelected(pathIndex);
  }, [pathIndex]);

  const [itemWidth, setItemWidth] = useState(0);
  const pill = useRef(new Animated.Value(selected)).current;
  const placedRef = useRef(false);
  useEffect(() => {
    if (!itemWidth) return;
    if (!placedRef.current || reducedMotion) {
      placedRef.current = true;
      pill.setValue(selected);
      return;
    }
    Animated.spring(pill, { toValue: selected, ...SPRING }).start();
  }, [selected, itemWidth, reducedMotion, pill]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    setItemWidth((e.nativeEvent.layout.width - INSET * 2) / TABS.length);
  };

  const onPress = (index: number) => {
    const tab = TABS[index];
    if (index === selected && pathIndex === index) {
      emitTabReselect(tab.name);
      return;
    }
    setSelected(index);
    router.navigate(tab.href);
  };

  const content = (
    <View style={styles.row} onLayout={onRowLayout} accessibilityRole="tabbar">
      {itemWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            {
              width: itemWidth,
              backgroundColor: ink.accentSoft,
              transform: [
                {
                  translateX: pill.interpolate({
                    inputRange: [0, TABS.length - 1],
                    outputRange: [0, itemWidth * (TABS.length - 1)],
                  }),
                },
              ],
            },
          ]}
        />
      )}
      {TABS.map((tab, index) => {
        const isSelected = index === selected;
        const tint = isSelected ? ink.accent : ink.textSecondary;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onPress(index)}
            style={styles.item}
          >
            <Ionicons
              name={isSelected ? tab.iconSelected : tab.icon}
              size={23}
              color={tint}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[styles.label, { color: tint }, isSelected && styles.labelSelected]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const position = { bottom: tabBarBottom(insets.bottom) };

  // 같은 트리를 계속 둔다: 키보드 · 투명도 줄이기로 막대를 언마운트하면 Fabric이 이 뷰(tabbar 특성)를
  // 다른 화면에 재활용하면서 특성이 남아, 엉뚱한 버튼을 VoiceOver가 「탭」으로 읽는다 (시뮬레이터 실측).
  // 키보드가 떠 있으면 키보드 밑으로 내려 두고 터치 · VoiceOver에서 뺀다.
  return (
    <GlassView
      isInteractive={glass}
      glassEffectStyle={glass ? 'regular' : 'none'}
      pointerEvents={keyboardVisible ? 'none' : 'auto'}
      accessibilityElementsHidden={keyboardVisible}
      importantForAccessibility={keyboardVisible ? 'no-hide-descendants' : 'auto'}
      style={[
        styles.bar,
        position,
        keyboardVisible ? styles.underKeyboard : null,
        glass
          ? null
          : [
              styles.solidBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.text,
                shadowOpacity: colors.isDark ? 0.42 : 0.1,
              },
            ],
      ]}
    >
      {content}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: BOTTOM_BAR_SIDE,
    right: BOTTOM_BAR_SIDE,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderCurve: 'continuous',
  },
  underKeyboard: {
    transform: [{ translateY: 400 }],
  },
  solidBar: {
    borderWidth: StyleSheet.hairlineWidth,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    padding: INSET,
  },
  pill: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    borderRadius: (TAB_BAR_HEIGHT - INSET * 2) / 2,
    borderCurve: 'continuous',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  labelSelected: {
    fontWeight: '700',
  },
});
