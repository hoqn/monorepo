import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { Link, router, useIsFocused, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, CORE_TECHNIQUES, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { STARTER_COMBO_SETS, type StarterComboSet } from '@/data/starter-sets';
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
import { MAX_PLAYLISTS, type ComboPlaylist } from '@/lib/storage';
import { PAGE_MARGIN, RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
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

const PHOTO_TILE = 132;
const PHOTO_GAP = 12;

/** 최근 본 · 입문 핵심 사진 타일 (정사각 사진 + 이름). 사진이 이 화면의 색을 맡는다 */
function PhotoTile({
  technique,
  href,
  a11yPrefix,
}: {
  technique: Technique;
  href: Href;
  a11yPrefix: string;
}) {
  const colors = useThemeColors();
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [technique.videoId]);

  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${a11yPrefix}, ${technique.ko}`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        style={{ width: PHOTO_TILE }}
      >
        {({ pressed }) => (
          <View style={StyleSheet.flatten([styles.photoTile, { opacity: pressed ? 0.7 : 1 }])}>
            <Link.AppleZoom>
              <View
                collapsable={false}
                style={StyleSheet.flatten([styles.photo, { backgroundColor: colors.fill }])}
              >
                {technique.videoId && !imgErr ? (
                  <Image
                    source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
                    style={[StyleSheet.absoluteFill, styles.photoCrop]}
                    resizeMode="cover"
                    onError={() => setImgErr(true)}
                  />
                ) : (
                  <Text style={[styles.photoKanji, { color: colors.t2 }]}>{technique.kanji}</Text>
                )}
              </View>
            </Link.AppleZoom>
            <Text
              style={[styles.photoName, { color: colors.ink }]}
              numberOfLines={2}
              lineBreakStrategyIOS="hangul-word"
              maxFontSizeMultiplier={1.4}
            >
              {technique.ko}
            </Text>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

/** 구역 이름(작은 회색 글자) + 오른쪽 글자 버튼 (44 누름 영역) */
function SectionLabel({
  label,
  action,
}: {
  label: string;
  action?: { text: string; a11y: string; onPress: () => void; plus?: boolean };
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={[styles.sectionLabel, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.a11y}
          onPress={action.onPress}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          style={({ pressed }) => [styles.textAction, { opacity: pressed ? 0.6 : 1 }]}
        >
          {action.plus && (
            <Ionicons
              name="add"
              size={20}
              color={colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          )}
          <Text
            style={[styles.textActionText, { color: action.plus ? colors.ink : colors.t2 }]}
            maxFontSizeMultiplier={1.4}
          >
            {action.text}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** 연결 세트 한 줄: 이름 + 흐름(또는 설명) + 화살표. 상자 없이 여백으로 나눈다 */
function SetRow({
  title,
  sub,
  a11y,
  onPress,
}: {
  title: string;
  sub: string;
  a11y: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      style={({ pressed }) => [styles.setRow, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.setText}>
        <Text style={[styles.setName, { color: colors.ink }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
          {title}
        </Text>
        <Text style={[styles.setSub, { color: colors.t2 }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
          {sub}
        </Text>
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
}

function playlistFlow(playlist: ComboPlaylist): { flow: string; count: number } {
  const techniques = playlist.techniqueIds
    .map(byId)
    .filter((t): t is NonNullable<typeof t> => t !== undefined);
  return { flow: techniques.map((t) => t.ko).join(' → '), count: techniques.length };
}

const STARTER_CORE = STARTER_COMBO_SETS.find((set) => set.id === 'starter-core-4');
const STARTER_CORE_TECHNIQUES = (STARTER_CORE?.techniqueIds ?? [])
  .map(byId)
  .filter((t): t is Technique => t !== undefined);
/** 첫 화면 추천 세트: 입문 핵심 4기술은 위 사진 줄이 이미 보여 주므로 나머지 둘만 */
const HOME_STARTERS = STARTER_COMBO_SETS.filter((set) => set.basis !== 'core').slice(0, 2);

export default function HomeScreen() {
  const colors = useThemeColors();
  const isFocused = useIsFocused();
  const { recentIds, bookmarkIds, clearRecent, playlists, createPlaylist } = usePreferences();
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
    clearRecent();
    setDisplayedRecentIds([]);
  }, [clearRecent]);

  const startStarterSet = useCallback(
    (set: StarterComboSet) => {
      const created = createPlaylist(set.name, [...set.techniqueIds]);
      if (!created) {
        Alert.alert(
          '세트가 가득 찼어요',
          `연결 세트는 ${MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 시도해 주세요.`,
        );
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push(`/playlist/${created.id}`);
    },
    [createPlaylist],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => (
      <TechniqueRow technique={item} href={`/technique/${item.id}`} useAppleZoom hideSummary />
    ),
    [],
  );

  const renderEmpty = useCallback(() => {
    if (scope !== 'saved') return null;
    return (
      <View style={styles.emptySaved}>
        <Text
          style={[styles.emptySavedText, { color: colors.t2 }]}
          lineBreakStrategyIOS="hangul-word"
        >
          아직 저장한 기술이 없어요. 기술 상세에서 북마크를 눌러 모아 보세요.
        </Text>
      </View>
    );
  }, [scope, colors.t2]);

  const keyExtractor = useCallback((item: Technique) => item.id, []);

  const showRecent = scope === 'all' && displayedRecentTechniques.length > 0;
  const showStarterPhotos = scope === 'all' && !showRecent && STARTER_CORE_TECHNIQUES.length > 0;

  const listHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        {/* 0. JudoKit + 설정 */}
        <View style={styles.titleRow}>
          <Text
            style={[styles.wordmark, { color: colors.ink }]}
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            {APP_NAME}
          </Text>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="설정"
            onPress={() => router.push('/settings')}
            contentStyle={styles.settingsBtn}
          >
            <Ionicons
              name="settings-outline"
              size={24}
              color={colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </ScalePressable>
        </View>

        {/* 1. 낱말 필터 (고른 낱말은 먹색 700) */}
        <View style={styles.filterSection}>
          <View style={styles.wordRow}>
            {PRIMARY_SCOPES.map((item) => {
              const active = item.value === scope;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={
                    item.value === 'saved' && bookmarkIds.length > 0
                      ? `저장, ${bookmarkIds.length}개`
                      : item.label
                  }
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => handleSelectScope(item.value)}
                  style={({ pressed }) => [styles.word, { opacity: pressed && !active ? 0.6 : 1 }]}
                >
                  <Text
                    style={[
                      styles.wordText,
                      { color: active ? colors.ink : colors.t2, fontWeight: active ? '700' : '500' },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.4}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {subCategories.length > 0 && (
            <View style={[styles.wordRow, styles.subWordRow]}>
              {subCategories.map((cat) => {
                const active = subCategory === cat.slug;
                return (
                  <Pressable
                    key={cat.slug}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={cat.label}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => handleToggleSubCategory(cat.slug)}
                    style={({ pressed }) => [styles.word, { opacity: pressed && !active ? 0.6 : 1 }]}
                  >
                    <Text
                      style={[
                        styles.subWordText,
                        { color: active ? colors.ink : colors.t2, fontWeight: active ? '700' : '400' },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.4}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. 최근 본 (사진 줄) · 처음이면 입문 핵심 4기술 */}
        {showRecent && (
          <View style={styles.section}>
            <View style={styles.pad}>
              <SectionLabel
                label="최근 본"
                action={{ text: '지우기', a11y: '최근 본 기술 지우기', onPress: handleClearRecent }}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              {displayedRecentTechniques.map((t) => (
                <PhotoTile
                  key={t.id}
                  technique={t}
                  href={`/technique/${t.id}?from=recent`}
                  a11yPrefix="최근 본 기술"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {showStarterPhotos && STARTER_CORE && (
          <View style={styles.section}>
            <View style={[styles.pad, styles.starterHead]}>
              <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
                {STARTER_CORE.name}
              </Text>
              <Text style={[styles.smallText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                {STARTER_CORE.subtitle}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              {STARTER_CORE_TECHNIQUES.map((t) => (
                <PhotoTile
                  key={t.id}
                  technique={t}
                  href={`/technique/${t.id}`}
                  a11yPrefix="입문 핵심 기술"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* 3. 보조 진입 셋 (기초 · 비교 · 용어), 상자 없이 낱말 둘 */}
        {scope === 'all' && (
          <View style={[styles.entryRow, { borderColor: colors.line }]}>
            {ENTRY_TILES.map((tile) => (
              <Pressable
                key={tile.key}
                accessibilityRole="button"
                accessibilityLabel={tile.a11y}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => router.push(tile.href)}
                style={({ pressed }) => [styles.entryCol, { opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={styles.entryTitleRow}>
                  <Text
                    style={[styles.entryTitle, { color: colors.ink }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.4}
                  >
                    {tile.title}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.t2}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                </View>
                <Text style={[styles.smallText, { color: colors.t2 }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
                  {tile.sub}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* 4. 내 연결 세트 · 없으면 추천 세트로 바로 시작 */}
        {scope === 'all' && (
          <View style={[styles.section, styles.pad]}>
            <SectionLabel
              label={playlists.length > 0 ? '내 연결 세트' : '추천 세트로 바로 시작'}
              action={{ text: '새 세트', a11y: '새 연결 세트 만들기', onPress: openCreatePlaylist, plus: true }}
            />
            <View>
              {playlists.length > 0
                ? playlists.map((p) => {
                    const { flow, count } = playlistFlow(p);
                    return (
                      <SetRow
                        key={p.id}
                        title={p.name}
                        sub={flow || '아직 담긴 기술이 없어요'}
                        a11y={`${p.name} 연결 세트, ${count}개 기술${flow ? `, ${flow}` : ''}`}
                        onPress={() => router.push(`/playlist/${p.id}`)}
                      />
                    );
                  })
                : HOME_STARTERS.map((set) => (
                    <SetRow
                      key={set.id}
                      title={set.name}
                      sub={set.subtitle}
                      a11y={`추천 세트 ${set.name}, ${set.subtitle}. 내 세트로 만들기`}
                      onPress={() => startStarterSet(set)}
                    />
                  ))}
            </View>
          </View>
        )}

        {/* 5. 구역 제목 + 기술 수 */}
        <View style={[styles.listHeaderRow, styles.pad]}>
          <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
            {sectionTitle}
          </Text>
          <Text style={[styles.smallText, styles.count, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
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
      showRecent,
      showStarterPhotos,
      sectionTitle,
      filteredTechniques.length,
      handleSelectScope,
      handleToggleSubCategory,
      handleClearRecent,
      playlists,
      openCreatePlaylist,
      startStarterSet,
    ],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <FlatList
        ref={listRef}
        {...scrollToTop}
        style={{ flex: 1, backgroundColor: colors.bg }}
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
  pad: {
    paddingHorizontal: PAGE_MARGIN,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: PAGE_MARGIN,
    paddingRight: PAGE_MARGIN - 10,
    paddingTop: SPACE.sm,
  },
  wordmark: {
    ...TYPE.mark,
    flexShrink: 1,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerStack: {
    gap: SPACE.section,
    paddingBottom: SPACE.xs,
  },
  filterSection: {
    paddingHorizontal: PAGE_MARGIN,
    marginTop: -SPACE.md,
  },
  wordRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACE.xl + SPACE.xs,
  },
  subWordRow: {
    columnGap: SPACE.xl,
  },
  word: {
    minHeight: 44,
    justifyContent: 'center',
  },
  wordText: {
    ...TYPE.body,
  },
  subWordText: {
    ...TYPE.small,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  sectionLabel: {
    ...TYPE.small,
    fontWeight: '600',
    flexShrink: 1,
  },
  textAction: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  textActionText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  starterHead: {
    gap: 2,
    marginBottom: SPACE.xs,
  },
  photoRow: {
    paddingHorizontal: PAGE_MARGIN,
    gap: PHOTO_GAP,
  },
  photoTile: {
    width: PHOTO_TILE,
    gap: SPACE.sm,
  },
  photo: {
    width: PHOTO_TILE,
    height: PHOTO_TILE,
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCrop: {
    transform: [{ scale: 1.45 }],
  },
  photoKanji: {
    ...TYPE.head,
  },
  photoName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  // 상자 없이 위아래 가는 선만: 여기부터 다른 화면으로 가는 입구라는 표시
  entryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.md,
    marginHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  entryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  entryCol: {
    flex: 1,
    minHeight: 44,
    gap: 2,
  },
  entryTitle: {
    ...TYPE.body,
    fontWeight: '700',
    flexShrink: 1,
  },
  smallText: {
    ...TYPE.small,
  },
  head: {
    ...TYPE.head,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 64,
    paddingVertical: SPACE.sm,
  },
  setText: {
    flex: 1,
    gap: 2,
  },
  setName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  setSub: {
    ...TYPE.small,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
  emptySaved: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: 40,
    alignItems: 'center',
  },
  emptySavedText: {
    ...TYPE.body,
    textAlign: 'center',
  },
});
