import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { marksFor } from '@/data/video-scenes';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { buildStepCompareRows, pairDifferencesFor } from '@/lib/step-compare';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { SegmentedControl } from '@/components/SegmentedControl';
import { GlossedText } from '@/components/GlossedText';
import { ScalePressable } from '@/components/ScalePressable';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function CompareDetailScreen() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const colors = useThemeColors();
  const { playlists, createPlaylist } = usePreferences();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const insets = useSafeAreaInsets();
  const headerOffset = insets.top + 52;

  const items = useMemo(() => {
    const raw = (ids ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const unique = [...new Set(raw)];
    return unique.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined);
  }, [ids]);

  const [activeId, setActiveId] = useState(items[0]?.id ?? '');
  const [partnerId, setPartnerId] = useState(items[1]?.id ?? '');

  useEffect(() => {
    if (items.length < 2) return;
    const validActive = items.find((t) => t.id === activeId) ?? items[0];
    const validPartner =
      items.find((t) => t.id === partnerId && t.id !== validActive.id) ??
      items.find((t) => t.id !== validActive.id);
    if (validActive && validActive.id !== activeId) setActiveId(validActive.id);
    if (validPartner && validPartner.id !== partnerId) setPartnerId(validPartner.id);
  }, [items, activeId, partnerId]);

  const activeTech = items.find((t) => t.id === activeId) ?? items[0];
  const partnerTech =
    items.find((t) => t.id === partnerId && t.id !== activeTech?.id) ??
    items.find((t) => t.id !== activeTech?.id);

  const { differences } = useMemo(
    () =>
      activeTech && partnerTech
        ? pairDifferencesFor(activeTech.id, partnerTech.id)
        : { differences: [] },
    [activeTech, partnerTech],
  );

  const stepRows = useMemo(
    () => (activeTech && partnerTech ? buildStepCompareRows(activeTech, partnerTech) : []),
    [activeTech, partnerTech],
  );

  const activeMarks = useMemo(
    () => (activeTech?.videoId ? marksFor(activeTech.videoId) : { steps: [], scenes: [] }),
    [activeTech?.videoId],
  );

  const segmentOptions = useMemo(
    () => items.map((t) => ({ value: t.id, label: t.ko })),
    [items],
  );

  if (items.length < 2 || !activeTech || !partnerTech) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          비교할 기술을 두 개 이상 골라 주세요.
        </Text>
      </View>
    );
  }

  const handleSelectActive = (nextId: string) => {
    if (nextId === activeTech.id) return;
    if (nextId === partnerTech.id) {
      setPartnerId(activeTech.id);
    }
    setActiveId(nextId);
  };

  const handleCyclePartner = () => {
    const candidates = items.filter((t) => t.id !== activeTech.id);
    if (candidates.length <= 1) return;
    void Haptics.selectionAsync();
    const currentIdx = candidates.findIndex((t) => t.id === partnerTech.id);
    const next = candidates[(currentIdx + 1) % candidates.length];
    if (next) setPartnerId(next.id);
  };

  const handleMakePlaylist = () => {
    const pairIds = [activeTech.id, partnerTech.id];
    const pairName = `${activeTech.ko} · ${partnerTech.ko}`;
    const existing = playlists.find(
      (p) =>
        p.name === pairName ||
        (p.techniqueIds.length === pairIds.length &&
          p.techniqueIds.every((tid, i) => tid === pairIds[i])),
    );
    if (existing) {
      router.push(`/playlist/${existing.id}`);
      return;
    }
    const created = createPlaylist(pairName, pairIds);
    if (!created) {
      Alert.alert(
        '연결 세트가 가득 찼어요',
        '안 쓰는 세트를 정리한 뒤 다시 만들어 주세요.',
        [{ text: '확인', style: 'cancel' }],
      );
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push(`/playlist/${created.id}`);
  };

  const extraItems = items.filter((t) => t.id !== activeTech.id && t.id !== partnerTech.id);

  return (
    <>
      <Stack.Screen options={{ title: `${activeTech.ko} vs ${partnerTech.ko}` }} />
      <ScrollView
        style={[styles.container, { backgroundColor: canvas }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 전환 세그먼트 + 영상 (자연 스크롤) */}
        <View
          style={[
            styles.heroWrap,
            { backgroundColor: canvas, paddingTop: headerOffset },
          ]}
        >
          <View style={styles.switchWrap}>
            <SegmentedControl
              options={segmentOptions}
              value={activeTech.id}
              onChange={handleSelectActive}
            />
          </View>
          {activeTech.videoId ? (
            <YoutubeVideoPlayer
              videoId={activeTech.videoId}
              marks={activeMarks}
              badgeLabel={activeTech.ko}
            />
          ) : (
            <View
              style={[
                styles.noVideo,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.noVideoTitle, { color: colors.text }]}>{activeTech.kanji}</Text>
              <Text style={[styles.noVideoSub, { color: colors.textSecondary }]}>
                {activeTech.ko} · 등록된 영상 없음
              </Text>
            </View>
          )}
        </View>

        <View style={styles.scrollBody}>
          {/* 핵심 차이 (에디토리얼 좌측 액센트 바) */}
          {differences.length > 0 && (
            <View style={[styles.diffBlock, { borderLeftColor: colors.accent }]}>
              <Text style={[styles.overline, { color: colors.textSecondary }]}>핵심 차이</Text>
              {differences.map((d, i) => (
                <GlossedText
                  key={`${i}-${d.techniqueId}`}
                  text={d.text}
                  style={[
                    styles.diffText,
                    { color: colors.text, fontWeight: i === 0 ? '600' : '400' },
                  ]}
                />
              ))}
            </View>
          )}

          {/* 한눈에 비교 (2열 오픈 타이포그래피) */}
          <View style={[styles.sideRow, { borderTopColor: colors.border }]}>
            {[activeTech, partnerTech].map((tech, colIdx) => {
              const g = guideFor(tech.id);
              const summary = g?.glance ?? glanceFromTechnique(tech);
              return (
                <View
                  key={tech.id}
                  style={[
                    styles.sideCol,
                    colIdx === 1 && {
                      borderLeftColor: colors.border,
                      borderLeftWidth: StyleSheet.hairlineWidth,
                      paddingLeft: SPACE.md,
                    },
                    colIdx === 0 && { paddingRight: SPACE.md },
                  ]}
                >
                  <Text style={[styles.sideCat, { color: colors.textTertiary }]}>
                    {CATEGORY_LABEL[tech.category]}
                  </Text>
                  <Text style={[styles.sideTitle, { color: colors.text }]}>{tech.ko}</Text>
                  <Text style={[styles.sideJp, { color: colors.textSecondary }]}>{tech.jp}</Text>
                  {summary && (
                    <Text
                      style={[styles.sideSummary, { color: colors.textSecondary }]}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {hideHanjaInParens(summary)}
                    </Text>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko} 상세 보기`}
                    hitSlop={6}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => router.push(`/technique/${tech.id}`)}
                    style={({ pressed }) => [
                      styles.detailLink,
                      { opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Text
                      style={[styles.detailLinkText, { color: colors.accent }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      상세 보기
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color={colors.accent}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* 3번째 이상 기술 (예: 업어치기 3종) 즉시 상대 전환 */}
          {extraItems.length > 0 && (
            <View style={[styles.extraSection, { borderTopColor: colors.border }]}>
              <Text style={[styles.overline, { color: colors.textSecondary }]}>
                함께 묶인 기술
              </Text>
              {extraItems.map((tech) => (
                <Pressable
                  key={tech.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${tech.ko}로 비교 상대 전환`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setPartnerId(tech.id);
                  }}
                  style={({ pressed }) => [
                    styles.extraRow,
                    { opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.extraTitle, { color: colors.text }]}>
                      {tech.ko} · {tech.jp}
                    </Text>
                    <Text
                      style={[styles.extraSub, { color: colors.textSecondary }]}
                      numberOfLines={2}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {hideHanjaInParens(guideFor(tech.id)?.glance ?? glanceFromTechnique(tech) ?? '')}
                    </Text>
                  </View>
                  <Text style={[styles.extraActionText, { color: colors.accent }]}>대조</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={colors.textTertiary}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                </Pressable>
              ))}
            </View>
          )}

          {/* 단계 나란히 대조 */}
          {stepRows.length > 0 && (
            <View style={[styles.stepTableSection, { borderTopColor: colors.border }]}>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableTitle, { color: colors.text }]}>단계 나란히 보기</Text>
                {items.length >= 3 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="비교 상대 바꾸기"
                    hitSlop={8}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={handleCyclePartner}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <Text
                      style={[styles.partnerSwitchText, { color: colors.accent }]}
                      maxFontSizeMultiplier={1.15}
                    >
                      상대: {partnerTech.ko} ↻
                    </Text>
                  </Pressable>
                )}
              </View>
              <View style={styles.colHeads}>
                <Text style={[styles.colHeadText, { color: colors.accent }]}>{activeTech.ko}</Text>
                <Text style={[styles.colHeadText, { color: colors.accent }]}>{partnerTech.ko}</Text>
              </View>
              {stepRows.map((row) => (
                <View key={row.label} style={[styles.stepRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.stepRowLabel, { color: colors.textTertiary }]}>
                    {row.label}
                  </Text>
                  <View style={styles.stepSideRow}>
                    <View style={[styles.stepCell, { backgroundColor: colors.surfaceSecondary }]}>
                      <Text
                        style={[styles.stepCellText, { color: colors.text }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {row.aText ? hideHanjaInParens(row.aText) : '-'}
                      </Text>
                    </View>
                    <View style={[styles.stepCell, { backgroundColor: colors.surfaceSecondary }]}>
                      <Text
                        style={[styles.stepCellText, { color: colors.text }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {row.bText ? hideHanjaInParens(row.bText) : '-'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`${activeTech.ko}, ${partnerTech.ko}로 연결 세트 만들기`}
            onPress={handleMakePlaylist}
            contentStyle={[styles.makeSetBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Ionicons
              name="albums-outline"
              size={18}
              color={colors.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
            <Text
              style={[styles.makeSetText, { color: colors.text }]}
              maxFontSizeMultiplier={1.3}
            >
              이 기술들로 연결 세트 만들기
            </Text>
          </ScalePressable>

          <Text
            style={[styles.attributionNote, { color: colors.textTertiary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            시연 영상은 강도관(Kodokan) 공식 YouTube 채널의 임베드 허용 영상을 재생합니다. 본 앱은 비공식 유도 학습 도감입니다.
          </Text>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 48,
  },
  heroWrap: {
    zIndex: 2,
  },
  switchWrap: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  noVideo: {
    height: 140,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.sm,
  },
  noVideoTitle: {
    fontSize: 30,
    fontWeight: '800',
  },
  noVideoSub: {
    fontSize: 13,
  },
  scrollBody: {
    padding: SPACE.lg,
    gap: SPACE.xl,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  diffBlock: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md + 2,
    paddingVertical: 2,
    gap: 6,
  },
  diffText: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  sideRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.lg,
  },
  sideCol: {
    flex: 1,
    gap: 4,
  },
  sideCat: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  sideTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sideJp: {
    fontSize: 13.5,
  },
  sideSummary: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 4,
    flex: 1,
  },
  detailLink: {
    marginTop: SPACE.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  detailLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  extraSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.lg,
    gap: SPACE.md,
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  extraTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  extraSub: {
    fontSize: 15,
    lineHeight: 22,
  },
  extraActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepTableSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.lg,
    gap: SPACE.md,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  tableTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  partnerSwitchText: {
    fontSize: 13,
    fontWeight: '700',
  },
  colHeads: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  colHeadText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  stepRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
    gap: 6,
  },
  stepRowLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  stepSideRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  stepCell: {
    flex: 1,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    padding: SPACE.md,
  },
  stepCellText: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  makeSetBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
  },
  makeSetText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  attributionNote: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: SPACE.md,
    paddingTop: SPACE.xs,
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
