import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CORE_TECHNIQUES, TECHNIQUES, byId } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES, type CategoryMeta } from '@/data/categories';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

function CategoryGrid({ items }: { items: CategoryMeta[] }) {
  const colors = useThemeColors();
  return (
    <View style={styles.grid}>
      {items.map((cat) => {
        const tint = categoryTint(colors, cat.slug);
        return (
          <Link key={cat.slug} href={`/category/${cat.slug}`} asChild>
            <Pressable style={styles.catSlot} onPress={() => void Haptics.selectionAsync()}>
              {({ pressed }) => (
                <Link.AppleZoom>
                  <View
                    collapsable={false}
                    style={StyleSheet.flatten([
                      styles.catCard,
                      {
                        backgroundColor: colors.surface,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ])}
                  >
                    <View style={styles.catTop}>
                      <View style={[styles.catKanjiPill, { backgroundColor: tint.bg }]}>
                        <Text style={[styles.catKanji, { color: tint.fg }]}>{cat.kanji}</Text>
                      </View>
                      <Text style={[styles.catCount, { color: colors.textTertiary }]}>
                        {cat.count}
                      </Text>
                    </View>
                    <Text style={[styles.catTitle, { color: colors.text }]}>{cat.label}</Text>
                    <Text
                      style={[styles.catSub, { color: colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {cat.subtitle}
                    </Text>
                    <View
                      pointerEvents="none"
                      style={[styles.cardBorder, { borderColor: colors.border }]}
                    />
                  </View>
                </Link.AppleZoom>
              )}
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

export default function ExploreScreen() {
  const colors = useThemeColors();
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();

  const recentTechniques = useMemo(
    () => recentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [recentIds],
  );
  const bookmarkedTechniques = useMemo(
    () => bookmarkIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [bookmarkIds],
  );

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
        <View style={styles.header}>
          <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
          <Text style={[styles.totalBadge, { color: colors.textTertiary }]}>
            {TECHNIQUES.length}개 기술
          </Text>
        </View>

        {/* 최근 본 기술 */}
        {recentTechniques.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>최근 본 기술</Text>
              <Pressable onPress={clearRecent} hitSlop={8}>
                <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>지우기</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hRail}
            >
              {recentTechniques.map((t) => (
                <TechniqueThumbCard key={t.id} technique={t} width={156} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* 즐겨찾기 */}
        {bookmarkedTechniques.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>즐겨찾기</Text>
              <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                {bookmarkedTechniques.length}
              </Text>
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

        {/* 입문 핵심 기술 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>입문 핵심 기술</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              {CORE_TECHNIQUES.length}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRail}
          >
            {CORE_TECHNIQUES.map((t) => (
              <TechniqueThumbCard key={t.id} technique={t} width={168} />
            ))}
          </ScrollView>
        </View>

        {/* 메치기 분류 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>메치기</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>서서 기술</Text>
          </View>
          <CategoryGrid items={THROW_CATEGORIES} />
        </View>

        {/* 굳히기 분류 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>굳히기</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>바닥 기술</Text>
          </View>
          <CategoryGrid items={GRAPPLE_CATEGORIES} />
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
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  totalBadge: {
    fontSize: 13,
    fontWeight: '600',
  },
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
    gap: SPACE.xl,
  },
  section: {
    gap: SPACE.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionMeta: {
    fontSize: 13,
    fontWeight: '600',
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
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: SPACE.lg,
    gap: 6,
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
    marginBottom: 4,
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
  catCount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  catTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  catSub: {
    fontSize: 12,
    lineHeight: 16,
  },
});
