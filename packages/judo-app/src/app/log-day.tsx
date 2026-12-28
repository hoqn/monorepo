import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { searchAll } from '@/lib/unified-search';
import {
  FUNDAMENTAL_SHORT_LABEL,
  MAX_LOG_TECHNIQUES,
  formatDateHeading,
  isValidDateKey,
  toDateKey,
} from '@/lib/training-logs';
import { RADIUS, SPACE, useThemeColors, type ThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

const QUICK_PICK_MAX = 8;
const QUICK_RECENT_MAX = 6;
const FUNDAMENTAL_ORDER = ['ukemi', 'reiho', 'basic-movements'] as const;

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function techniqueDot(colors: ThemeColors, technique: Technique): string {
  return groupOf(technique.category) === '메치기' ? colors.throwTint : colors.grappleTint;
}

/**
 * 그날 도장 기록 모달 (presentation: 'modal', 네이티브 헤더 `취소` · 날짜 · `저장`).
 * 글자 입력 없이 배운 기술·기초 태그만 누른다. 태그 0개로 저장하면 출석만 남는다.
 */
export default function LogDayScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { loaded, logByDate, saveTrainingLog, deleteTrainingLog, recentIds, playlists } =
    usePreferences();

  const todayKey = toDateKey(new Date());
  const dateKey =
    typeof date === 'string' && isValidDateKey(date) && date <= todayKey ? date : todayKey;
  const existing = logByDate(dateKey);

  const [techIds, setTechIds] = useState<string[]>(() => existing?.techniqueIds ?? []);
  const [fundIds, setFundIds] = useState<string[]>(() => existing?.fundamentalIds ?? []);
  const [query, setQuery] = useState('');
  const touchedRef = useRef(false);

  // 저장소 복원 전에 열렸다면, 복원된 기록을 한 번만 채운다 (사용자가 이미 눌렀으면 건드리지 않음).
  useEffect(() => {
    if (!loaded || touchedRef.current) return;
    const log = logByDate(dateKey);
    setTechIds(log?.techniqueIds ?? []);
    setFundIds(log?.fundamentalIds ?? []);
  }, [loaded, dateKey, logByDate]);

  const quickPicks = useMemo(() => {
    const ids: string[] = [];
    const push = (id: string) => {
      if (ids.length >= QUICK_PICK_MAX || ids.includes(id) || !byId(id)) return;
      ids.push(id);
    };
    for (const id of recentIds.slice(0, QUICK_RECENT_MAX)) push(id);
    for (const p of playlists) for (const id of p.techniqueIds) push(id);
    return ids.map(byId).filter((t): t is Technique => t !== undefined);
  }, [recentIds, playlists]);

  const trimmed = query.trim();
  const listData = useMemo(() => {
    if (!trimmed) return TECHNIQUES;
    const r = searchAll(trimmed);
    return r.techniques.length > 0 ? r.techniques : r.similar;
  }, [trimmed]);

  const toggleTech = useCallback(
    (id: string) => {
      touchedRef.current = true;
      if (techIds.includes(id)) {
        void Haptics.selectionAsync();
        setTechIds((prev) => prev.filter((x) => x !== id));
        return;
      }
      if (techIds.length >= MAX_LOG_TECHNIQUES) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      void Haptics.selectionAsync();
      setTechIds((prev) =>
        prev.includes(id) || prev.length >= MAX_LOG_TECHNIQUES ? prev : [...prev, id],
      );
    },
    [techIds],
  );

  const toggleFund = useCallback((id: string) => {
    touchedRef.current = true;
    void Haptics.selectionAsync();
    setFundIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const close = () => {
    if (router.canGoBack()) router.back();
  };

  const save = () => {
    saveTrainingLog(dateKey, techIds, fundIds);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    close();
  };

  const confirmDelete = () => {
    Alert.alert(`${formatDateHeading(dateKey)} 기록을 지울까요?`, '태그와 출석 표시가 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          deleteTrainingLog(dateKey);
          close();
        },
      },
    ]);
  };

  const selectedTechniques = techIds.map(byId).filter((t): t is Technique => t !== undefined);
  const selectedCount = selectedTechniques.length + fundIds.length;

  // 태그를 새로 고르면 고른 칩 줄 끝으로 따라가, 4번째 이후 칩도 바로 보이게 한다.
  const reducedMotion = useReducedMotion();
  const selectedScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const prevSelectedCountRef = useRef(selectedCount);
  useEffect(() => {
    if (selectedCount > prevSelectedCountRef.current) {
      const frame = requestAnimationFrame(() =>
        selectedScrollRef.current?.scrollToEnd({ animated: !reducedMotion }),
      );
      prevSelectedCountRef.current = selectedCount;
      return () => cancelAnimationFrame(frame);
    }
    prevSelectedCountRef.current = selectedCount;
    return undefined;
  }, [selectedCount, reducedMotion]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => {
      const on = techIds.includes(item.id);
      return (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on }}
          accessibilityLabel={item.ko}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => toggleTech(item.id)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: techniqueDot(colors, item) }]} />
          <Text
            style={[styles.rowName, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {item.ko}
          </Text>
          <Ionicons
            name={on ? 'checkmark-circle' : 'ellipse-outline'}
            size={22}
            color={on ? colors.accent : colors.textTertiary}
            {...HIDDEN_FROM_A11Y}
          />
        </Pressable>
      );
    },
    [techIds, toggleTech, colors, canvas],
  );

  const pill = (key: string, label: string, on: boolean, onPress: () => void, dotColor: string) => (
    <ScalePressable
      key={key}
      scaleTo={0.95}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      onPress={onPress}
      contentStyle={[
        styles.pill,
        { backgroundColor: on ? colors.accent : colors.surfaceSecondary },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: on ? colors.onAccent : dotColor }]} />
      <Text
        style={[styles.pillText, { color: on ? colors.onAccent : colors.text }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </ScalePressable>
  );

  const listHeader = (
    <View style={styles.listHeader}>
      {!trimmed && quickPicks.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>빠른 선택</Text>
          <View style={styles.pillWrap}>
            {quickPicks.map((t) =>
              pill(t.id, t.ko, techIds.includes(t.id), () => toggleTech(t.id), techniqueDot(colors, t)),
            )}
          </View>
        </View>
      )}
      {!trimmed && (
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>기초</Text>
          <View style={styles.pillWrap}>
            {FUNDAMENTAL_ORDER.map((fid) =>
              pill(fid, FUNDAMENTAL_SHORT_LABEL[fid], fundIds.includes(fid), () => toggleFund(fid), colors.accent),
            )}
          </View>
        </View>
      )}
      <Text style={[styles.overline, styles.listTitle, { color: colors.textSecondary }]}>
        {trimmed ? `찾은 기술 ${listData.length}` : '전체 기술'}
      </Text>
    </View>
  );

  const listFooter = (
    <View style={styles.footer}>
      {trimmed && listData.length === 0 && (
        <Text style={[styles.emptyText, { color: colors.textSecondary }]} lineBreakStrategyIOS="hangul-word">
          「{trimmed}」에 맞는 기술이 없어요
        </Text>
      )}
      {existing && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이날 기록 지우기"
          hitSlop={8}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.deleteText, { color: colors.danger }]}>이날 기록 지우기</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: canvas }]}>
      <Stack.Screen
        options={{
          title: formatDateHeading(dateKey),
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="취소"
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={close}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={[styles.headerBtnText, { color: colors.accent }]}>취소</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectedCount === 0 ? '출석으로 저장' : `태그 ${selectedCount}개 저장`}
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={save}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={[styles.headerBtnText, styles.headerSaveText, { color: colors.accent }]}>
                저장
              </Text>
            </Pressable>
          ),
        }}
      />

      {/* 거르기 (선택 사항) */}
      <View style={[styles.searchBox, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="search" size={16} color={colors.textTertiary} {...HIDDEN_FROM_A11Y} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="기술 이름 · 초성으로 찾기"
          placeholderTextColor={colors.textTertiary}
          style={[styles.searchInput, { color: colors.text }]}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          clearButtonMode="never"
          accessibilityLabel="기술 찾기"
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기"
            hitSlop={10}
            onPress={() => setQuery('')}
          >
            <Ionicons name="close-circle" size={17} color={colors.textTertiary} {...HIDDEN_FROM_A11Y} />
          </Pressable>
        )}
      </View>

      {/* 고른 태그: 높이 44 고정 슬롯. 첫 태그를 골라도 아래 칩이 밀리지 않는다. */}
      <View style={styles.selectedBar}>
        {selectedCount === 0 ? (
          <Text
            style={[styles.selectedHint, { color: colors.textTertiary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            출석만 저장하거나 배운 기술을 골라 주세요
          </Text>
        ) : (
          <>
            <ScrollView
              ref={selectedScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.selectedScroll}
              style={styles.selectedScrollView}
              keyboardShouldPersistTaps="handled"
            >
              {selectedTechniques.map((t) => (
                <ScalePressable
                  key={t.id}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.ko} 빼기`}
                  onPress={() => toggleTech(t.id)}
                  contentStyle={[styles.selChip, { backgroundColor: colors.surfaceSecondary }]}
                >
                  <View style={[styles.dot, { backgroundColor: techniqueDot(colors, t) }]} />
                  <Text style={[styles.selChipText, { color: colors.text }]} numberOfLines={1}>
                    {t.ko}
                  </Text>
                  <Ionicons name="close" size={13} color={colors.textTertiary} {...HIDDEN_FROM_A11Y} />
                </ScalePressable>
              ))}
              {fundIds.map((fid) => (
                <ScalePressable
                  key={fid}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityLabel={`${FUNDAMENTAL_SHORT_LABEL[fid] ?? fid} 빼기`}
                  onPress={() => toggleFund(fid)}
                  contentStyle={[styles.selChip, { backgroundColor: colors.surfaceSecondary }]}
                >
                  <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.selChipText, { color: colors.text }]} numberOfLines={1}>
                    {FUNDAMENTAL_SHORT_LABEL[fid] ?? fid}
                  </Text>
                  <Ionicons name="close" size={13} color={colors.textTertiary} {...HIDDEN_FROM_A11Y} />
                </ScalePressable>
              ))}
            </ScrollView>
            <Text
              style={[styles.countText, { color: colors.textTertiary }]}
              accessibilityLabel={`기술 ${techIds.length}개, 최대 ${MAX_LOG_TECHNIQUES}개`}
              maxFontSizeMultiplier={1.2}
            >
              {`${techIds.length}/${MAX_LOG_TECHNIQUES}`}
            </Text>
          </>
        )}
      </View>


      <FlatList
        style={{ flex: 1 }}
        data={listData}
        keyExtractor={(t) => t.id}
        renderItem={renderItem}
        extraData={techIds}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={14}
        windowSize={7}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingTop: SPACE.sm,
  },
  headerBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerSaveText: {
    fontWeight: '700',
  },
  selectedBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: SPACE.lg,
    gap: SPACE.sm,
  },
  selectedHint: {
    flex: 1,
    paddingLeft: SPACE.lg,
    fontSize: 13,
    fontWeight: '500',
  },
  selectedScrollView: {
    flex: 1,
    flexGrow: 1,
  },
  selectedScroll: {
    paddingLeft: SPACE.lg,
    gap: 6,
  },
  selChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selChipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  countText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  searchBox: {
    minHeight: 40,
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.md,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  listHeader: {
    gap: SPACE.lg,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.xs,
  },
  section: {
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  listTitle: {
    paddingHorizontal: SPACE.lg,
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
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  row: {
    minHeight: 48,
    paddingHorizontal: SPACE.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  rowName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: 48,
    gap: SPACE.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
  deleteBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACE.lg,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
