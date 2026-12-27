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
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

const THROW_COUNT = THROW_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const GRAPPLE_COUNT = GRAPPLE_CATEGORIES.reduce((sum, c) => sum + c.count, 0);
const FLOW_HUB_COUNT = flowHubs().length;

function CategoryListRow({
  cat,
  showDivider,
}: {
  cat: CategoryMeta;
  showDivider: boolean;
}) {
  const colors = useThemeColors();
  const tint = categoryTint(colors, cat.slug);

  return (
    <Pressable
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => {
        void Haptics.selectionAsync();
        router.push(`/category/${cat.slug}`);
      }}
      style={({ pressed }) => [
        styles.listRow,
        {
          backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
          borderBottomColor: colors.border,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
        },
      ]}
    >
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
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
          {cat.label}
        </Text>
        <Text
          style={[styles.rowSub, { color: colors.textSecondary }]}
          numberOfLines={1}
          lineBreakStrategyIOS="hangul-word"
        >
          {cat.subtitle}
        </Text>
      </View>
      <Text style={[styles.rowCount, { color: colors.textTertiary }]}>{cat.count}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

function CollectionRow({
  icon,
  iconBg,
  iconColor,
  title,
  count,
  showDivider,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  count?: number;
  showDivider: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.listRow,
        {
          backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
          borderBottomColor: colors.border,
          borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
        },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={17} color={iconColor} />
      </View>
      <Text style={[styles.rowTitle, styles.rowFlex, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      {typeof count === 'number' && (
        <Text style={[styles.rowCount, { color: colors.textTertiary }]}>{count}</Text>
      )}
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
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
        <View style={[styles.section, styles.px]}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>모아보기</Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <CollectionRow
              icon="star"
              iconBg={colors.accentSoft}
              iconColor={colors.accent}
              title="입문 핵심"
              count={CORE_TECHNIQUES.length}
              showDivider
              onPress={() => router.push('/category/core')}
            />
            <CollectionRow
              icon="bookmark"
              iconBg={colors.amberSoft}
              iconColor={colors.amber}
              title="즐겨찾기"
              count={bookmarkIds.length}
              showDivider
              onPress={() => router.push('/category/bookmarks')}
            />
            <CollectionRow
              icon="layers-outline"
              iconBg={colors.accentSoft}
              iconColor={colors.accent}
              title="학습 트랙 · 고쿄노와자"
              count={CURATED_TRACKS.length}
              showDivider
              onPress={() => router.push('/tracks')}
            />
            <CollectionRow
              icon="git-branch-outline"
              iconBg={colors.throwSoft}
              iconColor={colors.throwTint}
              title="연결·되치기 흐름"
              count={FLOW_HUB_COUNT}
              showDivider={isFirstVisit}
              onPress={() => router.push('/flow')}
            />
            {isFirstVisit && (
              <CollectionRow
                icon="body-outline"
                iconBg={colors.amberSoft}
                iconColor={colors.amber}
                title="낙법부터 시작"
                showDivider={false}
                onPress={() =>
                  router.push({ pathname: '/(tabs)/basics', params: { fundamentalId: 'ukemi' } })
                }
              />
            )}
          </View>
        </View>

        {/* 메치기 */}
        <View style={[styles.section, styles.px]}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>메치기</Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {THROW_CATEGORIES.map((cat, idx) => (
              <CategoryListRow
                key={cat.slug}
                cat={cat}
                showDivider={idx < THROW_CATEGORIES.length - 1}
              />
            ))}
          </View>
        </View>

        {/* 굳히기 */}
        <View style={[styles.section, styles.px]}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>굳히기</Text>
          <View
            style={[
              styles.groupCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {GRAPPLE_CATEGORIES.map((cat, idx) => (
              <CategoryListRow
                key={cat.slug}
                cat={cat}
                showDivider={idx < GRAPPLE_CATEGORIES.length - 1}
              />
            ))}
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  groupCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  listRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiPill: {
    width: 64,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowFlex: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rowSub: {
    fontSize: 12.5,
  },
  rowCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
