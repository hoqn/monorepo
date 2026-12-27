import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, CORE_TECHNIQUES, byId } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES, type CategoryMeta } from '@/data/categories';
import { CURATED_TRACKS, GOKYO_GROUPS } from '@/data/tracks';
import { featuredChains, flowHubs } from '@/lib/flow-graph';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { SPACE, categoryTint, useThemeColors } from '@/theme/colors';

type HomeView = 'categories' | 'gokyo' | 'flow';

const HOME_VIEW_OPTIONS = [
  { value: 'categories' as const, label: '분류' },
  { value: 'gokyo' as const, label: '고쿄' },
  { value: 'flow' as const, label: '흐름' },
];

const KANJI_SHORT: Record<string, string> = {
  'ma-sutemi-waza': '真捨身',
  'yoko-sutemi-waza': '横捨身',
  'osaekomi-waza': '抑込',
  'kansetsu-waza': '関節',
};

const CORE_LEAD = CORE_TECHNIQUES.slice(0, 6);
const THEME_TRACK_COUNT = CURATED_TRACKS.filter((t) => t.slug !== 'gokyo').length;
const INDEX_DIVIDER_INSET = SPACE.lg + 56 + SPACE.md;

function EditorialIndexRow({
  kanji,
  kanjiColor,
  title,
  count,
  showDivider,
  accessibilityLabel,
  onPress,
}: {
  kanji?: string;
  kanjiColor?: string;
  title: string;
  count?: number | string;
  showDivider: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;

  return (
    <View style={{ backgroundColor: canvas }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => [
          styles.indexRow,
          { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
        ]}
      >
        {kanji ? (
          <Text
            style={[styles.kanjiCol, { color: kanjiColor ?? colors.textTertiary }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            maxFontSizeMultiplier={1.15}
          >
            {kanji}
          </Text>
        ) : null}
        <Text style={[styles.indexTitle, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        {(typeof count === 'number' || typeof count === 'string') && (
          <Text style={[styles.indexCount, { color: colors.textTertiary }]}>{count}</Text>
        )}
        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
      </Pressable>
      {showDivider && (
        <View
          style={[
            styles.rule,
            {
              backgroundColor: colors.border,
              marginLeft: kanji ? INDEX_DIVIDER_INSET : SPACE.lg,
            },
          ]}
        />
      )}
    </View>
  );
}

export default function TechniquesHomeScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();
  const [view, setView] = useState<HomeView>('categories');

  const recentTechniques = useMemo(
    () => recentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [recentIds],
  );
  const chains = useMemo(() => featuredChains(), []);
  const hubs = useMemo(() => flowHubs(), []);
  const hasRecent = recentTechniques.length > 0;
  const isFirstVisit = recentIds.length === 0 && bookmarkIds.length === 0;

  const renderCategoryRow = (cat: CategoryMeta, idx: number, total: number) => {
    const tint = categoryTint(colors, cat.slug);
    return (
      <EditorialIndexRow
        key={cat.slug}
        kanji={KANJI_SHORT[cat.slug] ?? cat.kanji}
        kanjiColor={tint.fg}
        title={cat.label}
        count={cat.count}
        showDivider={idx < total - 1}
        accessibilityLabel={`${cat.label}, ${cat.count}개 기술`}
        onPress={() => router.push(`/category/${cat.slug}`)}
      />
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        {/* 헤더 */}
        <View style={styles.header}>
          <Text style={[styles.largeTitle, { color: colors.text }]}>유도 도감</Text>
          <View style={styles.headerActions}>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel={
                bookmarkIds.length > 0 ? `즐겨찾기 ${bookmarkIds.length}개` : '즐겨찾기'
              }
              hitSlop={10}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/category/bookmarks');
              }}
              contentStyle={styles.headerIconBtn}
            >
              <Ionicons
                name={bookmarkIds.length > 0 ? 'bookmark' : 'bookmark-outline'}
                size={21}
                color={bookmarkIds.length > 0 ? colors.amber : colors.textSecondary}
              />
              {bookmarkIds.length > 0 && (
                <Text
                  style={[styles.bookmarkCount, { color: colors.textSecondary }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {bookmarkIds.length}
                </Text>
              )}
            </ScalePressable>
            <ScalePressable
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel="설정"
              hitSlop={10}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/settings');
              }}
              contentStyle={styles.headerIconBtn}
            >
              <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
            </ScalePressable>
          </View>
        </View>

        {/* 리드 스트립: 실제 유도 시연 썸네일 우선 노출 */}
        <View style={styles.leadSection}>
          <View style={styles.leadHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>
              {hasRecent ? '최근 본' : '입문 핵심'}
            </Text>
            {hasRecent ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="최근 본 기술 지우기"
                onPress={() => {
                  void Haptics.selectionAsync();
                  clearRecent();
                }}
                hitSlop={8}
              >
                <Text style={[styles.headerLink, { color: colors.textTertiary }]}>지우기</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`입문 핵심 전체 ${CORE_TECHNIQUES.length}개 보기`}
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push('/category/core');
                }}
                hitSlop={8}
                style={styles.headerLinkRow}
              >
                <Text style={[styles.headerLink, { color: colors.textSecondary }]}>
                  전체 {CORE_TECHNIQUES.length}
                </Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textTertiary} />
              </Pressable>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRail}
          >
            {(hasRecent ? recentTechniques : CORE_LEAD).map((t) => (
              <TechniqueThumbCard key={t.id} technique={t} width={156} />
            ))}
          </ScrollView>
        </View>

        {/* 단일 3-way 스위처: 분류 | 고쿄 | 흐름 */}
        <View style={styles.switcherWrap}>
          <SegmentedControl
            options={HOME_VIEW_OPTIONS}
            value={view}
            onChange={setView}
          />
        </View>

        {view === 'categories' && (
          <View style={styles.indexSections}>
            {/* 조건부 단일 입구 행 */}
            {hasRecent ? (
              <View style={[styles.topRuleGroup, { borderColor: colors.border }]}>
                <EditorialIndexRow
                  title="입문 핵심"
                  count={CORE_TECHNIQUES.length}
                  showDivider={false}
                  accessibilityLabel={`입문 핵심 ${CORE_TECHNIQUES.length}개 보기`}
                  onPress={() => router.push('/category/core')}
                />
              </View>
            ) : isFirstVisit ? (
              <View style={[styles.topRuleGroup, { borderColor: colors.border }]}>
                <EditorialIndexRow
                  title="낙법부터 시작"
                  showDivider={false}
                  accessibilityLabel="낙법 기초 영상부터 시작"
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/basics', params: { fundamentalId: 'ukemi' } })
                  }
                />
              </View>
            ) : null}

            {/* 메치기 */}
            <View style={styles.groupBlock}>
              <Text style={[styles.groupOverline, { color: colors.textSecondary }]}>메치기</Text>
              <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                {THROW_CATEGORIES.map((cat, idx) =>
                  renderCategoryRow(cat, idx, THROW_CATEGORIES.length),
                )}
              </View>
            </View>

            {/* 굳히기 */}
            <View style={styles.groupBlock}>
              <Text style={[styles.groupOverline, { color: colors.textSecondary }]}>굳히기</Text>
              <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                {GRAPPLE_CATEGORIES.map((cat, idx) =>
                  renderCategoryRow(cat, idx, GRAPPLE_CATEGORIES.length),
                )}
              </View>
            </View>
          </View>
        )}

        {view === 'gokyo' && (
          <View style={styles.indexSections}>
            <View style={styles.groupBlock}>
              <Text style={[styles.groupOverline, { color: colors.textSecondary }]}>
                고쿄노와자
              </Text>
              <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                {GOKYO_GROUPS.map((g, idx) => {
                  const countLabel =
                    g.canonicalTotal !== null
                      ? `${g.techniqueIds.length}/${g.canonicalTotal}`
                      : `${g.techniqueIds.length}`;
                  return (
                    <EditorialIndexRow
                      key={g.id}
                      kanji={g.kanji}
                      kanjiColor={colors.throwTint}
                      title={g.title}
                      count={countLabel}
                      showDivider={idx < GOKYO_GROUPS.length - 1}
                      accessibilityLabel={`${g.title} ${g.kanji}, ${countLabel} 보기`}
                      onPress={() =>
                        router.push({
                          pathname: '/tracks/[slug]',
                          params: { slug: 'gokyo', group: g.id },
                        })
                      }
                    />
                  );
                })}
              </View>
            </View>

            <View style={[styles.topRuleGroup, { borderColor: colors.border }]}>
              <EditorialIndexRow
                title="주제별 참고 묶음"
                count={THEME_TRACK_COUNT}
                showDivider={false}
                accessibilityLabel={`주제별 참고 묶음 ${THEME_TRACK_COUNT}개 보기`}
                onPress={() => router.push('/tracks')}
              />
            </View>
          </View>
        )}

        {view === 'flow' && (
          <View style={styles.indexSections}>
            {/* 대표 연속 흐름 */}
            <View style={styles.groupBlock}>
              <Text style={[styles.groupOverline, { color: colors.textSecondary }]}>
                대표 연속 흐름
              </Text>
              <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                {chains.map((chain, idx) => (
                  <View key={chain.id}>
                    <View style={styles.chainRow}>
                      <Text
                        style={[styles.chainTitle, { color: colors.text }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {chain.title}
                      </Text>
                      <View style={styles.chainFlowLine}>
                        {chain.techniqueIds.map((techId, hopIdx) => {
                          const tech = byId(techId);
                          if (!tech) return null;
                          return (
                            <React.Fragment key={`${chain.id}-${techId}-${hopIdx}`}>
                              {hopIdx > 0 && (
                                <Text style={[styles.chainArrow, { color: colors.textTertiary }]}>
                                  →
                                </Text>
                              )}
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`${tech.ko} 연결 흐름 보기`}
                                hitSlop={6}
                                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                                onPress={() => {
                                  void Haptics.selectionAsync();
                                  router.push(`/flow/${tech.id}`);
                                }}
                                style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}
                              >
                                <Text style={[styles.chainStepText, { color: colors.accent }]}>
                                  {tech.ko}
                                </Text>
                              </Pressable>
                            </React.Fragment>
                          );
                        })}
                      </View>
                    </View>
                    {idx < chains.length - 1 && (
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

            {/* 허브 기술 색인 */}
            <View style={styles.groupBlock}>
              <Text style={[styles.groupOverline, { color: colors.textSecondary }]}>
                연결 허브
              </Text>
              <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                {hubs.map((hub, idx) => {
                  const tech = byId(hub.techniqueId);
                  if (!tech) return null;
                  return (
                    <View key={hub.techniqueId}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${tech.ko}, 연결 및 되치기 ${hub.totalEdges}개`}
                        pressRetentionOffset={PRESS_RETENTION_OFFSET}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          router.push(`/flow/${tech.id}`);
                        }}
                        style={({ pressed }) => [
                          styles.hubRow,
                          { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                        ]}
                      >
                        <Text
                          style={[styles.hubTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {tech.ko}
                        </Text>
                        <Text
                          style={[styles.hubCat, { color: colors.textTertiary }]}
                          numberOfLines={1}
                        >
                          {CATEGORY_LABEL[tech.category]}
                        </Text>
                        <Text style={[styles.indexCount, { color: colors.textTertiary }]}>
                          {hub.totalEdges}
                        </Text>
                        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                      </Pressable>
                      {idx < hubs.length - 1 && (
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
            </View>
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
  scroll: {
    paddingTop: SPACE.xs,
    paddingBottom: 110,
    gap: SPACE.xl + 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  largeTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  headerIconBtn: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  bookmarkCount: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  leadSection: {
    gap: SPACE.md,
  },
  leadHeader: {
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
  headerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerLink: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  switcherWrap: {
    paddingHorizontal: SPACE.lg,
  },
  indexSections: {
    gap: SPACE.xxl,
  },
  topRuleGroup: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  groupBlock: {
    gap: SPACE.sm,
  },
  groupOverline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  indexRow: {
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
  indexTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.25,
  },
  indexCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
  chainRow: {
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: 6,
  },
  chainTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  chainFlowLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  chainStepText: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 20,
  },
  chainArrow: {
    fontSize: 12,
  },
  hubRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.sm,
  },
  hubTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  hubCat: {
    flex: 1,
    fontSize: 13,
  },
});
