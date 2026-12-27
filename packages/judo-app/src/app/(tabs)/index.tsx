import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CORE_TECHNIQUES, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES } from '@/data/categories';
import { GOKYO_GROUPS } from '@/data/tracks';
import { flowHubs } from '@/lib/flow-graph';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import {
  RADIUS,
  SERIF_FONT,
  SPACE,
  cardElevation,
  useThemeColors,
} from '@/theme/colors';
import type { Technique, TechniqueCategory } from '@/types';

type PrimaryScope = 'all' | 'core' | 'throw' | 'grapple';

const THROW_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
const GRAPPLE_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '굳히기');
const GOKYO_TOTAL = GOKYO_GROUPS.reduce((sum, g) => sum + g.techniqueIds.length, 0);
const FLOW_HUB_COUNT = flowHubs().length;

const PRIMARY_SCOPES: readonly { value: PrimaryScope; label: string; count: number }[] = [
  { value: 'all', label: '전체', count: TECHNIQUES.length },
  { value: 'core', label: '입문', count: CORE_TECHNIQUES.length },
  { value: 'throw', label: '메치기', count: THROW_TECHNIQUES.length },
  { value: 'grapple', label: '굳히기', count: GRAPPLE_TECHNIQUES.length },
];

export default function TechniquesHomeScreen() {
  const colors = useThemeColors();
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();

  const [scope, setScope] = useState<PrimaryScope>('all');
  const [subCategory, setSubCategory] = useState<TechniqueCategory | null>(null);

  // 화면이 포커스를 잃은 동안에는 최근 본 목록을 동결해 AppleZoom 진입·복귀 시
  // 카드 위치 점프나 레이아웃 시프트가 발생하지 않도록 보호한다.
  const [displayedRecentIds, setDisplayedRecentIds] = useState<string[]>(recentIds);
  const wasFocusedRef = useRef(isFocused);

  useEffect(() => {
    if (!isFocused) {
      wasFocusedRef.current = false;
      return;
    }
    const returningFromBlur = !wasFocusedRef.current;
    wasFocusedRef.current = true;
    if (!returningFromBlur) {
      setDisplayedRecentIds(recentIds);
      return;
    }
    const timer = setTimeout(() => {
      setDisplayedRecentIds(recentIds);
    }, 320);
    return () => clearTimeout(timer);
  }, [isFocused, recentIds]);

  const displayedRecentTechniques = useMemo(
    () => displayedRecentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [displayedRecentIds],
  );

  const gridTechniques = useMemo(() => {
    if (scope === 'core') return CORE_TECHNIQUES;
    if (scope === 'throw') {
      return subCategory
        ? THROW_TECHNIQUES.filter((t) => t.category === subCategory)
        : THROW_TECHNIQUES;
    }
    if (scope === 'grapple') {
      return subCategory
        ? GRAPPLE_TECHNIQUES.filter((t) => t.category === subCategory)
        : GRAPPLE_TECHNIQUES;
    }
    return TECHNIQUES;
  }, [scope, subCategory]);

  const subCategories = useMemo(() => {
    if (scope === 'throw') return THROW_CATEGORIES;
    if (scope === 'grapple') return GRAPPLE_CATEGORIES;
    return [];
  }, [scope]);

  const cardW = Math.max(140, Math.floor((width - SPACE.lg * 2 - SPACE.md) / 2));

  const handleSelectScope = useCallback((next: PrimaryScope) => {
    void Haptics.selectionAsync();
    setScope((prev) => {
      if (prev === next) {
        setSubCategory(null);
        return prev;
      }
      setSubCategory(null);
      return next;
    });
  }, []);

  const handleToggleSubCategory = useCallback((slug: TechniqueCategory) => {
    void Haptics.selectionAsync();
    setSubCategory((prev) => (prev === slug ? null : slug));
  }, []);

  const handleClearRecent = useCallback(() => {
    void Haptics.selectionAsync();
    clearRecent();
    setDisplayedRecentIds([]);
  }, [clearRecent]);

  const renderCard = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => (
      <TechniqueThumbCard technique={item} width={cardW} />
    ),
    [cardW],
  );

  const keyExtractor = useCallback((item: Technique) => item.id, []);

  const listHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        {/* 1. 시그니처 에디토리얼 헤더 (SF Pro 타이틀 + 세리프 柔道 마크) */}
        <View style={styles.topHeader}>
          <View style={styles.titleLockup}>
            <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
            <Text
              style={[styles.kanjiMark, { color: colors.textTertiary }]}
              maxFontSizeMultiplier={1.15}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              柔道
            </Text>
          </View>
          <View style={styles.headerActions}>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel={
                bookmarkIds.length > 0 ? `즐겨찾기 ${bookmarkIds.length}개` : '즐겨찾기'
              }
              hitSlop={10}
              onPress={() => router.push('/category/bookmarks')}
              contentStyle={styles.headerIconBtn}
            >
              <Ionicons
                name={bookmarkIds.length > 0 ? 'bookmark' : 'bookmark-outline'}
                size={21}
                color={bookmarkIds.length > 0 ? colors.amber : colors.textSecondary}
              />
              {bookmarkIds.length > 0 && (
                <Text
                  style={[styles.bookmarkCount, { color: colors.textSecondary }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {bookmarkIds.length}
                </Text>
              )}
            </ScalePressable>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="설정"
              hitSlop={10}
              onPress={() => router.push('/settings')}
              contentStyle={styles.headerIconBtn}
            >
              <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
            </ScalePressable>
          </View>
        </View>

        {/* 2. 최근 본 기술 레일 (이력이 있을 때만 노출, AppleZoom 복귀 시 위치 동결) */}
        {displayedRecentTechniques.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={[styles.overline, { color: colors.textSecondary }]}>최근 본</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="최근 본 기술 지우기"
                onPress={handleClearRecent}
                hitSlop={8}
              >
                <Text style={[styles.clearAction, { color: colors.textTertiary }]}>지우기</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hRail}
            >
              {displayedRecentTechniques.map((t) => (
                <TechniqueThumbCard
                  key={t.id}
                  technique={t}
                  width={150}
                  compact
                  href={`/technique/${t.id}?from=recent`}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* 3. 시그니처 2카드 도감 런처 (고쿄노와자 / 연결·되치기 흐름 원탭 진입) */}
        <View style={styles.atlasRow}>
          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`고쿄노와자, 메치기 5교 ${GOKYO_TOTAL}개 보기`}
            onPress={() => router.push('/tracks/gokyo')}
            style={styles.atlasCol}
            contentStyle={[
              styles.atlasCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              cardElevation(colors.isDark),
            ]}
          >
            <View style={styles.atlasTop}>
              <Text
                style={[styles.atlasKanji, { color: colors.throwTint }]}
                maxFontSizeMultiplier={1.15}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                五教
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
            </View>
            <Text style={[styles.atlasTitle, { color: colors.text }]} numberOfLines={1}>
              고쿄노와자
            </Text>
            <Text
              style={[styles.atlasSub, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              메치기 5교 · {GOKYO_TOTAL}
            </Text>
          </ScalePressable>

          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`연결 · 되치기 흐름 지도 ${FLOW_HUB_COUNT}개 보기`}
            onPress={() => router.push('/flow')}
            style={styles.atlasCol}
            contentStyle={[
              styles.atlasCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              cardElevation(colors.isDark),
            ]}
          >
            <View style={styles.atlasTop}>
              <Text
                style={[styles.atlasKanji, { color: colors.amber }]}
                maxFontSizeMultiplier={1.15}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                連絡
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
            </View>
            <Text style={[styles.atlasTitle, { color: colors.text }]} numberOfLines={1}>
              연결 · 되치기
            </Text>
            <Text
              style={[styles.atlasSub, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              흐름 지도 · {FLOW_HUB_COUNT}
            </Text>
          </ScalePressable>
        </View>

        {/* 4. 가로 스크롤 없는 올-비저블 인라인 분류 필터 (중첩 탭 바 제거) */}
        <View style={styles.filterSection}>
          <View style={styles.scopeRow}>
            {PRIMARY_SCOPES.map((item) => {
              const active = item.value === scope;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => handleSelectScope(item.value)}
                  style={({ pressed }) => [
                    styles.scopePill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.scopeText,
                      { color: active ? colors.onAccent : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {item.label} {item.count}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {subCategories.length > 0 && (
            <View style={styles.subRow}>
              {subCategories.map((cat) => {
                const active = subCategory === cat.slug;
                return (
                  <Pressable
                    key={cat.slug}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    hitSlop={{ top: 7, bottom: 7, left: 3, right: 3 }}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => handleToggleSubCategory(cat.slug)}
                    style={({ pressed }) => [
                      styles.subPill,
                      {
                        backgroundColor: active ? colors.accent : colors.surfaceSecondary,
                        opacity: pressed ? 0.72 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subText,
                        { color: active ? colors.onAccent : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {cat.label} {cat.count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>
    ),
    [
      colors,
      bookmarkIds.length,
      displayedRecentTechniques,
      handleClearRecent,
      scope,
      subCategories,
      subCategory,
      handleSelectScope,
      handleToggleSubCategory,
    ],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <FlatList
        data={gridTechniques}
        keyExtractor={keyExtractor}
        renderItem={renderCard}
        numColumns={2}
        ListHeaderComponent={listHeader}
        columnWrapperStyle={styles.gridRow}
        ItemSeparatorComponent={RowSeparator}
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={8}
        windowSize={5}
        maxToRenderPerBatch={8}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function RowSeparator() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  listContent: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
  },
  headerStack: {
    gap: SPACE.lg,
    paddingBottom: SPACE.md,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  titleLockup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACE.sm,
  },
  largeTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  kanjiMark: {
    fontFamily: SERIF_FONT,
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 1.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  headerIconBtn: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bookmarkCount: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  recentSection: {
    gap: SPACE.sm + 2,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  clearAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    paddingVertical: 4,
    gap: SPACE.md,
  },
  atlasRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  atlasCol: {
    flex: 1,
  },
  atlasCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACE.md + 2,
    paddingVertical: SPACE.md + 1,
    gap: 3,
  },
  atlasTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  atlasKanji: {
    fontFamily: SERIF_FONT,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  atlasTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  atlasSub: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  filterSection: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  scopeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.xs + 2,
  },
  scopePill: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  subRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.xs + 2,
  },
  subPill: {
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  gridRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  rowGap: {
    height: SPACE.md,
  },
});
