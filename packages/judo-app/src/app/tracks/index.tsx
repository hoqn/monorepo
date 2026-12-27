import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CURATED_TRACKS, GOKYO_GROUPS } from '@/data/tracks';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const THEME_TRACKS = CURATED_TRACKS.filter((t) => t.slug !== 'gokyo');

export default function TracksIndexScreen() {
  const colors = useThemeColors();

  return (
    <>
      <Stack.Screen options={{ title: '학습 트랙' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 소개 배너 */}
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.bannerIcon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="layers-outline" size={20} color={colors.accent} />
          </View>
          <View style={styles.bannerBody}>
            <Text style={[styles.bannerTitle, { color: colors.text }]}>
              고쿄노와자 · 주제별 참고 트랙
            </Text>
            <Text
              style={[styles.bannerSub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              강도관 1920 메치기 5교와 주제별 참고 묶음으로 필요한 기술을 빠르게 찾아봐요
            </Text>
          </View>
        </View>

        {/* 고쿄노와자 (메치기 5교 + 고쿄 외) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              고쿄노와자 · 메치기 29기술
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="고쿄노와자 전체 보기"
              hitSlop={8}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/tracks/gokyo');
              }}
            >
              <Text style={[styles.sectionAction, { color: colors.accent }]}>전체 보기</Text>
            </Pressable>
          </View>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {GOKYO_GROUPS.map((group, idx) => {
              const countLabel =
                group.canonicalTotal !== null
                  ? `${group.techniqueIds.length}/${group.canonicalTotal}`
                  : `${group.techniqueIds.length}개`;

              return (
                <Pressable
                  key={group.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${group.title} ${group.kanji}, ${countLabel} 보기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push({ pathname: '/tracks/[slug]', params: { slug: 'gokyo', group: group.id } });
                  }}
                  style={({ pressed }) => [
                    styles.listRow,
                    {
                      backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                      borderBottomColor: colors.border,
                      borderBottomWidth:
                        idx < GOKYO_GROUPS.length - 1 ? StyleSheet.hairlineWidth : 0,
                    },
                  ]}
                >
                  <View style={[styles.kanjiPill, { backgroundColor: colors.throwSoft }]}>
                    <Text
                      style={[styles.kanjiPillText, { color: colors.throwTint }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      maxFontSizeMultiplier={1.15}
                    >
                      {group.kanji}
                    </Text>
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                      {group.title}
                    </Text>
                    <Text
                      style={[styles.rowSub, { color: colors.textSecondary }]}
                      numberOfLines={1}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {group.subtitle}
                    </Text>
                  </View>
                  <Text style={[styles.rowCount, { color: colors.textTertiary }]}>
                    {countLabel}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 주제별 참고 트랙 */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            주제별 참고 트랙
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {THEME_TRACKS.map((track, idx) => (
              <Pressable
                key={track.slug}
                accessibilityRole="button"
                accessibilityLabel={`${track.title}, ${track.badge} 보기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push(`/tracks/${track.slug}`);
                }}
                style={({ pressed }) => [
                  styles.listRow,
                  {
                    backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                    borderBottomColor: colors.border,
                    borderBottomWidth:
                      idx < THEME_TRACKS.length - 1 ? StyleSheet.hairlineWidth : 0,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name={track.icon} size={18} color={colors.accent} />
                </View>
                <View style={styles.rowBody}>
                  <View style={styles.titleLine}>
                    <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <View style={[styles.badgePill, { backgroundColor: colors.surfaceSecondary }]}>
                      <Text
                        style={[styles.badgeText, { color: colors.textSecondary }]}
                        maxFontSizeMultiplier={1.15}
                      >
                        {track.badge}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[styles.rowSub, { color: colors.textSecondary }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {track.subtitle}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: SPACE.lg,
    gap: SPACE.xl,
    paddingBottom: 40,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.lg,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  section: {
    gap: SPACE.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 4,
    fontVariant: ['tabular-nums'],
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  listRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  kanjiPill: {
    width: 56,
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
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  rowCount: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
