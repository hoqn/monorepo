import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { CONFUSABLES } from '@/data/confusables';
import { GOKYO_GROUPS, trackBySlug, type GokyoGroupId } from '@/data/tracks';
import { flowFor } from '@/lib/flow-graph';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { TechniqueRow } from '@/components/TechniqueRow';
import { GroupedCard, GroupedDivider, GroupedSection } from '@/components/GroupedList';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

type GokyoFilter = 'all' | GokyoGroupId;
const FUNDAMENTAL_DIVIDER_INSET = SPACE.lg + 34 + SPACE.md;

export default function TrackDetailScreen() {
  const { slug, group } = useLocalSearchParams<{ slug: string; group?: string }>();
  const colors = useThemeColors();
  const track = slug ? trackBySlug(slug) : undefined;
  const isGokyo = track?.slug === 'gokyo';

  const initialGroup: GokyoFilter =
    group && GOKYO_GROUPS.some((g) => g.id === group) ? (group as GokyoGroupId) : 'all';
  const [gokyoFilter, setGokyoFilter] = useState<GokyoFilter>(initialGroup);

  useEffect(() => {
    if (group && GOKYO_GROUPS.some((g) => g.id === group)) {
      setGokyoFilter(group as GokyoGroupId);
    } else {
      setGokyoFilter('all');
    }
  }, [slug, group]);

  const visibleGokyoGroups = useMemo(() => {
    if (gokyoFilter === 'all') return GOKYO_GROUPS;
    return GOKYO_GROUPS.filter((g) => g.id === gokyoFilter);
  }, [gokyoFilter]);

  if (!track) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          트랙을 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: track.title }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 타이포그래피 헤더 (colors.bg 위 직접 배치) */}
        <View style={styles.pageHeader}>
          <View style={styles.pageTitleRow}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>{track.title}</Text>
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
            style={[styles.pageSub, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            {track.subtitle}
          </Text>
        </View>

        {isGokyo ? (
          <>
            {/* 고쿄 필터 칩 */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              style={styles.chipScroll}
            >
              {[
                { value: 'all' as const, label: '전체 29' },
                ...GOKYO_GROUPS.map((g) => ({
                  value: g.id,
                  label:
                    g.canonicalTotal !== null
                      ? `${g.title} ${g.techniqueIds.length}/${g.canonicalTotal}`
                      : `${g.title} ${g.techniqueIds.length}`,
                })),
              ].map((chip) => {
                const active = chip.value === gokyoFilter;
                return (
                  <Pressable
                    key={chip.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    hitSlop={4}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setGokyoFilter(chip.value);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.accent : colors.surface,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.onAccent : colors.textSecondary },
                      ]}
                      maxFontSizeMultiplier={1.2}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* 고쿄 그룹별 섹션 (안내 문구는 iOS Settings 스타일 하단 푸터) */}
            {visibleGokyoGroups.map((g) => {
              const techs = g.techniqueIds
                .map(byId)
                .filter((t): t is NonNullable<typeof t> => t !== undefined);
              const countLabel =
                g.canonicalTotal !== null
                  ? `수록 ${g.techniqueIds.length} / 원전 ${g.canonicalTotal}`
                  : `${g.techniqueIds.length}기술`;

              return (
                <GroupedSection
                  key={g.id}
                  title={`${g.title} · ${g.kanji}`}
                  trailing={
                    <Text style={[styles.sectionCount, { color: colors.textTertiary }]}>
                      {countLabel}
                    </Text>
                  }
                  footer={g.note}
                >
                  <GroupedCard>
                    {techs.map((tech, idx) => (
                      <TechniqueRow
                        key={tech.id}
                        technique={tech}
                        href={`/technique/${tech.id}`}
                        showDivider={idx < techs.length - 1}
                      />
                    ))}
                  </GroupedCard>
                </GroupedSection>
              );
            })}
          </>
        ) : (
          track.sections.map((section) => {
            const fundamentals = (section.fundamentalIds ?? [])
              .map((fid) => FUNDAMENTALS.find((f) => f.id === fid))
              .filter((f): f is NonNullable<typeof f> => f !== undefined);
            const confusables = (section.confusableIndices ?? [])
              .map((i) => CONFUSABLES[i])
              .filter((c): c is NonNullable<typeof c> => c !== undefined);
            const techs = (section.techniqueIds ?? [])
              .map(byId)
              .filter((t): t is NonNullable<typeof t> => t !== undefined);

            return (
              <GroupedSection
                key={section.id}
                title={section.title}
                footer={section.subtitle}
              >
                {/* 기본기 행 */}
                {fundamentals.length > 0 && (
                  <GroupedCard>
                    {fundamentals.map((f, idx) => (
                      <React.Fragment key={f.id}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${f.koreanName} 기초 영상 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            router.push({
                              pathname: '/(tabs)/basics',
                              params: { fundamentalId: f.id },
                            });
                          }}
                          style={({ pressed }) => [
                            styles.simpleRow,
                            {
                              backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                            },
                          ]}
                        >
                          <View style={[styles.rowIcon, { backgroundColor: colors.amberSoft }]}>
                            <Ionicons name="body-outline" size={17} color={colors.amber} />
                          </View>
                          <View style={styles.rowBody}>
                            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
                              {f.koreanName}
                            </Text>
                            <Text
                              style={[styles.rowSub, { color: colors.textSecondary }]}
                              numberOfLines={1}
                              lineBreakStrategyIOS="hangul-word"
                            >
                              {f.japaneseName} · {f.romaji}
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                        </Pressable>
                        {idx < fundamentals.length - 1 && (
                          <GroupedDivider insetLeft={FUNDAMENTAL_DIVIDER_INSET} />
                        )}
                      </React.Fragment>
                    ))}
                  </GroupedCard>
                )}

                {/* 혼동 기술 4묶음 */}
                {confusables.length > 0 && (
                  <GroupedCard>
                    {confusables.map((c, idx) => {
                      const title = c.ids.map((cid) => byId(cid)?.ko ?? cid).join(' · ');
                      const firstDiff = c.differences[0]?.text
                        ? hideHanjaInParens(c.differences[0].text)
                        : '';
                      return (
                        <React.Fragment key={c.ids.join('-')}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${title} 나란히 비교하기`}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => {
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              router.push({
                                pathname: '/compare',
                                params: { ids: c.ids.join(',') },
                              });
                            }}
                            style={({ pressed }) => [
                              styles.simpleRow,
                              {
                                backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                              },
                            ]}
                          >
                            <View style={styles.rowBody}>
                              <Text
                                style={[styles.rowTitle, { color: colors.text }]}
                                numberOfLines={2}
                                lineBreakStrategyIOS="hangul-word"
                              >
                                {title}
                              </Text>
                              {firstDiff.length > 0 && (
                                <Text
                                  style={[styles.rowSub, { color: colors.textSecondary }]}
                                  numberOfLines={1}
                                  lineBreakStrategyIOS="hangul-word"
                                >
                                  {firstDiff}
                                </Text>
                              )}
                            </View>
                            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                          </Pressable>
                          {idx < confusables.length - 1 && (
                            <GroupedDivider insetLeft={SPACE.lg} />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </GroupedCard>
                )}

                {/* 기술 목록 (flowLink면 흐름 지도로 연결) */}
                {techs.length > 0 && (
                  <GroupedCard>
                    {techs.map((tech, idx) => {
                      const edgeCount = section.flowLink ? flowFor(tech.id).totalEdges : 0;
                      return (
                        <TechniqueRow
                          key={tech.id}
                          technique={tech}
                          href={section.flowLink ? `/flow/${tech.id}` : `/technique/${tech.id}`}
                          showDivider={idx < techs.length - 1}
                          rightElement={
                            section.flowLink ? (
                              <View style={styles.flowRight}>
                                <View
                                  style={[
                                    styles.flowPill,
                                    { backgroundColor: colors.accentSoft },
                                  ]}
                                >
                                  <Ionicons
                                    name="git-branch-outline"
                                    size={11}
                                    color={colors.accent}
                                  />
                                  <Text
                                    style={[styles.flowPillText, { color: colors.accent }]}
                                    maxFontSizeMultiplier={1.15}
                                  >
                                    {edgeCount}
                                  </Text>
                                </View>
                                <Ionicons
                                  name="chevron-forward"
                                  size={16}
                                  color={colors.textTertiary}
                                />
                              </View>
                            ) : undefined
                          }
                        />
                      );
                    })}
                  </GroupedCard>
                )}
              </GroupedSection>
            );
          })
        )}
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
  pageHeader: {
    paddingHorizontal: 4,
    paddingTop: SPACE.xs,
    gap: 4,
  },
  pageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.1,
  },
  pageSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  chipScroll: {
    marginHorizontal: -SPACE.lg,
  },
  chipRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  filterChip: {
    minHeight: 34,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sectionCount: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.1,
  },
  simpleRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  flowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  flowPillText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    fontSize: 15,
  },
});
