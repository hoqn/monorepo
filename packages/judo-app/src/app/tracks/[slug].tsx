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
import { SPACE, useThemeColors } from '@/theme/colors';

type GokyoFilter = 'all' | GokyoGroupId;

export default function TrackDetailScreen() {
  const { slug, group } = useLocalSearchParams<{ slug: string; group?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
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
      <View style={[styles.missing, { backgroundColor: canvas }]}>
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
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {isGokyo ? (
          <>
            {/* 보더리스 수평 텍스트 탭 바 */}
            <View style={[styles.tabBarWrap, { borderBottomColor: colors.border }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tabRow}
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
                ].map((tab) => {
                  const active = tab.value === gokyoFilter;
                  return (
                    <Pressable
                      key={tab.value}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      pressRetentionOffset={PRESS_RETENTION_OFFSET}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setGokyoFilter(tab.value);
                      }}
                      style={styles.tabItem}
                    >
                      <Text
                        style={[
                          styles.tabLabel,
                          {
                            color: active ? colors.text : colors.textTertiary,
                            fontWeight: active ? '700' : '500',
                          },
                        ]}
                        maxFontSizeMultiplier={1.2}
                      >
                        {tab.label}
                      </Text>
                      <View
                        style={[
                          styles.tabIndicator,
                          { backgroundColor: active ? colors.accent : 'transparent' },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* 고쿄 그룹별 섹션 */}
            <View style={styles.sections}>
              {visibleGokyoGroups.map((g) => {
                const techs = g.techniqueIds
                  .map(byId)
                  .filter((t): t is NonNullable<typeof t> => t !== undefined);
                const countLabel =
                  g.canonicalTotal !== null
                    ? `${g.techniqueIds.length} / ${g.canonicalTotal}`
                    : `${g.techniqueIds.length}`;

                return (
                  <View key={g.id} style={styles.section}>
                    <View style={styles.sectionHeader}>
                      <Text style={[styles.overline, { color: colors.textSecondary }]}>
                        {g.title} · {g.kanji}
                      </Text>
                      <Text style={[styles.sectionCount, { color: colors.textTertiary }]}>
                        {countLabel}
                      </Text>
                    </View>
                    <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                      {techs.map((tech, idx) => (
                        <TechniqueRow
                          key={tech.id}
                          technique={tech}
                          href={`/technique/${tech.id}`}
                          showDivider={idx < techs.length - 1}
                        />
                      ))}
                    </View>
                    <Text
                      style={[styles.sectionFooter, { color: colors.textTertiary }]}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {g.note}
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        ) : (
          <View style={styles.sections}>
            {track.sections.map((section) => {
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
                <View key={section.id} style={styles.section}>
                  <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
                    {section.title}
                  </Text>

                  {/* 기본기 행 (iconBox 없이 순수 타이포그래피) */}
                  {fundamentals.length > 0 && (
                    <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                      {fundamentals.map((f, idx) => (
                        <View key={f.id}>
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
                              { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                            ]}
                          >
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
                            <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                          </Pressable>
                          {idx < fundamentals.length - 1 && (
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
                  )}

                  {/* 혼동 기술 4묶음 */}
                  {confusables.length > 0 && (
                    <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                      {confusables.map((c, idx) => {
                        const title = c.ids.map((cid) => byId(cid)?.ko ?? cid).join(' · ');
                        const firstDiff = c.differences[0]?.text
                          ? hideHanjaInParens(c.differences[0].text)
                          : '';
                        return (
                          <View key={c.ids.join('-')}>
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
                                { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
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
                              <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                            </Pressable>
                            {idx < confusables.length - 1 && (
                              <View
                                style={[
                                  styles.rule,
                                  { backgroundColor: colors.border, marginLeft: SPACE.lg },
                                ]}
                              />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {/* 기술 목록 (flowLink면 흐름 지도로 연결) */}
                  {techs.length > 0 && (
                    <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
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
                                  <Text style={[styles.flowCount, { color: colors.textTertiary }]}>
                                    {edgeCount}
                                  </Text>
                                  <Ionicons
                                    name="chevron-forward"
                                    size={15}
                                    color={colors.textTertiary}
                                  />
                                </View>
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 48,
    gap: SPACE.xl,
  },
  tabBarWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.lg,
  },
  tabItem: {
    paddingTop: SPACE.xs + 2,
    paddingBottom: SPACE.sm + 2,
    position: 'relative',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  sections: {
    gap: SPACE.xxl,
    paddingTop: SPACE.xs,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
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
  sectionCount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sectionFooter: {
    fontSize: 12.5,
    lineHeight: 18,
    paddingHorizontal: SPACE.lg,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  simpleRow: {
    minHeight: 54,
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
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rowSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  flowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flowCount: {
    fontSize: 13.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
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
