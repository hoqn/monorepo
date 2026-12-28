import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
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
import { CONFUSABLES } from '@/data/confusables';
import { TERMS } from '@/data/terms';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { usePreferences } from '@/context/PreferencesContext';
import { APP_NAME } from '@/lib/app-name';
import { useScrollToTopOnReselect, useTabContentBottomPadding } from '@/lib/tab-bar';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueRow } from '@/components/TechniqueRow';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import type { ComboPlaylist } from '@/lib/storage';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { Technique, TechniqueCategory } from '@/types';

type PrimaryScope = 'all' | 'core' | 'throw' | 'grapple' | 'saved';

const THROW_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
const GRAPPLE_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '굳히기');

const PRIMARY_SCOPES: readonly { value: PrimaryScope; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'core', label: '입문' },
  { value: 'throw', label: '메치기' },
  { value: 'grapple', label: '굳히기' },
  { value: 'saved', label: '저장' },
];

const ENTRY_TILES: readonly {
  key: string;
  title: string;
  sub: string;
  a11y: string;
  href: '/basics' | '/confusables' | '/glossary';
}[] = [
  { key: 'basics', title: '기초', sub: '낙법 · 예법', a11y: '기초, 낙법과 예법 보기', href: '/basics' },
  {
    key: 'confusables',
    title: '비교',
    sub: `헷갈리는 ${CONFUSABLES.length}`,
    a11y: `헷갈리는 기술 ${CONFUSABLES.length}묶음 비교하기`,
    href: '/confusables',
  },
  {
    key: 'glossary',
    title: '용어',
    sub: `${TERMS.length}개 사전`,
    a11y: `용어 사전 ${TERMS.length}개 보기`,
    href: '/glossary',
  },
];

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
                style={StyleSheet.flatten([styles.recentThumb, { backgroundColor: tint.bg }])}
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

const PLAYLIST_CARD_W = 172;

function PlaylistCard({ playlist }: { playlist: ComboPlaylist }) {
  const colors = useThemeColors();
  const techniques = useMemo(
    () =>
      playlist.techniqueIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined),
    [playlist.techniqueIds],
  );
  const flow = techniques
    .slice(0, 3)
    .map((t) => t.ko)
    .join(' → ');

  return (
    <ScalePressable
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${playlist.name} 연결 세트, ${techniques.length}개 기술${flow ? `, ${flow}` : ''}`}
      onPress={() => router.push(`/playlist/${playlist.id}`)}
      style={{ width: PLAYLIST_CARD_W }}
      contentStyle={[styles.playlistCard, { backgroundColor: colors.surfaceSecondary }]}
    >
      <View style={styles.playlistTop}>
        <View style={styles.playlistThumbs}>
          {techniques.slice(0, 3).map((t) => (
            <TechniqueThumb key={t.id} technique={t} width={36} height={24} radius={5} />
          ))}
          {techniques.length === 0 && (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Ionicons name="albums-outline" size={20} color={colors.textTertiary} />
            </View>
          )}
        </View>
        <Text style={[styles.playlistCount, { color: colors.textTertiary }]}>
          {techniques.length}기술
        </Text>
      </View>
      <Text
        style={[styles.playlistName, { color: colors.text }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
      >
        {playlist.name}
      </Text>
      <Text
        style={[styles.playlistFlow, { color: colors.textSecondary }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {flow || '아직 담긴 기술이 없어요'}
      </Text>
    </ScalePressable>
  );
}

export default function HomeScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { recentIds, bookmarkIds, clearRecent, playlists } = usePreferences();
  // 하단 탭 막대(와 미니 플레이어) 위로 마지막 항목이 올라오도록
  const bottomPadding = useTabContentBottomPadding();
  const listRef = useRef<FlatList<Technique>>(null);
  const scrollToTop = useScrollToTopOnReselect('index', listRef);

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

  const savedTechniques = useMemo(
    () =>
      bookmarkIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined),
    [bookmarkIds],
  );

  const filteredTechniques = useMemo(() => {
    if (scope === 'saved') return savedTechniques;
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
  }, [scope, subCategory, savedTechniques]);

  const subCategories = useMemo(() => {
    if (scope === 'throw') return THROW_CATEGORIES;
    if (scope === 'grapple') return GRAPPLE_CATEGORIES;
    return [];
  }, [scope]);

  const sectionTitle = useMemo(() => {
    if (scope === 'saved') return '저장한 기술';
    if (subCategory) return CATEGORY_LABEL[subCategory];
    if (scope === 'core') return '입문 핵심';
    if (scope === 'throw') return '메치기';
    if (scope === 'grapple') return '굳히기';
    return '전체 기술';
  }, [scope, subCategory]);

  const recentTileW = Math.max(140, Math.floor((width - SPACE.lg * 2 - RECENT_GRID_GAP) / 2));

  const handleSelectScope = useCallback((next: PrimaryScope) => {
    void Haptics.selectionAsync();
    setScope(next);
    setSubCategory(null);
  }, []);

  const handleToggleSubCategory = useCallback((slug: TechniqueCategory) => {
    void Haptics.selectionAsync();
    setSubCategory((prev) => (prev === slug ? null : slug));
  }, []);

  const openCreatePlaylist = useCallback(() => {
    router.push({ pathname: '/add-to-playlist', params: { mode: 'create' } });
  }, []);

  const handleClearRecent = useCallback(() => {
    void Haptics.selectionAsync();
    clearRecent();
    setDisplayedRecentIds([]);
  }, [clearRecent]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => (
      <TechniqueRow
        technique={item}
        href={`/technique/${item.id}`}
        useAppleZoom
        hideSummary
        showDivider={false}
      />
    ),
    [],
  );

  const renderEmpty = useCallback(() => {
    if (scope !== 'saved') return null;
    return (
      <View style={styles.emptySaved}>
        <Text
          style={[styles.emptySavedText, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          아직 저장한 기술이 없어요. 기술 상세에서 북마크를 눌러 모아 보세요.
        </Text>
      </View>
    );
  }, [scope, colors.textSecondary]);

  const keyExtractor = useCallback((item: Technique) => item.id, []);

  const listHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        {/* 0. 큰 제목 + 설정 */}
        <View style={styles.titleRow}>
          <Text
            style={[styles.screenTitle, { color: colors.text }]}
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {APP_NAME}
          </Text>
          <ScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="설정"
            hitSlop={10}
            onPress={() => router.push('/settings')}
            contentStyle={styles.settingsBtn}
          >
            <Ionicons
              name="settings-outline"
              size={22}
              color={colors.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </ScalePressable>
        </View>

        {/* 1. 보더리스 플랫 필터 필 5개 (한 줄, 375pt 안에 들어감) */}
        <View style={styles.filterSection}>
          <View style={styles.scopeRow}>
            {PRIMARY_SCOPES.map((item) => {
              const active = item.value === scope;
              return (
                <ScalePressable
                  key={item.value}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={
                    item.value === 'saved' && bookmarkIds.length > 0
                      ? `저장, ${bookmarkIds.length}개`
                      : item.label
                  }
                  hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
                  onPress={() => handleSelectScope(item.value)}
                  contentStyle={[
                    styles.scopePill,
                    { backgroundColor: active ? colors.accent : colors.surfaceSecondary },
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
                </ScalePressable>
              );
            })}
          </View>

          {subCategories.length > 0 && (
            <View style={styles.subRow}>
              {subCategories.map((cat) => {
                const active = subCategory === cat.slug;
                return (
                  <ScalePressable
                    key={cat.slug}
                    scaleTo={0.95}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={cat.label}
                    hitSlop={{ top: 7, bottom: 7, left: 3, right: 3 }}
                    onPress={() => handleToggleSubCategory(cat.slug)}
                    contentStyle={[
                      styles.subPill,
                      { backgroundColor: active ? colors.accent : colors.surfaceSecondary },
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
                  </ScalePressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. 2×2 최근 본 퀵 그리드 (전체 보기 + 이력 있을 때 최대 4개) */}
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

        {/* 3. 보조 진입 3개 (기초 · 비교 · 용어), 같은 높이 한 줄 */}
        {scope === 'all' && (
          <View style={styles.entryRow}>
            {ENTRY_TILES.map((tile) => (
              <ScalePressable
                key={tile.key}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel={tile.a11y}
                onPress={() => router.push(tile.href)}
                style={styles.entryCol}
                contentStyle={[styles.entryTile, { backgroundColor: colors.surfaceSecondary }]}
              >
                <Text
                  style={[styles.entryTitle, { color: colors.text }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                >
                  {tile.title}
                </Text>
                <Text
                  style={[styles.entrySub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {tile.sub}
                </Text>
              </ScalePressable>
            ))}
          </View>
        )}

        {/* 4. 내 연결 세트 (가로 카드, 없으면 한 줄 초대) */}
        {scope === 'all' && (
          <View style={styles.playlistSection}>
            <View style={[styles.recentHeader, styles.playlistHeader]}>
              <Text style={[styles.quietLabel, { color: colors.textSecondary }]}>
                내 연결 세트
              </Text>
              {playlists.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="새 연결 세트 만들기"
                  onPress={openCreatePlaylist}
                  hitSlop={12}
                  style={styles.clearActionBtn}
                >
                  <Text style={[styles.clearAction, { color: colors.accent }]}>+ 새 세트</Text>
                </Pressable>
              )}
            </View>
            {playlists.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.playlistScroll}
                style={styles.playlistScrollView}
              >
                {playlists.map((p) => (
                  <PlaylistCard key={p.id} playlist={p} />
                ))}
              </ScrollView>
            ) : (
              <ScalePressable
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel="내 주특기 연결기 묶어두기, 새 연결 세트 만들기"
                onPress={openCreatePlaylist}
                style={styles.playlistPromptWrap}
                contentStyle={[styles.playlistPrompt, { backgroundColor: colors.surfaceSecondary }]}
              >
                <Text
                  style={[styles.playlistPromptText, { color: colors.text }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                >
                  내 주특기 연결기 묶어두기
                </Text>
                <Text style={[styles.playlistPromptAction, { color: colors.accent }]}>
                  + 새 세트
                </Text>
              </ScalePressable>
            )}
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
      playlists,
      openCreatePlaylist,
    ],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: canvas }} edges={['top']}>
      <FlatList
        ref={listRef}
        {...scrollToTop}
        style={{ flex: 1, backgroundColor: canvas }}
        data={filteredTechniques}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingTop: SPACE.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  screenTitle: {
    flexShrink: 1,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  settingsBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerStack: {
    gap: SPACE.lg,
    paddingBottom: SPACE.xs,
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
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeText: {
    fontSize: 14,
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
  entryRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: SPACE.lg,
    gap: 8,
  },
  entryCol: {
    flex: 1,
  },
  entryTile: {
    flex: 1,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 3,
  },
  entryTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  entrySub: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  playlistSection: {
    gap: SPACE.sm,
  },
  playlistHeader: {
    paddingHorizontal: SPACE.lg,
    minHeight: 32,
    alignItems: 'center',
  },
  playlistScrollView: {
    flexGrow: 0,
  },
  playlistScroll: {
    paddingHorizontal: SPACE.lg,
    gap: 8,
  },
  playlistCard: {
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: SPACE.md,
    gap: 6,
  },
  playlistTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    minHeight: 24,
  },
  playlistThumbs: {
    flexDirection: 'row',
    gap: 3,
  },
  playlistCount: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  playlistName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  playlistFlow: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  playlistPromptWrap: {
    marginHorizontal: SPACE.lg,
  },
  playlistPrompt: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  playlistPromptText: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  playlistPromptAction: {
    fontSize: 14,
    fontWeight: '700',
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
  emptySaved: {
    paddingHorizontal: SPACE.xl,
    paddingTop: 40,
    alignItems: 'center',
  },
  emptySavedText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
});
