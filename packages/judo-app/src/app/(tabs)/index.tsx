import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CORE_TECHNIQUES, byId } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES, type CategoryMeta } from '@/data/categories';
import { CURATED_TRACKS } from '@/data/tracks';
import { flowHubs } from '@/lib/flow-graph';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { GroupedCard, GroupedDivider, GroupedRow, GroupedSection } from '@/components/GroupedList';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

const THROW_COUNT = THROW_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const GRAPPLE_COUNT = GRAPPLE_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const FLOW_HUB_COUNT = flowHubs().length;
const COLLECTION_DIVIDER_INSET = SPACE.lg + 32 + SPACE.md;
const CATEGORY_DIVIDER_INSET = SPACE.lg + 64 + SPACE.md;

function CategoryListRow({ cat }: { cat: CategoryMeta }) {
  const colors = useThemeColors();
  const tint = categoryTint(colors, cat.slug);

  return (
    <GroupedRow
      leading={
        <View style={[styles.kanjiPill, { backgroundColor: tint.bg }]}>
          <Text
            style={[styles.kanjiPillText, { color: tint.fg }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            maxFontSizeMultiplier={1.15}
          >
            {cat.kanji}
          </Text>
        </View>
      }
      title={cat.label}
      subtitle={cat.subtitle}
      count={cat.count}
      accessibilityLabel={`${cat.label}, ${cat.count}개 기술`}
      onPress={() => router.push(`/category/${cat.slug}`)}
    />
  );
}

function CollectionRow({
  icon,
  iconBg,
  iconColor,
  title,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  count?: number;
  onPress: () => void;
}) {
  return (
    <GroupedRow
      leading={
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={17} color={iconColor} />
        </View>
      }
      title={title}
      count={count}
      accessibilityLabel={typeof count === 'number' ? `${title}, ${count}개` : title}
      onPress={onPress}
    />
  );
}

export default function TechniquesHomeScreen() {
  const colors = useThemeColors();
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();

  const recentTechniques = useMemo(
    () => recentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [recentIds],
  );
  const isFirstVisit = recentIds.length === 0 && bookmarkIds.length === 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {/* 헤더 */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="설정"
              hitSlop={10}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/settings');
              }}
              contentStyle={styles.settingsBtn}
            >
              <Ionicons name="settings-outline" size={23} color={colors.textSecondary} />
            </ScalePressable>
          </View>
          <Text style={[styles.totalMeta, { color: colors.textSecondary }]}>
            메치기 {THROW_COUNT} · 굳히기 {GRAPPLE_COUNT}
          </Text>
        </View>

        {/* 최근 본 기술 (홈 유일 가로 레일, 기록 있을 때만 표시) */}
        {recentTechniques.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>최근 본 기술</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="최근 본 기술 지우기"
                onPress={() => {
                  void Haptics.selectionAsync();
                  clearRecent();
                }}
                hitSlop={8}
              >
                <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>지우기</Text>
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

        {/* 모아보기 */}
        <GroupedSection title="모아보기" style={styles.px}>
          <GroupedCard>
            <CollectionRow
              icon="star"
              iconBg={colors.accentSoft}
              iconColor={colors.accent}
              title="입문 핵심"
              count={CORE_TECHNIQUES.length}
              onPress={() => router.push('/category/core')}
            />
            <GroupedDivider insetLeft={COLLECTION_DIVIDER_INSET} />
            <CollectionRow
              icon="bookmark"
              iconBg={colors.amberSoft}
              iconColor={colors.amber}
              title="즐겨찾기"
              count={bookmarkIds.length}
              onPress={() => router.push('/category/bookmarks')}
            />
            <GroupedDivider insetLeft={COLLECTION_DIVIDER_INSET} />
            <CollectionRow
              icon="layers-outline"
              iconBg={colors.accentSoft}
              iconColor={colors.accent}
              title="고쿄 · 학습 트랙"
              count={CURATED_TRACKS.length}
              onPress={() => router.push('/tracks')}
            />
            <GroupedDivider insetLeft={COLLECTION_DIVIDER_INSET} />
            <CollectionRow
              icon="git-branch-outline"
              iconBg={colors.throwSoft}
              iconColor={colors.throwTint}
              title="연결 · 되치기 흐름"
              count={FLOW_HUB_COUNT}
              onPress={() => router.push('/flow')}
            />
            {isFirstVisit && (
              <>
                <GroupedDivider insetLeft={COLLECTION_DIVIDER_INSET} />
                <CollectionRow
                  icon="body-outline"
                  iconBg={colors.amberSoft}
                  iconColor={colors.amber}
                  title="낙법부터 시작"
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/basics', params: { fundamentalId: 'ukemi' } })
                  }
                />
              </>
            )}
          </GroupedCard>
        </GroupedSection>

        {/* 메치기 */}
        <GroupedSection title="메치기" style={styles.px}>
          <GroupedCard>
            {THROW_CATEGORIES.map((cat, idx) => (
              <React.Fragment key={cat.slug}>
                <CategoryListRow cat={cat} />
                {idx < THROW_CATEGORIES.length - 1 && (
                  <GroupedDivider insetLeft={CATEGORY_DIVIDER_INSET} />
                )}
              </React.Fragment>
            ))}
          </GroupedCard>
        </GroupedSection>

        {/* 굳히기 */}
        <GroupedSection title="굳히기" style={styles.px}>
          <GroupedCard>
            {GRAPPLE_CATEGORIES.map((cat, idx) => (
              <React.Fragment key={cat.slug}>
                <CategoryListRow cat={cat} />
                {idx < GRAPPLE_CATEGORIES.length - 1 && (
                  <GroupedDivider insetLeft={CATEGORY_DIVIDER_INSET} />
                )}
              </React.Fragment>
            ))}
          </GroupedCard>
        </GroupedSection>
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
    gap: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingsBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  totalMeta: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
    gap: SPACE.xl,
  },
  px: {
    paddingHorizontal: SPACE.lg,
  },
  section: {
    gap: SPACE.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiPill: {
    width: 64,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
