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
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { CURATED_TRACKS, GOKYO_GROUPS } from '@/data/tracks';
import { featuredChains, flowHubs } from '@/lib/flow-graph';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { FlowFilmstripList } from '@/components/FlowFilmstrip';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { TechniqueCategory } from '@/types';

type HomeFilter =
  | 'all'
  | 'core'
  | 'te-waza'
  | 'koshi-waza'
  | 'ashi-waza'
  | 'sutemi'
  | 'osaekomi-waza'
  | 'shime-waza'
  | 'kansetsu-waza'
  | 'gokyo'
  | 'flow';

const FILTER_TABS: readonly { value: HomeFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'core', label: '입문' },
  { value: 'te-waza', label: '손' },
  { value: 'koshi-waza', label: '허리' },
  { value: 'ashi-waza', label: '발' },
  { value: 'sutemi', label: '누워·모로' },
  { value: 'osaekomi-waza', label: '누르기' },
  { value: 'shime-waza', label: '조르기' },
  { value: 'kansetsu-waza', label: '꺾기' },
  { value: 'gokyo', label: '고쿄' },
  { value: 'flow', label: '흐름' },
];

const THEME_TRACK_COUNT = CURATED_TRACKS.filter((t) => t.slug !== 'gokyo').length;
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
  const [filter, setFilter] = useState<HomeFilter>('all');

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
    if (filter === 'gokyo' || filter === 'flow') return [];
    if (filter === 'all') return TECHNIQUES;
    if (filter === 'core') return CORE_TECHNIQUES;
    if (filter === 'sutemi') {
      return TECHNIQUES.filter(
        (t) => t.category === 'ma-sutemi-waza' || t.category === 'yoko-sutemi-waza',
      );
    }
    return TECHNIQUES.filter((t) => t.category === (filter as TechniqueCategory));
  }, [filter]);

  const chains = useMemo(() => featuredChains(), []);
  const hubs = useMemo(() => flowHubs(), []);

  const cardW = Math.max(140, Math.floor((width - SPACE.lg * 2 - SPACE.md) / 2));

  const handleClearRecent = () => {
    void Haptics.selectionAsync();
    clearRecent();
    setDisplayedRecentIds([]);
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

        {/* 최근 본 기술 가로 레일 (기록 있을 때만 표시, from=recent로 순서 고정) */}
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

        {/* 단일 보더리스 밑줄 필터 바 */}
        <View style={[styles.tabBarWrap, { borderBottomColor: colors.border }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {FILTER_TABS.map((tab) => {
              const active = tab.value === filter;
              return (
                <Pressable
                  key={tab.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setFilter(tab.value);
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

        {/* 1. 2열 16:9 비주얼 도감 갤러리 (전체 / 입문 / 분류별) */}
        {filter !== 'gokyo' && filter !== 'flow' && (
          <View style={styles.gridWrap}>
            {gridTechniques.map((t) => (
              <TechniqueThumbCard key={t.id} technique={t} width={cardW} />
            ))}
          </View>
        )}

        {/* 2. 고쿄노와자 2열 비주얼 갤러리 */}
        {filter === 'gokyo' && (
          <View style={styles.modeSections}>
            {GOKYO_GROUPS.map((g) => {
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

            <View style={[styles.trackLinkWrap, { borderTopColor: colors.border }]}>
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
        {filter === 'flow' && (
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
    gap: SPACE.lg,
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
  tabBarWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.lg,
  },
  tabItem: {
    paddingTop: SPACE.xs,
    paddingBottom: SPACE.sm + 2,
    position: 'relative',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 14.5,
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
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
