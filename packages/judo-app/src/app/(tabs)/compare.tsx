import React, { useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CONFUSABLES } from '@/data/confusables';
import { byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { ScalePressable } from '@/components/ScalePressable';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function CompareTabScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const reducedMotion = useReducedMotion();
  const { compareSlots, swapCompareSlots, clearCompareSlot } = usePreferences();
  const swapSpin = useRef(new Animated.Value(0)).current;
  const swapCountRef = useRef(0);

  const techA = compareSlots.a ? byId(compareSlots.a) : undefined;
  const techB = compareSlots.b ? byId(compareSlots.b) : undefined;
  const canCompare = Boolean(techA && techB && techA.id !== techB.id);
  const canSwap = Boolean(techA || techB);

  const openPicker = (slot: 'a' | 'b') => {
    void Haptics.selectionAsync();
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
      // Apple 회전 스프링(ζ ≈ 0.81): 연속 탭 시 현재 각도에서 매끄럽게 이어서 회전한다.
      Animated.spring(swapSpin, {
        toValue: swapCountRef.current,
        stiffness: 300,
        damping: 28,
        mass: 1,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleClear = (slot: 'a' | 'b') => {
    void Haptics.selectionAsync();
    clearCompareSlot(slot);
  };

  const openCompare = (ids: string[]) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/compare', params: { ids: ids.join(',') } });
  };

  const swapRotate = swapSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.largeTitle, { color: colors.text }]}>비교</Text>
        </View>

        {/* 미니멀 A ↔ B 대조 영역 (외곽 카드 박스 없이 직접 배치) */}
        <View style={styles.pickerSection}>
          <View style={styles.slotRow}>
            <View style={[styles.slotWrap, { backgroundColor: colors.surfaceSecondary }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={techA ? `기술 A: ${techA.ko}, 변경` : '기술 A 고르기'}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openPicker('a')}
                style={({ pressed }) => [styles.slotBtn, { opacity: pressed ? 0.72 : 1 }]}
              >
                <Text style={[styles.slotHint, { color: colors.textTertiary }]}>A</Text>
                <Text
                  style={[styles.slotTitle, { color: techA ? colors.text : colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {techA ? techA.ko : '기술 고르기'}
                </Text>
              </Pressable>
              {techA && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="기술 A 선택 해제"
                  hitSlop={8}
                  onPress={() => handleClear('a')}
                  style={styles.clearSlotBtn}
                >
                  <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
                </Pressable>
              )}
            </View>

            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="기술 A와 B 바꾸기"
              disabled={!canSwap}
              onPress={handleSwap}
              hitSlop={6}
              contentStyle={[styles.swapBtn, { opacity: canSwap ? 1 : 0.35 }]}
            >
              <Animated.View style={{ transform: [{ rotate: swapRotate }] }}>
                <Ionicons
                  name="swap-horizontal"
                  size={19}
                  color={canSwap ? colors.text : colors.textTertiary}
                />
              </Animated.View>
            </ScalePressable>

            <View style={[styles.slotWrap, { backgroundColor: colors.surfaceSecondary }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={techB ? `기술 B: ${techB.ko}, 변경` : '기술 B 고르기'}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openPicker('b')}
                style={({ pressed }) => [styles.slotBtn, { opacity: pressed ? 0.72 : 1 }]}
              >
                <Text style={[styles.slotHint, { color: colors.textTertiary }]}>B</Text>
                <Text
                  style={[styles.slotTitle, { color: techB ? colors.text : colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {techB ? techB.ko : '기술 고르기'}
                </Text>
              </Pressable>
              {techB && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="기술 B 선택 해제"
                  hitSlop={8}
                  onPress={() => handleClear('b')}
                  style={styles.clearSlotBtn}
                >
                  <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
                </Pressable>
              )}
            </View>
          </View>

          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canCompare }}
            disabled={!canCompare}
            onPress={() => techA && techB && openCompare([techA.id, techB.id])}
            contentStyle={[
              styles.ctaBtn,
              { backgroundColor: canCompare ? colors.accent : colors.surfaceSecondary },
            ]}
          >
            <Text
              style={[
                styles.ctaText,
                { color: canCompare ? colors.onAccent : colors.textTertiary },
              ]}
              maxFontSizeMultiplier={1.25}
            >
              {canCompare ? '나란히 비교하기' : '서로 다른 두 기술을 골라 주세요'}
            </Text>
          </ScalePressable>
        </View>

        {/* 자주 헷갈리는 기술 (canvas 위 헤어라인 리스트) */}
        <View style={styles.listSection}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>
            자주 헷갈리는 기술
          </Text>
          <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
            {CONFUSABLES.map((group, idx) => {
              const title = group.ids.map((id) => byId(id)?.ko ?? id).join(' · ');
              const firstDiff = group.differences[0]?.text
                ? hideHanjaInParens(group.differences[0].text)
                : '';

              return (
                <View key={group.ids.join('-')}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${title} 나란히 비교하기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => openCompare(group.ids)}
                    style={({ pressed }) => [
                      styles.groupRow,
                      { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                    ]}
                  >
                    <View style={styles.groupRowBody}>
                      <Text
                        style={[styles.groupTitle, { color: colors.text }]}
                        numberOfLines={2}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {title}
                      </Text>
                      {firstDiff.length > 0 && (
                        <Text
                          style={[styles.groupDiff, { color: colors.textSecondary }]}
                          numberOfLines={1}
                          lineBreakStrategyIOS="hangul-word"
                        >
                          {firstDiff}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                  </Pressable>
                  {idx < CONFUSABLES.length - 1 && (
                    <View
                      style={[
                        styles.rule,
                        { backgroundColor: colors.border, marginLeft: SPACE.lg },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
    gap: SPACE.xxl,
  },
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  largeTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  pickerSection: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs + 2,
  },
  slotWrap: {
    flex: 1,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    position: 'relative',
  },
  slotBtn: {
    paddingLeft: SPACE.md,
    paddingRight: 28,
    paddingVertical: SPACE.md,
    gap: 2,
  },
  clearSlotBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  swapBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotHint: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  slotTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  ctaBtn: {
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  listSection: {
    gap: SPACE.sm,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 3,
    gap: SPACE.md,
  },
  groupRowBody: {
    flex: 1,
    gap: 3,
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  groupDiff: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
