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
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { ScalePressable } from '@/components/ScalePressable';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function CompareTabScreen() {
  const colors = useThemeColors();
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
      Animated.timing(swapSpin, {
        toValue: swapCountRef.current,
        duration: 200,
        easing: EASE_OUT,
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.largeTitle, { color: colors.text }]}>비교</Text>
        <Text
          style={[styles.subtitle, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          비슷한 두 기술의 차이를 영상과 단계로 나란히 봐요
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {/* 직접 비교하기 카드 */}
        <View
          style={[
            styles.pickerCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardLabel, { color: colors.textSecondary }]}>직접 비교하기</Text>
          <View style={styles.slotRow}>
            <View
              style={[
                styles.slotWrap,
                {
                  backgroundColor: colors.bg,
                  borderColor: techA ? colors.accent : colors.border,
                },
              ]}
            >
              <Pressable
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openPicker('a')}
                style={({ pressed }) => [styles.slotBtn, { opacity: pressed ? 0.78 : 1 }]}
              >
                <Text style={[styles.slotHint, { color: colors.textTertiary }]}>기술 A</Text>
                <Text
                  style={[styles.slotTitle, { color: techA ? colors.text : colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {techA ? techA.ko : '고르기'}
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
              contentStyle={[
                styles.swapBtn,
                {
                  backgroundColor: colors.surfaceSecondary,
                  opacity: canSwap ? 1 : 0.4,
                },
              ]}
            >
              <Animated.View style={{ transform: [{ rotate: swapRotate }] }}>
                <Ionicons
                  name="swap-horizontal"
                  size={18}
                  color={canSwap ? colors.text : colors.textTertiary}
                />
              </Animated.View>
            </ScalePressable>

            <View
              style={[
                styles.slotWrap,
                {
                  backgroundColor: colors.bg,
                  borderColor: techB ? colors.accent : colors.border,
                },
              ]}
            >
              <Pressable
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openPicker('b')}
                style={({ pressed }) => [styles.slotBtn, { opacity: pressed ? 0.78 : 1 }]}
              >
                <Text style={[styles.slotHint, { color: colors.textTertiary }]}>기술 B</Text>
                <Text
                  style={[styles.slotTitle, { color: techB ? colors.text : colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {techB ? techB.ko : '고르기'}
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

        {/* 자주 헷갈리는 기술 (단일 Grouped Inset 카드 4행) */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            자주 헷갈리는 기술
          </Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {CONFUSABLES.map((group, idx) => {
              const title = group.ids.map((id) => byId(id)?.ko ?? id).join(' · ');
              const firstDiff = group.differences[0]?.text
                ? hideHanjaInParens(group.differences[0].text)
                : '';

              return (
                <Pressable
                  key={group.ids.join('-')}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => openCompare(group.ids)}
                  style={({ pressed }) => [
                    styles.groupRow,
                    {
                      backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                      borderBottomColor: colors.border,
                      borderBottomWidth:
                        idx < CONFUSABLES.length - 1 ? StyleSheet.hairlineWidth : 0,
                    },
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
                  <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                </Pressable>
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
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.md,
    gap: 4,
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
  },
  scroll: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: 110,
    gap: SPACE.xl,
  },
  pickerCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    padding: SPACE.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: SPACE.md,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  slotWrap: {
    flex: 1,
    borderRadius: RADIUS.md,
    borderWidth: 1,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  slotTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  ctaBtn: {
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  section: {
    gap: SPACE.sm + 2,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  groupCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
  },
  groupRowBody: {
    flex: 1,
    gap: 3,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  groupDiff: {
    fontSize: 13,
    lineHeight: 18,
  },
});
