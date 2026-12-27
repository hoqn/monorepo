import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from 'react-native';
import { Link, router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, CORE_TECHNIQUES, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES } from '@/data/categories';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { GOKYO_GROUPS } from '@/data/tracks';
import { flowHubs } from '@/lib/flow-graph';
import type { PracticeStatus } from '@/lib/storage';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { Technique, TechniqueCategory } from '@/types';

type PrimaryScope = 'all' | 'core' | 'throw' | 'grapple' | 'mine';

const THROW_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
const GRAPPLE_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '굳히기');
const GOKYO_TOTAL = GOKYO_GROUPS.reduce((sum, g) => sum + g.techniqueIds.length, 0);
const FLOW_HUB_COUNT = flowHubs().length;

const PRIMARY_SCOPES: readonly { value: PrimaryScope; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'core', label: '입문' },
  { value: 'throw', label: '메치기' },
  { value: 'grapple', label: '굳히기' },
  { value: 'mine', label: '내 유도' },
];

const STATUS_LABEL: Record<PracticeStatus, string> = {
  studying: '보는 중',
  practicing: '연습 중',
  ready: '실전 가능',
};

const STATUS_RANK: Record<PracticeStatus, number> = {
  practicing: 0,
  ready: 1,
  studying: 2,
};

const RECENT_TILE_H = 54;
const RECENT_GRID_GAP = 8;

function RecentQuickTile({ technique, width }: { technique: Technique; width: number }) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [technique.videoId]);

  return (
    <Link href={`/technique/${technique.id}?from=recent`} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`최근 본 기술, ${technique.ko}`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        style={{ width }}
      >
        {({ pressed }) => (
          <View
            style={StyleSheet.flatten([
              styles.recentTile,
              {
                width,
                backgroundColor: colors.surfaceSecondary,
                opacity: pressed ? 0.76 : 1,
              },
            ])}
          >
            <Link.AppleZoom>
              <View
                collapsable={false}
                style={StyleSheet.flatten([
                  styles.recentThumb,
                  { backgroundColor: tint.bg },
                ])}
              >
                {technique.videoId && !imgErr ? (
                  <Image
                    source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
                    style={[StyleSheet.absoluteFill, styles.recentThumbCrop]}
                    resizeMode="cover"
                    onError={() => setImgErr(true)}
                  />
                ) : (
                  <Text style={[styles.recentKanji, { color: tint.fg }]}>{technique.kanji}</Text>
                )}
                <View
                  pointerEvents="none"
                  style={[styles.recentThumbBorder, { borderColor: colors.border }]}
                />
              </View>
            </Link.AppleZoom>

            <Text
              style={[styles.recentTitle, { color: colors.text }]}
              numberOfLines={2}
              lineBreakStrategyIOS="hangul-word"
            >
              {technique.ko}
            </Text>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

export default function TechniquesHomeScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { recentIds, bookmarkIds, personal, clearRecent } = usePreferences();

  const [scope, setScope] = useState<PrimaryScope>('all');
  const [subCategory, setSubCategory] = useState<TechniqueCategory | null>(null);

  // 화면이 포커스를 잃은 동안에는 최근 본 목록을 동결해 AppleZoom 진입·복귀 시
  // 타일 위치 점프나 레이아웃 시프트가 발생하지 않도록 보호한다.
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
    () =>
      displayedRecentIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined)
        .slice(0, 4),
    [displayedRecentIds],
  );

  const bookmarkSet = useMemo(() => new Set(bookmarkIds), [bookmarkIds]);

  const myTechniques = useMemo(() => {
    const picked = TECHNIQUES.filter(
      (t) => Boolean(personal[t.id]) || bookmarkSet.has(t.id),
    );
    return picked.sort((a, b) => {
      const pa = personal[a.id];
      const pb = personal[b.id];
      const rankA = pa?.status ? STATUS_RANK[pa.status] : pa ? 3 : 4;
      const rankB = pb?.status ? STATUS_RANK[pb.status] : pb ? 3 : 4;
      if (rankA !== rankB) return rankA - rankB;
      const timeDiff = (pb?.updatedAt ?? 0) - (pa?.updatedAt ?? 0);
      if (timeDiff !== 0) return timeDiff;
      return bookmarkIds.indexOf(a.id) - bookmarkIds.indexOf(b.id);
    });
  }, [personal, bookmarkSet, bookmarkIds]);

  const filteredTechniques = useMemo(() => {
    if (scope === 'mine') return myTechniques;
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
  }, [scope, subCategory, myTechniques]);

  const subCategories = useMemo(() => {
    if (scope === 'throw') return THROW_CATEGORIES;
    if (scope === 'grapple') return GRAPPLE_CATEGORIES;
    return [];
  }, [scope]);

  const sectionTitle = useMemo(() => {
    if (scope === 'mine') return '내 유도';
    if (subCategory) return CATEGORY_LABEL[subCategory];
    if (scope === 'core') return '입문 핵심';
    if (scope === 'throw') return '메치기';
    if (scope === 'grapple') return '굳히기';
    return '전체 기술';
  }, [scope, subCategory]);

  const recentTileW = Math.max(140, Math.floor((width - SPACE.lg * 2 - RECENT_GRID_GAP) / 2));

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

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => {
      if (scope === 'mine') {
        const p = personal[item.id];
        const clipCount = p?.clips?.length ?? 0;
        const parts = [
          p?.status ? STATUS_LABEL[p.status] : null,
          clipCount > 0 ? `영상 ${clipCount}` : null,
          !p && bookmarkSet.has(item.id) ? '즐겨찾기' : null,
        ].filter(Boolean);
        return (
          <TechniqueRow
            technique={item}
            href={`/technique/${item.id}`}
            useAppleZoom
            hideSummary
            showDivider={false}
            extraMeta={parts.length > 0 ? parts.join(' · ') : undefined}
            noteLine={p?.note}
          />
        );
      }
      return (
        <TechniqueRow
          technique={item}
          href={`/technique/${item.id}`}
          useAppleZoom
          hideSummary
          showDivider={false}
        />
      );
    },
    [scope, personal, bookmarkSet],
  );

  const renderEmpty = useCallback(() => {
    if (scope !== 'mine') return null;
    return (
      <View style={styles.emptyMine}>
        <Text style={[styles.emptyMineTitle, { color: colors.text }]}>
          아직 기록한 내 유도가 없어요
        </Text>
        <Text
          style={[styles.emptyMineSub, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          기술 상세에서 연습 상태, 한 줄 포인트 메모, 경기 YouTube 영상을 저장해 나만의 기술 노트를 만들어 보세요.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="입문 핵심부터 보기"
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => handleSelectScope('core')}
          style={({ pressed }) => [
            styles.emptyMineCta,
            { backgroundColor: colors.accent, opacity: pressed ? 0.78 : 1 },
          ]}
        >
          <Text
            style={[styles.emptyMineCtaText, { color: colors.onAccent }]}
            maxFontSizeMultiplier={1.2}
          >
            입문 핵심부터 보기
          </Text>
        </Pressable>
      </View>
    );
  }, [scope, colors, handleSelectScope]);

  const keyExtractor = useCallback((item: Technique) => item.id, []);

  const listHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        {/* 1. 간결한 볼드 헤더 */}
        <View style={styles.topHeader}>
          <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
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

        {/* 2. 보더리스 플랫 필터 필 (Spotify / Toss 톤) */}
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
                      backgroundColor: active ? colors.accent : colors.surfaceSecondary,
                      opacity: pressed ? 0.76 : 1,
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
                    {item.label}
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
                        opacity: pressed ? 0.74 : 1,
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
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 3. Spotify 스타일 2×2 최근 본 퀵 그리드 (전체 보기 + 이력 있을 때 최대 4개) */}
        {scope === 'all' && displayedRecentTechniques.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={[styles.quietLabel, { color: colors.textSecondary }]}>최근 본</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="최근 본 기술 지우기"
                onPress={handleClearRecent}
                hitSlop={12}
                style={styles.clearActionBtn}
              >
                <Text style={[styles.clearAction, { color: colors.textTertiary }]}>지우기</Text>
              </Pressable>
            </View>
            <View style={styles.recentGrid}>
              {displayedRecentTechniques.map((t) => (
                <RecentQuickTile key={t.id} technique={t} width={recentTileW} />
              ))}
            </View>
          </View>
        )}

        {/* 4. Toss / NTC 플랫 2열 탐색 타일 (전체 보기 전용) */}
        {scope === 'all' && (
          <View style={styles.exploreRow}>
            <ScalePressable
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={`고쿄노와자, 메치기 5교 ${GOKYO_TOTAL}개 보기`}
              onPress={() => router.push('/tracks/gokyo')}
              style={styles.exploreCol}
              contentStyle={[
                styles.exploreTile,
                { backgroundColor: colors.surfaceSecondary },
              ]}
            >
              <View style={styles.exploreTop}>
                <Text style={[styles.exploreTitle, { color: colors.text }]} numberOfLines={1}>
                  고쿄노와자
                </Text>
                <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
              </View>
              <Text
                style={[styles.exploreSub, { color: colors.textSecondary }]}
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
              style={styles.exploreCol}
              contentStyle={[
                styles.exploreTile,
                { backgroundColor: colors.surfaceSecondary },
              ]}
            >
              <View style={styles.exploreTop}>
                <Text style={[styles.exploreTitle, { color: colors.text }]} numberOfLines={1}>
                  연결 · 되치기
                </Text>
                <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
              </View>
              <Text
                style={[styles.exploreSub, { color: colors.textSecondary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                흐름 지도 · {FLOW_HUB_COUNT}
              </Text>
            </ScalePressable>
          </View>
        )}

        {/* 5. 섹션 타이틀 + 기술 수 */}
        <View style={styles.listHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{sectionTitle}</Text>
          <Text style={[styles.sectionCount, { color: colors.textTertiary }]}>
            {filteredTechniques.length}
          </Text>
        </View>
      </View>
    ),
    [
      colors,
      bookmarkIds.length,
      scope,
      subCategories,
      subCategory,
      displayedRecentTechniques,
      recentTileW,
      sectionTitle,
      filteredTechniques.length,
      handleSelectScope,
      handleToggleSubCategory,
      handleClearRecent,
    ],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: canvas }]} edges={['top']}>
      <FlatList
        data={filteredTechniques}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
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
    paddingBottom: SPACE.xs,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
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
  filterSection: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  scopeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  scopePill: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  subRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  subPill: {
    minHeight: 30,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subText: {
    fontSize: 13,
    fontWeight: '600',
  },
  recentSection: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  quietLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  clearAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  clearActionBtn: {
    minHeight: 32,
    justifyContent: 'center',
  },
  recentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: RECENT_GRID_GAP,
  },
  recentTile: {
    height: RECENT_TILE_H,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  recentThumb: {
    width: RECENT_TILE_H,
    height: RECENT_TILE_H,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentThumbCrop: {
    transform: [{ scale: 1.45 }],
  },
  recentThumbBorder: {
    ...StyleSheet.absoluteFill,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  recentKanji: {
    fontSize: 13,
    fontWeight: '700',
  },
  recentTitle: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    paddingHorizontal: 10,
  },
  exploreRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: SPACE.lg,
    gap: 10,
  },
  exploreCol: {
    flex: 1,
  },
  exploreTile: {
    flex: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: 16,
    gap: 4,
  },
  exploreTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  exploreTitle: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '700',
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  exploreSub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xs,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  sectionCount: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emptyMine: {
    paddingHorizontal: SPACE.xl,
    paddingTop: 48,
    alignItems: 'center',
    gap: SPACE.sm,
  },
  emptyMineTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  emptyMineSub: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  emptyMineCta: {
    marginTop: SPACE.md,
    minHeight: 42,
    paddingHorizontal: SPACE.xl,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMineCtaText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
