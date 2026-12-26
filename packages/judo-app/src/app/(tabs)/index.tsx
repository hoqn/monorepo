import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORY_LABEL,
  CORE_TECHNIQUES,
  TECHNIQUES,
  byId,
  groupOf,
} from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES, type CategoryMeta } from '@/data/categories';
import { guideFor } from '@/data/technique-guides';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { usePressScale, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { RADIUS, SPACE, categoryTint, groupTint, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

const HERO_POOL = CORE_TECHNIQUES.filter((t) => Boolean(t.videoId));
const THROW_COUNT = THROW_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const GRAPPLE_COUNT = GRAPPLE_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const CORE_RAIL_LIMIT = 6;

function pickFeaturedTechnique(): Technique | undefined {
  if (HERO_POOL.length === 0) return CORE_TECHNIQUES[0];
  const dayIndex = Math.floor(Date.now() / 86_400_000);
  return HERO_POOL[dayIndex % HERO_POOL.length];
}

function QuickStartCard({
  icon,
  iconBg,
  iconColor,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale(0.965);

  return (
    <Pressable
      style={styles.startSlot}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
    >
      <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
        <View style={StyleSheet.flatten([styles.startCard, { backgroundColor: colors.surface }])}>
          <View style={[styles.startIconBox, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={18} color={iconColor} />
          </View>
          <View style={styles.startTextBlock}>
            <Text style={[styles.startTitle, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text
              style={[styles.startSub, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          </View>
          <View
            pointerEvents="none"
            style={[styles.cardBorder, { borderColor: colors.border }]}
          />
        </View>
      </Animated.View>
    </Pressable>
  );
}

function CompactFeaturedCard({ technique }: { technique: Technique }) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const { scale, onPressIn, onPressOut } = usePressScale(0.975);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    setThumbFailed(false);
  }, [technique.videoId]);

  const summary = useMemo(() => {
    const raw = guideFor(technique.id)?.glance ?? glanceFromTechnique(technique);
    return raw ? hideHanjaInParens(raw) : '';
  }, [technique]);

  return (
    <Link href={`/technique/${technique.id}`} asChild>
      <Pressable
        style={styles.featuredPressable}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
          <View
            style={StyleSheet.flatten([
              styles.featuredRow,
              { backgroundColor: colors.surface },
            ])}
          >
            <View style={[styles.featuredThumb, { backgroundColor: tint.bg }]}>
              {technique.videoId && !thumbFailed ? (
                <Image
                  source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  onError={() => setThumbFailed(true)}
                />
              ) : (
                <Text style={[styles.featuredKanji, { color: tint.fg }]}>
                  {technique.kanji.slice(0, 2)}
                </Text>
              )}
            </View>
            <View style={styles.featuredBody}>
              <Text style={[styles.featuredEyebrow, { color: colors.amber }]}>
                오늘의 추천
              </Text>
              <Text style={[styles.featuredTitle, { color: colors.text }]} numberOfLines={1}>
                {technique.ko} · {CATEGORY_LABEL[technique.category]}
              </Text>
              {summary.length > 0 && (
                <Text
                  style={[styles.featuredSub, { color: colors.textSecondary }]}
                  numberOfLines={1}
                  lineBreakStrategyIOS="hangul-word"
                >
                  {summary}
                </Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            <View
              pointerEvents="none"
              style={[styles.cardBorder, { borderColor: colors.border }]}
            />
          </View>
        </Animated.View>
      </Pressable>
    </Link>
  );
}

function CategoryCardItem({ cat }: { cat: CategoryMeta }) {
  const colors = useThemeColors();
  const tint = categoryTint(colors, cat.slug);
  const { scale, onPressIn, onPressOut } = usePressScale(0.965);

  return (
    <Link href={`/category/${cat.slug}`} asChild>
      <Pressable
        style={styles.catSlot}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => void Haptics.selectionAsync()}
      >
        <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
          <View
            style={StyleSheet.flatten([
              styles.catCard,
              {
                backgroundColor: colors.surface,
              },
            ])}
          >
            <Text
              pointerEvents="none"
              style={[
                styles.catWatermark,
                { color: tint.fg, opacity: colors.isDark ? 0.09 : 0.06 },
              ]}
            >
              {cat.kanji.charAt(0)}
            </Text>
            <View style={styles.catTop}>
              <View style={[styles.catKanjiPill, { backgroundColor: tint.bg }]}>
                <Text style={[styles.catKanji, { color: tint.fg }]}>{cat.kanji}</Text>
              </View>
              <View style={styles.catCountRow}>
                <Text style={[styles.catCount, { color: colors.textTertiary }]}>
                  {cat.count}
                </Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textTertiary} />
              </View>
            </View>
            <View style={styles.catTextBlock}>
              <Text style={[styles.catTitle, { color: colors.text }]}>{cat.label}</Text>
              <Text
                style={[styles.catSub, { color: colors.textSecondary }]}
                numberOfLines={2}
                lineBreakStrategyIOS="hangul-word"
              >
                {cat.subtitle}
              </Text>
            </View>
            <View
              pointerEvents="none"
              style={[styles.cardBorder, { borderColor: colors.border }]}
            />
          </View>
        </Animated.View>
      </Pressable>
    </Link>
  );
}

function CategoryGrid({ items }: { items: CategoryMeta[] }) {
  return (
    <View style={styles.grid}>
      {items.map((cat) => (
        <CategoryCardItem key={cat.slug} cat={cat} />
      ))}
    </View>
  );
}

export default function ExploreScreen() {
  const colors = useThemeColors();
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();

  const featured = useMemo(() => pickFeaturedTechnique(), []);
  const recentTechniques = useMemo(
    () => recentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [recentIds],
  );
  const bookmarkedTechniques = useMemo(
    () => bookmarkIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [bookmarkIds],
  );
  const isReturning = recentTechniques.length > 0 || bookmarkedTechniques.length > 0;
  const corePreview = useMemo(() => CORE_TECHNIQUES.slice(0, CORE_RAIL_LIMIT), []);

  const openTechnique = (id: string) => {
    void Haptics.selectionAsync();
    router.push(`/technique/${id}`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 헤더 */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="앱 정보 및 영상 설정"
              hitSlop={10}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/app-info');
              }}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Ionicons
                name="information-circle-outline"
                size={24}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>
          <Text style={[styles.totalBadge, { color: colors.textSecondary }]}>
            메치기 {THROW_COUNT} · 굳히기 {GRAPPLE_COUNT} · 총 {TECHNIQUES.length}개 기술
          </Text>
        </View>

        {/* 상태 기반 빠른 진입 */}
        {isReturning ? (
          <>
            {bookmarkedTechniques.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>즐겨찾기</Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      router.push('/category/bookmarks');
                    }}
                    style={styles.sectionLink}
                  >
                    <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>
                      전체 보기
                    </Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRail}
                >
                  {bookmarkedTechniques.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => openTechnique(t.id)}
                      style={({ pressed }) => [
                        styles.bookmarkChip,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="bookmark" size={14} color={colors.amber} />
                      <Text style={[styles.bookmarkChipText, { color: colors.text }]}>{t.ko}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {recentTechniques.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>최근 본 기술</Text>
                  <Pressable onPress={clearRecent} hitSlop={8}>
                    <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>
                      지우기
                    </Text>
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hRail}
                >
                  {recentTechniques.map((t) => (
                    <TechniqueThumbCard key={t.id} technique={t} width={152} />
                  ))}
                </ScrollView>
              </View>
            )}
          </>
        ) : (
          <View style={styles.startRow}>
            <QuickStartCard
              icon="body-outline"
              iconBg={colors.amberSoft}
              iconColor={colors.amber}
              title="낙법부터 시작"
              subtitle="다치지 않는 기초"
              onPress={() =>
                router.push({ pathname: '/(tabs)/basics', params: { fundamentalId: 'ukemi' } })
              }
            />
            <QuickStartCard
              icon="star-outline"
              iconBg={colors.accentSoft}
              iconColor={colors.accent}
              title={`입문 핵심 ${CORE_TECHNIQUES.length}기술`}
              subtitle="가장 먼저 볼 기술"
              onPress={() => router.push('/category/core')}
            />
          </View>
        )}

        {/* 메치기 분류 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.groupTitleRow}>
              <View style={[styles.groupDot, { backgroundColor: colors.throwTint }]} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>메치기</Text>
            </View>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              서서 기술 · {THROW_COUNT}
            </Text>
          </View>
          <CategoryGrid items={THROW_CATEGORIES} />
        </View>

        {/* 굳히기 분류 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.groupTitleRow}>
              <View style={[styles.groupDot, { backgroundColor: colors.grappleTint }]} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>굳히기</Text>
            </View>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              바닥 기술 · {GRAPPLE_COUNT}
            </Text>
          </View>
          <CategoryGrid items={GRAPPLE_CATEGORIES} />
        </View>

        {/* 입문 핵심 기술 (상위 6개 + 전체 보기) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              입문 핵심 {CORE_TECHNIQUES.length}기술
            </Text>
            <Pressable
              hitSlop={8}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/category/core');
              }}
              style={styles.sectionLink}
            >
              <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>
                전체 {CORE_TECHNIQUES.length}개 보기
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRail}
          >
            {corePreview.map((t) => (
              <TechniqueThumbCard
                key={t.id}
                technique={t}
                width={176}
                showCoreBadge={false}
              />
            ))}
          </ScrollView>
        </View>

        {/* 오늘의 추천 (컴팩트 1줄) */}
        {featured && (
          <View style={styles.section}>
            <CompactFeaturedCard technique={featured} />
          </View>
        )}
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
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  totalBadge: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
    gap: SPACE.xl,
  },
  startRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  startSlot: {
    flex: 1,
  },
  startCard: {
    flex: 1,
    minHeight: 86,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: SPACE.md + 2,
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  startIconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startTextBlock: {
    gap: 2,
  },
  startTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  startSub: {
    fontSize: 12,
  },
  featuredPressable: {
    paddingHorizontal: SPACE.lg,
  },
  featuredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE.md,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    gap: SPACE.md,
  },
  featuredThumb: {
    width: 64,
    height: 48,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredKanji: {
    fontSize: 15,
    fontWeight: '800',
  },
  featuredBody: {
    flex: 1,
    gap: 2,
  },
  featuredEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  featuredTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  featuredSub: {
    fontSize: 12.5,
  },
  section: {
    gap: SPACE.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  sectionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  groupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  groupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionMeta: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  chipRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  bookmarkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bookmarkChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  catSlot: {
    width: '47.5%',
    flexGrow: 1,
    minWidth: 150,
  },
  catCard: {
    flex: 1,
    minHeight: 124,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: SPACE.lg,
    justifyContent: 'space-between',
    position: 'relative',
  },
  catWatermark: {
    position: 'absolute',
    right: -4,
    bottom: -14,
    fontSize: 72,
    fontWeight: '800',
  },
  cardBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  catTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catKanjiPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  catKanji: {
    fontSize: 12,
    fontWeight: '700',
  },
  catCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  catCount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  catTextBlock: {
    gap: 3,
    marginTop: SPACE.md,
  },
  catTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  catSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
});
