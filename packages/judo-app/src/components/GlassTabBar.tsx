import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GLASS_INK, LIQUID_GLASS, useReduceTransparency } from '@/lib/liquid-glass';
import {
  BOTTOM_BAR_SIDE,
  SEARCH_BUTTON_GAP,
  SEARCH_BUTTON_SIZE,
  TAB_BAR_HEIGHT,
  emitTabReselect,
  tabBarBottom,
  type TabName,
} from '@/lib/tab-bar';
import { useKeyboardVisible } from '@/lib/use-keyboard-visible';
import { EASE_OUT, FADE_MS, SETTLE } from '@/lib/motion';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { useThemeColors } from '@/theme/colors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { name: TabName; label: string; href: Href; path: string; icon: IconName; iconSelected: IconName }[] = [
  { name: 'index', label: '도감', href: '/', path: '/', icon: 'grid-outline', iconSelected: 'grid' },
  { name: 'log', label: '기록', href: '/log', path: '/log', icon: 'calendar-outline', iconSelected: 'calendar' },
  { name: 'search', label: '검색', href: '/search', path: '/search', icon: 'search-outline', iconSelected: 'search' },
];
/** 왼쪽 알약에 들어가는 탭 (도감 · 기록). 나머지 검색은 오른쪽 둥근 단추. */
const CAPSULE_TABS = 2;
const SEARCH_INDEX = 2;

const INSET = 4;
/** 임계 감쇠에 가까운 스프링: 알약이 고른 칸으로 미끄러져 붙는다 */
const SPRING = { ...SETTLE, useNativeDriver: true } as const;

function tabIndexForPath(pathname: string): number {
  return TABS.findIndex((t) => t.path === pathname);
}

/**
 * 꽉 찬 하단 탭 막대. 시스템 NativeTabs 막대(hidden)는 화면 폭의 70%만 차지해서
 * 같은 Liquid Glass 재질(GlassView)로 폭을 다 쓰는 막대를 직접 그린다.
 * v6.2: iOS 26 시스템 막대처럼 검색은 오른쪽에 따로 떨어진 둥근 유리 단추(62×62)로 두고,
 * 도감 · 기록 알약이 남은 폭을 다 채운다. 두 조각은 각자의 GlassView라 쉴 때 따로 읽힌다.
 * 탭 화면 안에 있으므로 밀려 들어오는 화면 · 모달 · 시트가 그대로 덮는다.
 * 유리를 쓸 수 없거나 투명도 줄이기가 켜져 있으면 같은 모양의 불투명 두 조각이 된다.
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
  /** 알약 안 고른 칸 위치 (0 = 도감, 1 = 기록) */
  const pillX = useRef(new Animated.Value(Math.min(selected, CAPSULE_TABS - 1))).current;
  /** 알약 채움 (도감 · 기록을 골랐을 때 1) */
  const pillOpacity = useRef(new Animated.Value(selected === SEARCH_INDEX ? 0 : 1)).current;
  /** 검색 단추 안쪽 채움 (검색을 골랐을 때 1) */
  const searchFill = useRef(new Animated.Value(selected === SEARCH_INDEX ? 1 : 0)).current;
  const placedRef = useRef(false);
  const prevSelectedRef = useRef(selected);
  useEffect(() => {
    if (!itemWidth) return;
    const inCapsule = selected !== SEARCH_INDEX;
    const prev = prevSelectedRef.current;
    prevSelectedRef.current = selected;
    // 세 값은 늘 같은 selected에서 끝값을 받는다: 빠르게 연달아 눌러도 둘 다 고르거나 아무것도 안 고른 채로 멈추지 않는다.
    if (!placedRef.current || reducedMotion) {
      placedRef.current = true;
      pillX.stopAnimation();
      pillOpacity.stopAnimation();
      searchFill.stopAnimation();
      if (inCapsule) pillX.setValue(selected);
      pillOpacity.setValue(inCapsule ? 1 : 0);
      searchFill.setValue(inCapsule ? 0 : 1);
      return;
    }
    if (inCapsule) {
      if (prev === SEARCH_INDEX) {
        // 검색에서 돌아올 때는 옛 자리에서 미끄러져 오지 않고 고른 칸에서 바로 나타난다.
        pillX.stopAnimation();
        pillX.setValue(selected);
      } else {
        Animated.spring(pillX, { toValue: selected, ...SPRING }).start();
      }
    } else {
      // 검색으로 갈 때는 알약이 있던 자리에서 그대로 사라진다.
      pillX.stopAnimation();
    }
    const fade = { duration: FADE_MS, easing: EASE_OUT, useNativeDriver: true } as const;
    Animated.timing(pillOpacity, { toValue: inCapsule ? 1 : 0, ...fade }).start();
    Animated.timing(searchFill, { toValue: inCapsule ? 0 : 1, ...fade }).start();
  }, [selected, itemWidth, reducedMotion, pillX, pillOpacity, searchFill]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    setItemWidth((e.nativeEvent.layout.width - INSET * 2) / CAPSULE_TABS);
  };

  const onPress = (index: number) => {
    const tab = TABS[index];
    if (index === selected && pathIndex === index) {
      emitTabReselect(tab.name);
      return;
    }
    // 다른 탭으로 값이 바뀔 때만 (다시 누르기는 맨 위로 가기라 햅틱 없음)
    if (index !== pathIndex) void Haptics.selectionAsync();
    setSelected(index);
    router.navigate(tab.href);
  };

  // 유리를 못 쓰면 두 조각 모두 같은 불투명 면 · 테두리 · 그림자
  const solid = glass
    ? null
    : [
        styles.solidPiece,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.text,
          shadowOpacity: colors.isDark ? 0.42 : 0.1,
        },
      ];

  const search = TABS[SEARCH_INDEX];
  const searchSelected = selected === SEARCH_INDEX;

  // 같은 트리를 계속 둔다: 키보드 · 투명도 줄이기로 막대를 언마운트하면 Fabric이 이 뷰(tabbar 특성)를
  // 다른 화면에 재활용하면서 특성이 남아, 엉뚱한 버튼을 VoiceOver가 「탭」으로 읽는다 (시뮬레이터 실측).
  // 키보드가 떠 있으면 두 조각을 함께 키보드 밑으로 내려 두고 터치 · VoiceOver에서 뺀다.
  // 두 조각 사이 빈틈은 터치를 삼키지 않는다 (box-none).
  return (
    <View
      collapsable={false}
      accessibilityRole="tabbar"
      pointerEvents={keyboardVisible ? 'none' : 'box-none'}
      accessibilityElementsHidden={keyboardVisible}
      importantForAccessibility={keyboardVisible ? 'no-hide-descendants' : 'auto'}
      style={[styles.bar, { bottom: tabBarBottom(insets.bottom) }, keyboardVisible ? styles.underKeyboard : null]}
    >
      <GlassView
        isInteractive={glass}
        glassEffectStyle={glass ? 'regular' : 'none'}
        style={[styles.capsule, solid]}
      >
        <View style={styles.row} onLayout={onRowLayout}>
          {itemWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.pill,
                {
                  width: itemWidth,
                  backgroundColor: ink.accentSoft,
                  opacity: pillOpacity,
                  transform: [
                    {
                      translateX: pillX.interpolate({
                        inputRange: [0, CAPSULE_TABS - 1],
                        outputRange: [0, itemWidth * (CAPSULE_TABS - 1)],
                      }),
                    },
                  ],
                },
              ]}
            />
          )}
          {TABS.slice(0, CAPSULE_TABS).map((tab, index) => {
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
      </GlassView>
      <GlassView
        isInteractive={glass}
        glassEffectStyle={glass ? 'regular' : 'none'}
        style={[styles.searchButton, solid]}
      >
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={search.label}
          accessibilityState={{ selected: searchSelected }}
          onPress={() => onPress(SEARCH_INDEX)}
          style={styles.searchPress}
        >
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.searchFill, { backgroundColor: ink.accentSoft, opacity: searchFill }]}
          />
          <Ionicons
            name={searchSelected ? search.iconSelected : search.icon}
            size={25}
            color={searchSelected ? ink.accent : ink.textSecondary}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>
      </GlassView>
    </View>
  );
}

const styles = StyleSheet.create({
  // 알약 왼쪽 끝 · 검색 단추 오른쪽 끝이 미니 플레이어 양 끝(BOTTOM_BAR_SIDE)과 맞는다
  bar: {
    position: 'absolute',
    left: BOTTOM_BAR_SIDE,
    right: BOTTOM_BAR_SIDE,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    gap: SEARCH_BUTTON_GAP,
  },
  underKeyboard: {
    transform: [{ translateY: 400 }],
  },
  // GlassView는 자르지 않는다 (overflow 숨김 금지): 가장자리 하이라이트와 그림자가 잘린다.
  capsule: {
    flex: 1,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderCurve: 'continuous',
  },
  searchButton: {
    width: SEARCH_BUTTON_SIZE,
    height: SEARCH_BUTTON_SIZE,
    borderRadius: SEARCH_BUTTON_SIZE / 2,
  },
  solidPiece: {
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
  searchPress: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 알약과 같은 4pt 안쪽 채움
  searchFill: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    right: INSET,
    borderRadius: (SEARCH_BUTTON_SIZE - INSET * 2) / 2,
  },
});
