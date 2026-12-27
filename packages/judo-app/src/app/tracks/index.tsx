import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CURATED_TRACKS, GOKYO_GROUPS } from '@/data/tracks';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { SPACE, useThemeColors } from '@/theme/colors';

const THEME_TRACKS = CURATED_TRACKS.filter((t) => t.slug !== 'gokyo');
const GOKYO_DIVIDER_INSET = SPACE.lg + 56 + SPACE.md;

export default function TracksIndexScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;

  return (
    <>
      <Stack.Screen options={{ title: '학습 트랙' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 고쿄노와자 (메치기 5교 + 고쿄 외) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>고쿄노와자</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="고쿄노와자 전체 보기"
              hitSlop={8}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/tracks/gokyo');
              }}
            >
              <Text style={[styles.sectionAction, { color: colors.accent }]}>전체 29</Text>
            </Pressable>
          </View>
          <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
            {GOKYO_GROUPS.map((group, idx) => {
              const countLabel =
                group.canonicalTotal !== null
                  ? `${group.techniqueIds.length}/${group.canonicalTotal}`
                  : `${group.techniqueIds.length}`;

              return (
                <View key={group.id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${group.title} ${group.kanji}, ${countLabel} 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      router.push({
                        pathname: '/tracks/[slug]',
                        params: { slug: 'gokyo', group: group.id },
                      });
                    }}
                    style={({ pressed }) => [
                      styles.gokyoRow,
                      { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                    ]}
                  >
                    <Text
                      style={[styles.kanjiCol, { color: colors.throwTint }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      maxFontSizeMultiplier={1.15}
                    >
                      {group.kanji}
                    </Text>
                    <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                      {group.title}
                    </Text>
                    <Text style={[styles.rowCount, { color: colors.textTertiary }]}>
                      {countLabel}
                    </Text>
                    <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                  </Pressable>
                  {idx < GOKYO_GROUPS.length - 1 && (
                    <View
                      style={[
                        styles.rule,
                        { backgroundColor: colors.border, marginLeft: GOKYO_DIVIDER_INSET },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* 주제별 참고 묶음 */}
        <View style={styles.section}>
          <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
            주제별 참고 묶음
          </Text>
          <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
            {THEME_TRACKS.map((track, idx) => (
              <View key={track.slug}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${track.title}, ${track.badge} 보기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push(`/tracks/${track.slug}`);
                  }}
                  style={({ pressed }) => [
                    styles.trackRow,
                    { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                  ]}
                >
                  <View style={styles.rowBody}>
                    <Text style={[styles.trackTitle, { color: colors.text }]} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <Text
                      style={[styles.rowSub, { color: colors.textSecondary }]}
                      numberOfLines={1}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {track.subtitle}
                    </Text>
                  </View>
                  <Text style={[styles.rowCount, { color: colors.textTertiary }]}>
                    {track.badge}
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                </Pressable>
                {idx < THEME_TRACKS.length - 1 && (
                  <View
                    style={[
                      styles.rule,
                      { backgroundColor: colors.border, marginLeft: SPACE.lg },
                    ]}
                  />
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.md,
    paddingBottom: 48,
    gap: SPACE.xxl,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionHeader: {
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
  overlinePx: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  gokyoRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  kanjiCol: {
    width: 56,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  rowTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  trackRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rowSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  rowCount: {
    fontSize: 13.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
