import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, CORE_TECHNIQUES, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { GRAPPLE_CATEGORIES, THROW_CATEGORIES } from '@/data/categories';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { CURATED_TRACKS, GOKYO_GROUPS, type GokyoGroupId } from '@/data/tracks';
import { featuredChains, flowHubs } from '@/lib/flow-graph';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { FlowFilmstripList } from '@/components/FlowFilmstrip';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { TechniqueCategory } from '@/types';

type PrimaryTab = 'all' | 'throw' | 'grapple' | 'gokyo' | 'flow';
type AllSubFilter = 'all' | 'core';
type ThrowSubFilter = 'all' | 'te-waza' | 'koshi-waza' | 'ashi-waza' | 'ma-sutemi-waza' | 'yoko-sutemi-waza';
type GrappleSubFilter = 'all' | 'osaekomi-waza' | 'shime-waza' | 'kansetsu-waza';
type GokyoSubFilter = 'all' | GokyoGroupId;

const PRIMARY_TABS: readonly { value: PrimaryTab; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'throw', label: '메치기' },
  { value: 'grapple', label: '굳히기' },
  { value: 'gokyo', label: '고쿄' },
  { value: 'flow', label: '흐름' },
];

const THROW_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '메치기');
const GRAPPLE_TECHNIQUES = TECHNIQUES.filter((t) => groupOf(t.category) === '굳히기');
const THEME_TRACK_COUNT = CURATED_TRACKS.filter((t) => t.slug !== 'gokyo').length;

const GOKYO_SHORT_LABELS: Record<GokyoGroupId, string> = {
  'dai-ikkyo': '1교',
  'dai-nikyo': '2교',
  'dai-sankyo': '3교',
  'dai-yonkyo': '4교',
  'dai-gokyo': '5교',
  'gokyo-extra': '외',
};

const HUB_THUMB_W = 72;
const HUB_THUMB_H = Math.round((HUB_THUMB_W * 9) / 16);
const HUB_DIVIDER_INSET = SPACE.lg + HUB_THUMB_W + SPACE.md;

function VisualHubRow({
  techniqueId,
  totalEdges,
  showDivider,
  onPress,
}: {
  techniqueId: string;
  totalEdges: number;
  showDivider: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const [imgErr, setImgErr] = useState(false);
  const tech = byId(techniqueId);
  if (!tech) return null;

  const tint = groupTint(colors, groupOf(tech.category));

  return (
    <View style={{ backgroundColor: canvas }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tech.ko}, 연결 및 되치기 ${totalEdges}개`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => [
          styles.hubRow,
          { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
        ]}
      >
        <View style={[styles.hubThumb, { backgroundColor: tint.bg }]}>
          {tech.videoId && !imgErr ? (
            <Image
              source={{ uri: youtubeThumbnailUrl(tech.videoId) }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setImgErr(true)}
            />
          ) : (
            <Text style={[styles.hubKanji, { color: tint.fg }]}>{tech.kanji}</Text>
          )}
          <View
            pointerEvents="none"
            style={[styles.hubThumbBorder, { borderColor: colors.border }]}
          />
        </View>
        <View style={styles.hubBody}>
          <Text style={[styles.hubTitle, { color: colors.text }]} numberOfLines={1}>
            {tech.ko}
          </Text>
          <Text style={[styles.hubSub, { color: colors.textSecondary }]} numberOfLines={1}>
            {tech.jp} · {CATEGORY_LABEL[tech.category]}
          </Text>
        </View>
        <Text style={[styles.hubCount, { color: colors.textTertiary }]}>{totalEdges}</Text>
        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
      </Pressable>
      {showDivider && (
        <View
          style={[
            styles.rule,
            { backgroundColor: colors.border, marginLeft: HUB_DIVIDER_INSET },
          ]}
        />
      )}
    </View>
  );
}

export default function TechniquesHomeScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const { recentIds, bookmarkIds, clearRecent } = usePreferences();

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('all');
  const [allSub, setAllSub] = useState<AllSubFilter>('all');
  const [throwSub, setThrowSub] = useState<ThrowSubFilter>('all');
  const [grappleSub, setGrappleSub] = useState<GrappleSubFilter>('all');
  const [gokyoSub, setGokyoSub] = useState<GokyoSubFilter>('all');
  const subScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // 화면이 포커스를 잃은 동안에는 최근 본 목록을 동결해 AppleZoom 진입·복귀 시
  // 카드 위치 점프나 레이아웃 시프트가 발생하지 않도록 보호한다.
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
    () => displayedRecentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
    [displayedRecentIds],
  );

  const gridTechniques = useMemo(() => {
    if (primaryTab === 'all') {
      return allSub === 'core' ? CORE_TECHNIQUES : TECHNIQUES;
    }
    if (primaryTab === 'throw') {
      return throwSub === 'all'
        ? THROW_TECHNIQUES
        : THROW_TECHNIQUES.filter((t) => t.category === (throwSub as TechniqueCategory));
    }
    if (primaryTab === 'grapple') {
      return grappleSub === 'all'
        ? GRAPPLE_TECHNIQUES
        : GRAPPLE_TECHNIQUES.filter((t) => t.category === (grappleSub as TechniqueCategory));
    }
    return [];
  }, [primaryTab, allSub, throwSub, grappleSub]);

  const visibleGokyoGroups = useMemo(() => {
    if (gokyoSub === 'all') return GOKYO_GROUPS;
    return GOKYO_GROUPS.filter((g) => g.id === gokyoSub);
  }, [gokyoSub]);

  const chains = useMemo(() => featuredChains(), []);
  const hubs = useMemo(() => flowHubs(), []);

  const cardW = Math.max(140, Math.floor((width - SPACE.lg * 2 - SPACE.md) / 2));

  const handlePrimaryChange = (next: PrimaryTab) => {
    if (next === primaryTab) return;
    void Haptics.selectionAsync();
    setPrimaryTab(next);
    if (next === 'all') setAllSub('all');
    else if (next === 'throw') setThrowSub('all');
    else if (next === 'grapple') setGrappleSub('all');
    else if (next === 'gokyo') setGokyoSub('all');
    subScrollRef.current?.scrollTo({ x: 0, animated: false });
  };

  const handleClearRecent = () => {
    void Haptics.selectionAsync();
    clearRecent();
    setDisplayedRecentIds([]);
  };

  const subFilterChips: Array<{
    value: string;
    label: string;
    a11yLabel?: string;
    active: boolean;
    onPress: () => void;
  }> = useMemo(() => {
    if (primaryTab === 'all') {
      return [
        {
          value: 'all',
          label: `모두 ${TECHNIQUES.length}`,
          active: allSub === 'all',
          onPress: () => setAllSub('all'),
        },
        {
          value: 'core',
          label: `입문 핵심 ${CORE_TECHNIQUES.length}`,
          active: allSub === 'core',
          onPress: () => setAllSub('core'),
        },
      ];
    }
    if (primaryTab === 'throw') {
      return [
        {
          value: 'all',
          label: `전체 ${THROW_TECHNIQUES.length}`,
          active: throwSub === 'all',
          onPress: () => setThrowSub('all'),
        },
        ...THROW_CATEGORIES.map((cat) => ({
          value: cat.slug,
          label: `${cat.label} ${cat.count}`,
          active: throwSub === cat.slug,
          onPress: () => setThrowSub(cat.slug as ThrowSubFilter),
        })),
      ];
    }
    if (primaryTab === 'grapple') {
      return [
        {
          value: 'all',
          label: `전체 ${GRAPPLE_TECHNIQUES.length}`,
          active: grappleSub === 'all',
          onPress: () => setGrappleSub('all'),
        },
        ...GRAPPLE_CATEGORIES.map((cat) => ({
          value: cat.slug,
          label: `${cat.label} ${cat.count}`,
          active: grappleSub === cat.slug,
          onPress: () => setGrappleSub(cat.slug as GrappleSubFilter),
        })),
      ];
    }
    if (primaryTab === 'gokyo') {
      return [
        {
          value: 'all',
          label: '전체',
          a11yLabel: '고쿄 전체',
          active: gokyoSub === 'all',
          onPress: () => setGokyoSub('all'),
        },
        ...GOKYO_GROUPS.map((g) => ({
          value: g.id,
          label: GOKYO_SHORT_LABELS[g.id],
          a11yLabel: g.title,
          active: gokyoSub === g.id,
          onPress: () => setGokyoSub(g.id),
        })),
      ];
    }
    return [];
  }, [primaryTab, allSub, throwSub, grappleSub, gokyoSub]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        stickyHeaderIndices={[1]}
        showsVerticalScrollIndicator={false}
      >
        {/* Child 0: 상단 헤더 + 조건부 최근 본 레일 */}
        <View style={styles.topBlock}>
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

          {displayedRecentTechniques.length > 0 && (
            <View style={styles.recentSection}>
              <View style={styles.recentHeader}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>최근 본</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="최근 본 기술 지우기"
                  onPress={handleClearRecent}
                  hitSlop={8}
                >
                  <Text style={[styles.clearAction, { color: colors.textTertiary }]}>지우기</Text>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hRail}
              >
                {displayedRecentTechniques.map((t) => (
                  <TechniqueThumbCard
                    key={t.id}
                    technique={t}
                    width={148}
                    compact
                    href={`/technique/${t.id}?from=recent`}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Child 1: 스티키 2단 분류 내비게이션 (1차 5탭 100% 가시 + 2차 맥락 서브필터) */}
        <View
          style={[
            styles.stickyHeader,
            { backgroundColor: canvas, borderBottomColor: colors.border },
          ]}
        >
          <View accessibilityRole="tablist" style={styles.primaryBar}>
            {PRIMARY_TABS.map((tab) => {
              const active = tab.value === primaryTab;
              return (
                <Pressable
                  key={tab.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => handlePrimaryChange(tab.value)}
                  style={styles.primaryItem}
                >
                  <Text
                    style={[
                      styles.primaryLabel,
                      {
                        color: active ? colors.text : colors.textTertiary,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.primaryIndicator,
                      { backgroundColor: active ? colors.accent : 'transparent' },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {subFilterChips.length > 0 && (
            <ScrollView
              ref={subScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subRow}
              style={[styles.subBarWrap, { borderTopColor: colors.border }]}
            >
              {subFilterChips.map((chip) => (
                <Pressable
                  key={`${primaryTab}-${chip.value}`}
                  accessibilityRole="button"
                  accessibilityLabel={chip.a11yLabel ?? chip.label}
                  accessibilityState={{ selected: chip.active }}
                  hitSlop={{ top: 7, bottom: 7, left: 4, right: 4 }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    if (chip.active) return;
                    void Haptics.selectionAsync();
                    chip.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.subPill,
                    {
                      backgroundColor: chip.active ? colors.accent : colors.surfaceSecondary,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.subPillText,
                      { color: chip.active ? colors.onAccent : colors.textSecondary },
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Child 2: 콘텐츠 영역 */}
        <View style={styles.contentBlock}>
          {/* 1. 2열 16:9 비주얼 도감 갤러리 (전체 / 메치기 / 굳히기) */}
          {(primaryTab === 'all' || primaryTab === 'throw' || primaryTab === 'grapple') && (
            <View style={styles.gridWrap}>
              {gridTechniques.map((t) => (
                <TechniqueThumbCard key={t.id} technique={t} width={cardW} />
              ))}
            </View>
          )}

          {/* 2. 고쿄노와자 2열 비주얼 갤러리 */}
          {primaryTab === 'gokyo' && (
            <View style={styles.modeSections}>
              {visibleGokyoGroups.map((g) => {
                const techs = g.techniqueIds
                  .map(byId)
                  .filter((t): t is NonNullable<typeof t> => t !== undefined);
                const countLabel =
                  g.canonicalTotal !== null
                    ? `${g.techniqueIds.length}/${g.canonicalTotal}`
                    : `${g.techniqueIds.length}`;

                return (
                  <View key={g.id} style={styles.gokyoGroup}>
                    <View style={styles.gokyoHeader}>
                      <Text style={[styles.gokyoTitle, { color: colors.text }]}>
                        {g.title}
                        <Text style={[styles.gokyoKanji, { color: colors.textTertiary }]}>
                          {'  '}
                          {g.kanji}
                        </Text>
                      </Text>
                      <Text style={[styles.gokyoCount, { color: colors.textTertiary }]}>
                        {countLabel}
                      </Text>
                    </View>
                    <View style={styles.gridWrap}>
                      {techs.map((t) => (
                        <TechniqueThumbCard key={t.id} technique={t} width={cardW} />
                      ))}
                    </View>
                  </View>
                );
              })}

              <View style={[styles.trackLinkWrap, { borderColor: colors.border }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`주제별 참고 묶음 ${THEME_TRACK_COUNT}개 보기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push('/tracks');
                  }}
                  style={({ pressed }) => [
                    styles.trackLinkRow,
                    { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                  ]}
                >
                  <Text style={[styles.trackLinkTitle, { color: colors.text }]}>
                    주제별 참고 묶음
                  </Text>
                  <Text style={[styles.hubCount, { color: colors.textTertiary }]}>
                    {THEME_TRACK_COUNT}
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                </Pressable>
              </View>
            </View>
          )}

          {/* 3. 흐름: 16:9 필름스트립 체인 + 비주얼 허브 목록 */}
          {primaryTab === 'flow' && (
            <View style={styles.modeSections}>
              <View style={styles.flowSection}>
                <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
                  대표 연속 흐름
                </Text>
                <FlowFilmstripList
                  chains={chains}
                  onSelectTechnique={(techId) => router.push(`/flow/${techId}`)}
                />
              </View>

              <View style={styles.flowSection}>
                <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
                  연결 허브 ({hubs.length})
                </Text>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {hubs.map((hub, idx) => (
                    <VisualHubRow
                      key={hub.techniqueId}
                      techniqueId={hub.techniqueId}
                      totalEdges={hub.totalEdges}
                      showDivider={idx < hubs.length - 1}
                      onPress={() => router.push(`/flow/${hub.techniqueId}`)}
                    />
                  ))}
                </View>
              </View>
            </View>
          )}
        </View>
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
  },
  topBlock: {
    gap: SPACE.lg,
    paddingBottom: SPACE.md,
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
  recentSection: {
    gap: SPACE.sm + 2,
  },
  recentHeader: {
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
    fontVariant: ['tabular-nums'],
  },
  clearAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  stickyHeader: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  primaryBar: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.lg,
  },
  primaryItem: {
    flex: 1,
    minHeight: 44,
    paddingTop: SPACE.xs + 2,
    paddingBottom: SPACE.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  primaryLabel: {
    fontSize: 15,
    letterSpacing: -0.2,
  },
  primaryIndicator: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  subBarWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  subRow: {
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm + 1,
    gap: SPACE.xs + 2,
  },
  subPill: {
    minHeight: 30,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  contentBlock: {
    paddingTop: SPACE.lg,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACE.lg,
    columnGap: SPACE.md,
    rowGap: SPACE.lg,
  },
  modeSections: {
    gap: SPACE.xxl,
  },
  gokyoGroup: {
    gap: SPACE.md,
  },
  gokyoHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  gokyoTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  gokyoKanji: {
    fontSize: 13,
    fontWeight: '500',
  },
  gokyoCount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  trackLinkWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  trackLinkRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.sm,
  },
  trackLinkTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  flowSection: {
    gap: SPACE.sm,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  hubThumb: {
    width: HUB_THUMB_W,
    height: HUB_THUMB_H,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubThumbBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  hubKanji: {
    fontSize: 13,
    fontWeight: '700',
  },
  hubBody: {
    flex: 1,
    gap: 2,
  },
  hubTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  hubSub: {
    fontSize: 12.5,
  },
  hubCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
