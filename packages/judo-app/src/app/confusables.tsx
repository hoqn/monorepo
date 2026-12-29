import React, { useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CONFUSABLES } from '@/data/confusables';
import { byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { ScalePressable } from '@/components/ScalePressable';
import { SETTLE } from '@/lib/motion';
import { DISABLED_OPACITY, PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

export default function ConfusablesScreen() {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const { compareSlots, swapCompareSlots, clearCompareSlot, hasNowPlaying } = usePreferences();
  const swapSpin = useRef(new Animated.Value(0)).current;
  const swapCountRef = useRef(0);

  const techA = compareSlots.a ? byId(compareSlots.a) : undefined;
  const techB = compareSlots.b ? byId(compareSlots.b) : undefined;
  const canCompare = Boolean(techA && techB && techA.id !== techB.id);
  const canSwap = Boolean(techA || techB);

  const openPicker = (slot: 'a' | 'b') => {
    const excludeId = slot === 'a' ? compareSlots.b : compareSlots.a;
    router.push({
      pathname: '/pick-technique',
      params: excludeId ? { mode: 'slot', slot, excludeId } : { mode: 'slot', slot },
    });
  };

  const handleSwap = () => {
    if (!canSwap) return;
    void Haptics.selectionAsync();
    swapCompareSlots();
    if (!reducedMotion) {
      swapCountRef.current += 1;
      // 제자리에 앉기 스프링(SETTLE): 연속 탭 시 현재 각도에서 매끄럽게 이어서 회전한다.
      Animated.spring(swapSpin, {
        toValue: swapCountRef.current,
        ...SETTLE,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleClear = (slot: 'a' | 'b') => {
    clearCompareSlot(slot);
  };

  const openCompare = (ids: string[]) => {
    router.push({ pathname: '/compare', params: { ids: ids.join(',') } });
  };

  const swapRotate = swapSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const renderSlot = (slot: 'a' | 'b') => {
    const tech = slot === 'a' ? techA : techB;
    const letter = slot === 'a' ? 'A' : 'B';
    return (
      <View style={[styles.slot, { backgroundColor: colors.fill }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tech ? `기술 ${letter}: ${tech.ko}, 변경` : `기술 ${letter} 고르기`}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => openPicker(slot)}
          style={({ pressed }) => [styles.slotBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.slotHint, { color: colors.t2 }]}>{letter}</Text>
          <Text
            style={[styles.slotTitle, tech ? { color: colors.ink, fontWeight: '600' } : { color: colors.t2 }]}
            numberOfLines={2}
          >
            {tech ? tech.ko : '기술 고르기'}
          </Text>
        </Pressable>
        {tech && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`기술 ${letter} 선택 해제`}
            onPress={() => handleClear(slot)}
            style={({ pressed }) => [styles.clearSlotBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={colors.t2}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <ScrollView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      contentContainerStyle={[styles.scroll, { paddingBottom: hasNowPlaying ? 104 : 40 }]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      {/* 자주 헷갈리는 기술: 상자 · 선 없이 여백으로 나눈 줄 */}
      <View style={styles.listSection}>
        <Text style={[styles.overline, { color: colors.t2 }]} accessibilityRole="header">
          자주 헷갈리는 기술
        </Text>
        <View>
          {CONFUSABLES.map((group) => {
            const title = group.ids.map((id) => byId(id)?.ko ?? id).join(' · ');
            const firstDiff = group.differences[0]?.text ? hideHanjaInParens(group.differences[0].text) : '';

            return (
              <Pressable
                key={group.ids.join('-')}
                accessibilityRole="button"
                accessibilityLabel={`${title} 나란히 비교하기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openCompare(group.ids)}
                style={({ pressed }) => [styles.groupRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={styles.groupRowBody}>
                  <Text
                    style={[styles.groupTitle, { color: colors.ink }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {title}
                  </Text>
                  {firstDiff.length > 0 && (
                    <Text
                      style={[styles.groupDiff, { color: colors.t2 }]}
                      numberOfLines={2}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {firstDiff}
                    </Text>
                  )}
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.t2}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 직접 두 기술 비교: A · B 알약 두 줄과 바꾸기 */}
      <View style={styles.pickerSection}>
        <Text style={[styles.overlineInline, { color: colors.t2 }]} accessibilityRole="header">
          직접 두 기술 비교
        </Text>
        <View style={styles.slotRow}>
          <View style={styles.slotColumn}>
            {renderSlot('a')}
            {renderSlot('b')}
          </View>

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="기술 A와 B 바꾸기"
            accessibilityState={{ disabled: !canSwap }}
            disabled={!canSwap}
            onPress={handleSwap}
            contentStyle={[styles.swapBtn, { opacity: canSwap ? 1 : DISABLED_OPACITY }]}
          >
            <Animated.View style={{ transform: [{ rotate: swapRotate }] }}>
              <Ionicons
                name="swap-vertical"
                size={22}
                color={colors.ink}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </Animated.View>
          </ScalePressable>
        </View>

        <ScalePressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canCompare }}
          disabled={!canCompare}
          onPress={() => techA && techB && openCompare([techA.id, techB.id])}
          contentStyle={[
            styles.ctaBtn,
            canCompare
              ? { backgroundColor: colors.ink }
              : { backgroundColor: colors.fill, opacity: DISABLED_OPACITY },
          ]}
        >
          <Text
            style={[styles.ctaText, { color: canCompare ? colors.bg : colors.ink }]}
            lineBreakStrategyIOS="hangul-word"
          >
            {canCompare ? '나란히 비교하기' : '서로 다른 두 기술을 골라 주세요'}
          </Text>
        </ScalePressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingTop: SPACE.sm,
    gap: SPACE.xxl + SPACE.xs,
  },
  listSection: {
    gap: SPACE.xs,
  },
  overline: {
    ...TYPE.small,
    fontWeight: '600',
    paddingHorizontal: PAGE_MARGIN,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
    minHeight: TAP_MIN,
  },
  groupRowBody: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  groupDiff: {
    ...TYPE.small,
  },
  overlineInline: {
    ...TYPE.small,
    fontWeight: '600',
  },
  pickerSection: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.md,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  slotColumn: {
    flex: 1,
    gap: SPACE.sm,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    paddingLeft: SPACE.xl,
    paddingRight: SPACE.xs,
  },
  slotBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: TAP_MIN + 4,
    paddingVertical: SPACE.xs,
  },
  slotHint: {
    ...TYPE.cap,
  },
  slotTitle: {
    ...TYPE.body,
    flexShrink: 1,
  },
  clearSlotBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtn: {
    minHeight: TAP_MIN + 4,
    paddingVertical: SPACE.sm + 2,
    paddingHorizontal: SPACE.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    ...TYPE.body,
    fontWeight: '600',
    textAlign: 'center',
  },
});
