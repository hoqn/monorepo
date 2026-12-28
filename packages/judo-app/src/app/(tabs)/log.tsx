import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId, groupOf } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import {
  buildMonthGrid,
  dayDotKind,
  formatDateHeading,
  FUNDAMENTAL_SHORT_LABEL,
  monthSummary,
  toDateKey,
} from '@/lib/training-logs';
import { MAX_PLAYLISTS } from '@/lib/storage';
import { RADIUS, SPACE, useThemeColors, type ThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const SET_MAX_TECHNIQUES = 6;
/** 가로 스와이프로 인정하기 시작하는 이동량(pt). 세로 스크롤과 겹치지 않게 기울기도 함께 본다. */
const SWIPE_CAPTURE_DX = 16;
const SWIPE_DOMINANCE = 1.4;
/** 손을 뗄 때 이 이상 움직였으면 달을 넘긴다. */
const SWIPE_COMMIT_DX = 44;
const MONTH_FADE_MS = 140;

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function techniqueDot(colors: ThemeColors, technique: Technique): string {
  return groupOf(technique.category) === '메치기' ? colors.throwTint : colors.grappleTint;
}

function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

function openDay(dateKey: string) {
  router.push({ pathname: '/log-day', params: { date: dateKey } });
}

function openTechnique(id: string) {
  router.push({ pathname: '/technique/[id]', params: { id, from: 'log' } });
}

/**
 * 「기록」 탭: 한 달 달력 + 고른 날의 태그 + 이번 달 배운 기술.
 * 메모·연속 기록·알림 없이, 날짜를 누르고 태그를 누르면 끝.
 */
export default function LogScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const isFocused = useIsFocused();
  const { trainingLogs, hasNowPlaying, createPlaylist } = usePreferences();
  const reducedMotion = useReducedMotion();

  // 자정을 넘겨 다시 돌아와도 오늘이 맞도록 포커스마다 다시 계산한다.
  const today = useMemo(() => new Date(), [isFocused]);
  const todayKey = toDateKey(today);
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;

  const [view, setView] = useState({ year: todayYear, month: todayMonth });
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const isCurrentMonth = view.year === todayYear && view.month === todayMonth;
  const grid = useMemo(() => buildMonthGrid(view.year, view.month), [view]);
  const summary = useMemo(
    () => monthSummary(trainingLogs, view.year, view.month),
    [trainingLogs, view],
  );
  const selectedLog = Object.prototype.hasOwnProperty.call(trainingLogs, selectedKey)
    ? trainingLogs[selectedKey]
    : undefined;

  const gridOpacity = useRef(new Animated.Value(1)).current;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const fadeInGrid = () => {
    if (reducedMotionRef.current) return;
    gridOpacity.stopAnimation();
    gridOpacity.setValue(0.65);
    Animated.timing(gridOpacity, {
      toValue: 1,
      duration: MONTH_FADE_MS,
      useNativeDriver: true,
    }).start();
  };

  const shiftMonth = (delta: number) => {
    fadeInGrid();
    setView((prev) => {
      const d = new Date(prev.year, prev.month - 1 + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });
  };

  // PanResponder는 한 번만 만들므로 최신 값은 ref로 읽는다.
  const isCurrentMonthRef = useRef(isCurrentMonth);
  isCurrentMonthRef.current = isCurrentMonth;
  const shiftMonthRef = useRef(shiftMonth);
  shiftMonthRef.current = shiftMonth;

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          Math.abs(g.dx) > SWIPE_CAPTURE_DX && Math.abs(g.dx) > Math.abs(g.dy) * SWIPE_DOMINANCE,
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_e, g) => {
          if (g.dx <= -SWIPE_COMMIT_DX) {
            if (isCurrentMonthRef.current) return;
            void Haptics.selectionAsync();
            shiftMonthRef.current(1);
          } else if (g.dx >= SWIPE_COMMIT_DX) {
            void Haptics.selectionAsync();
            shiftMonthRef.current(-1);
          }
        },
      }),
    [],
  );

  useEffect(() => () => gridOpacity.stopAnimation(), [gridOpacity]);

  const goToday = () => {
    setView({ year: todayYear, month: todayMonth });
    setSelectedKey(todayKey);
  };

  const selectDay = (dateKey: string) => {
    if (dateKey > todayKey) return;
    void Haptics.selectionAsync();
    setSelectedKey(dateKey);
  };

  const topTechniques = useMemo(
    () =>
      summary.topTechniques
        .map(({ techniqueId, count }) => ({ technique: byId(techniqueId), count }))
        .filter((x): x is { technique: Technique; count: number } => x.technique !== undefined),
    [summary.topTechniques],
  );

  const makeSet = () => {
    const ids = topTechniques.slice(0, SET_MAX_TECHNIQUES).map((x) => x.technique.id);
    const created = createPlaylist(`${view.month}월 배운 기술`, ids);
    if (!created) {
      Alert.alert(
        '세트가 가득 찼어요',
        `연결 세트는 ${MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 시도해 주세요.`,
      );
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push({ pathname: '/playlist/[id]', params: { id: created.id, from: 'log' } });
  };

  const selectedTechniques = (selectedLog?.techniqueIds ?? [])
    .map(byId)
    .filter((t): t is Technique => t !== undefined);
  const selectedFundamentals = selectedLog?.fundamentalIds ?? [];
  const selectedTagCount = selectedTechniques.length + selectedFundamentals.length;
  const selectedIsToday = selectedKey === todayKey;
  const summaryTitle = isCurrentMonth ? '이번 달 배운 기술' : `${view.month}월 배운 기술`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: canvas }} edges={['top']}>
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentContainerStyle={{
          paddingHorizontal: SPACE.lg,
          gap: SPACE.xl,
          paddingBottom: hasNowPlaying ? 172 : 110,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 큰 제목 + 오늘 기록 */}
        <View style={styles.titleRow}>
          <Text
            style={[styles.screenTitle, { color: colors.text }]}
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            기록
          </Text>
          <ScalePressable
            scaleTo={0.95}
            accessibilityRole="button"
            accessibilityLabel="오늘 도장 기록하기"
            onPress={() => openDay(todayKey)}
            contentStyle={[styles.todayCta, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.todayCtaText, { color: colors.onAccent }]} maxFontSizeMultiplier={1.2}>
              오늘 기록
            </Text>
          </ScalePressable>
        </View>

        {/* 1. 한 달 달력 */}
        <View style={styles.calendar}>
          <View style={styles.monthBar}>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="이전 달"
              onPress={() => shiftMonth(-1)}
              style={styles.monthArrow}
            >
              <Ionicons name="chevron-back" size={20} color={colors.accent} {...HIDDEN_FROM_A11Y} />
            </ScalePressable>
            <View style={styles.monthTitleWrap}>
              <Text
                style={[styles.monthTitle, { color: colors.text }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                accessibilityRole="header"
              >
                {`${view.year}년 ${view.month}월`}
                {summary.visitCount > 0 ? ` · ${summary.visitCount}회` : ''}
              </Text>
              {!isCurrentMonth && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="이번 달로 돌아가기"
                  hitSlop={8}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={goToday}
                  style={({ pressed }) => [
                    styles.todayPill,
                    { backgroundColor: colors.surfaceSecondary, opacity: pressed ? 0.76 : 1 },
                  ]}
                >
                  <Text style={[styles.todayPillText, { color: colors.textSecondary }]}>오늘</Text>
                </Pressable>
              )}
            </View>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="다음 달"
              accessibilityState={{ disabled: isCurrentMonth }}
              disabled={isCurrentMonth}
              onPress={() => shiftMonth(1)}
              style={[styles.monthArrow, { opacity: isCurrentMonth ? 0.3 : 1 }]}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.accent} {...HIDDEN_FROM_A11Y} />
            </ScalePressable>
          </View>

          <View style={styles.weekRow} {...HIDDEN_FROM_A11Y}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekday, { color: colors.textTertiary }]}>
                {w}
              </Text>
            ))}
          </View>

          <Animated.View
            style={[styles.grid, { opacity: gridOpacity }]}
            {...swipeResponder.panHandlers}
          >
            {grid.map((cell, idx) => {
              if (!cell) return <View key={`pad-${idx}`} style={styles.cell} />;
              const log = Object.prototype.hasOwnProperty.call(trainingLogs, cell.dateKey)
                ? trainingLogs[cell.dateKey]
                : undefined;
              const dots = dayDotKind(log);
              const isFuture = cell.dateKey > todayKey;
              const isSelected = cell.dateKey === selectedKey;
              const isToday = cell.dateKey === todayKey;
              const circleBg = isSelected
                ? colors.accent
                : isToday
                  ? colors.surfaceSecondary
                  : 'transparent';
              const numColor = isSelected
                ? colors.onAccent
                : isFuture
                  ? colors.textTertiary
                  : colors.text;
              const bold = isSelected || isToday;
              return (
                <Pressable
                  key={cell.dateKey}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDateHeading(cell.dateKey)}${isToday ? ', 오늘' : ''}${log ? ', 기록 있음' : ''}`}
                  accessibilityState={{ selected: isSelected, disabled: isFuture }}
                  disabled={isFuture}
                  onPress={() => selectDay(cell.dateKey)}
                  style={[styles.cell, isFuture ? { opacity: 0.35 } : null]}
                >
                  <View style={[styles.dayCircle, { backgroundColor: circleBg }]}>
                    <Text
                      style={[
                        styles.dayNum,
                        { color: numColor, fontWeight: bold ? '700' : '500' },
                      ]}
                      maxFontSizeMultiplier={1.15}
                    >
                      {cell.day}
                    </Text>
                  </View>
                  <View style={styles.dotRow}>
                    {dots.hasThrow && <Dot color={colors.throwTint} />}
                    {dots.hasGrapple && <Dot color={colors.grappleTint} />}
                    {log && dots.hasNeutral && <Dot color={colors.accent} />}
                  </View>
                </Pressable>
              );
            })}
          </Animated.View>

          {summary.visitCount > 0 && (
            <View style={styles.legend} {...HIDDEN_FROM_A11Y}>
              <Dot color={colors.throwTint} />
              <Text style={[styles.legendText, { color: colors.textTertiary }]}>메치기</Text>
              <Text style={[styles.legendText, { color: colors.textTertiary }]}>·</Text>
              <Dot color={colors.grappleTint} />
              <Text style={[styles.legendText, { color: colors.textTertiary }]}>굳히기</Text>
              <Text style={[styles.legendText, { color: colors.textTertiary }]}>·</Text>
              <Dot color={colors.accent} />
              <Text style={[styles.legendText, { color: colors.textTertiary }]}>출석</Text>
            </View>
          )}
        </View>

        {/* 2. 고른 날 */}
        <View style={[styles.dayCard, { backgroundColor: colors.surfaceSecondary }]}>
          <View style={styles.dayCardTop}>
            <Text
              style={[styles.dayHeading, { color: colors.text }]}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.25}
            >
              {formatDateHeading(selectedKey)}
            </Text>
            {selectedLog && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${formatDateHeading(selectedKey)} 기록 편집`}
                hitSlop={10}
                onPress={() => openDay(selectedKey)}
              >
                <Text style={[styles.editText, { color: colors.accent }]}>편집</Text>
              </Pressable>
            )}
          </View>

          {selectedLog && selectedTagCount > 0 && (
            <View style={styles.tagList}>
              {selectedTechniques.map((t) => (
                <ScalePressable
                  key={t.id}
                  scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.ko} 기술 보기`}
                  onPress={() => openTechnique(t.id)}
                  contentStyle={[styles.tagRow, { backgroundColor: canvas }]}
                >
                  <Dot color={techniqueDot(colors, t)} />
                  <Text
                    style={[styles.tagName, { color: colors.text }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.25}
                  >
                    {t.ko}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={colors.textTertiary}
                    {...HIDDEN_FROM_A11Y}
                  />
                </ScalePressable>
              ))}
              {selectedFundamentals.map((fid) => (
                <ScalePressable
                  key={fid}
                  scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`기초 ${FUNDAMENTAL_SHORT_LABEL[fid] ?? fid} 보기`}
                  onPress={() => router.push({ pathname: '/basics', params: { fundamentalId: fid, from: 'log' } })}
                  contentStyle={[styles.tagRow, { backgroundColor: canvas }]}
                >
                  <Dot color={colors.accent} />
                  <Text
                    style={[styles.tagName, { color: colors.text }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.25}
                  >
                    {FUNDAMENTAL_SHORT_LABEL[fid] ?? fid}
                  </Text>
                  <Text style={[styles.tagMeta, { color: colors.textTertiary }]}>기초</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={colors.textTertiary}
                    {...HIDDEN_FROM_A11Y}
                  />
                </ScalePressable>
              ))}
            </View>
          )}

          {selectedLog && selectedTagCount === 0 && (
            <View style={styles.quietBlock}>
              <Text
                style={[styles.quietText, { color: colors.textSecondary }]}
                lineBreakStrategyIOS="hangul-word"
              >
                도장 출석을 기록했어요
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="배운 기술 태그 추가"
                hitSlop={10}
                onPress={() => openDay(selectedKey)}
              >
                <Text style={[styles.addTagLink, { color: colors.accent }]}>+ 배운 기술 태그 추가</Text>
              </Pressable>
            </View>
          )}

          {!selectedLog && (
            <View style={styles.quietBlock}>
              <Text style={[styles.quietText, { color: colors.textSecondary }]}>기록이 없어요</Text>
              <ScalePressable
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel={`${formatDateHeading(selectedKey)} 도장 기록하기`}
                onPress={() => openDay(selectedKey)}
                contentStyle={[
                  styles.addDayCta,
                  { backgroundColor: selectedIsToday ? colors.accent : canvas },
                ]}
              >
                <Text
                  style={[
                    styles.addDayText,
                    { color: selectedIsToday ? colors.onAccent : colors.text },
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  + 이날 도장 기록
                </Text>
              </ScalePressable>
            </View>
          )}
        </View>

        {/* 3. 이번 달 배운 기술 */}
        {topTechniques.length > 0 && (
          <View style={styles.summary}>
            <View style={styles.summaryHeader}>
              <Text
                style={[styles.summaryTitle, { color: colors.text }]}
                accessibilityRole="header"
                maxFontSizeMultiplier={1.25}
              >
                {summaryTitle}
              </Text>
              {topTechniques.length >= 2 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${view.month}월 배운 기술로 연결 세트 만들기`}
                  hitSlop={10}
                  onPress={makeSet}
                >
                  <Text style={[styles.summaryAction, { color: colors.accent }]}>세트로 묶기 ›</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.pillWrap}>
              {topTechniques.map(({ technique, count }) => (
                <ScalePressable
                  key={technique.id}
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityLabel={`${technique.ko}, ${count}회`}
                  onPress={() => openTechnique(technique.id)}
                  contentStyle={[styles.pill, { backgroundColor: colors.surfaceSecondary }]}
                >
                  <Dot color={techniqueDot(colors, technique)} />
                  <Text
                    style={[styles.pillText, { color: colors.text }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {technique.ko}
                  </Text>
                  <Text style={[styles.pillCount, { color: colors.textTertiary }]}>{count}</Text>
                </ScalePressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACE.sm,
    gap: SPACE.md,
  },
  screenTitle: {
    flexShrink: 1,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  todayCta: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCtaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  calendar: {
    gap: SPACE.sm,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthArrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  todayPill: {
    minHeight: 26,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    minHeight: 46,
    alignItems: 'center',
    paddingTop: 2,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  dotRow: {
    height: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  dayCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  dayCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  dayHeading: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  editText: {
    fontSize: 15,
    fontWeight: '600',
  },
  tagList: {
    gap: 6,
  },
  tagRow: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tagName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  tagMeta: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  quietBlock: {
    gap: SPACE.md,
  },
  quietText: {
    fontSize: 15,
    lineHeight: 21,
  },
  addTagLink: {
    fontSize: 15,
    fontWeight: '600',
  },
  addDayCta: {
    minHeight: 44,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.lg,
  },
  addDayText: {
    fontSize: 15,
    fontWeight: '700',
  },
  summary: {
    gap: SPACE.md,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  summaryTitle: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  summaryAction: {
    fontSize: 15,
    fontWeight: '600',
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  pillCount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
