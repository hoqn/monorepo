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
import { SourceLinkRow } from '@/components/SourceLinkRow';
import { ScalePressable } from '@/components/ScalePressable';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

export default function CompareDetailScreen() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const colors = useThemeColors();
  const { playlists, createPlaylist } = usePreferences();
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
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.t2 }]}>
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
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
        style={[styles.container, { backgroundColor: colors.bg }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 낱말 탭 + 영상 (자연 스크롤) */}
        <View style={[styles.heroWrap, { backgroundColor: colors.bg, paddingTop: headerOffset }]}>
          <View style={styles.switchWrap}>
            <SegmentedControl options={segmentOptions} value={activeTech.id} onChange={handleSelectActive} />
          </View>
          {activeTech.videoId ? (
            <YoutubeVideoPlayer videoId={activeTech.videoId} marks={activeMarks} badgeLabel={activeTech.ko} />
          ) : (
            <View style={[styles.noVideo, { backgroundColor: colors.fill }]}>
              <Text style={[styles.noVideoTitle, { color: colors.ink }]}>{activeTech.kanji}</Text>
              <Text style={[styles.noVideoSub, { color: colors.t2 }]}>{activeTech.ko} · 등록된 영상 없음</Text>
            </View>
          )}
        </View>

        <View style={styles.scrollBody}>
          {/* 핵심 차이: 막대 없이 번호와 여백 */}
          {differences.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]} accessibilityRole="header">
                핵심 차이
              </Text>
              <View style={styles.numberedList}>
                {differences.map((d, i) => (
                  <View key={`${i}-${d.techniqueId}`} style={styles.numberedRow}>
                    <Text style={[styles.num, { color: colors.t2 }]}>{i + 1}</Text>
                    <View style={styles.numberedBody}>
                      <GlossedText text={d.text} style={[styles.numberedText, { color: colors.ink }]} />
                      <SourceLinkRow
                        sourceIds={d.sourceIds}
                        techniqueId={d.techniqueId}
                        contextLabel={`${activeTech.ko} · ${partnerTech.ko} 핵심 차이`}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* 한눈에 비교: 두 칸, 상자 없이 */}
          <View style={styles.sideRow}>
            {[activeTech, partnerTech].map((tech) => {
              const g = guideFor(tech.id);
              const summary = g?.glance ?? glanceFromTechnique(tech);
              return (
                <View key={tech.id} style={styles.sideCol}>
                  <Text style={[styles.sideTitle, { color: colors.ink }]}>{tech.ko}</Text>
                  <Text style={[styles.sideJp, { color: colors.t2 }]}>
                    {[tech.jp, CATEGORY_LABEL[tech.category]].join(' · ')}
                  </Text>
                  {summary && (
                    <Text
                      style={[styles.sideSummary, { color: colors.ink }]}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      {hideHanjaInParens(summary)}
                    </Text>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko} 상세 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => router.push(`/technique/${tech.id}`)}
                    style={({ pressed }) => [styles.detailLink, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.detailLinkText, { color: colors.ink }]}>상세 보기</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={14}
                      color={colors.ink}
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
            <View style={styles.section}>
              <Text style={[styles.overline, { color: colors.t2 }]} accessibilityRole="header">
                함께 묶인 기술
              </Text>
              <View>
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
                    style={({ pressed }) => [styles.extraRow, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <View style={styles.extraBody}>
                      <Text style={[styles.extraTitle, { color: colors.ink }]}>
                        {tech.ko} · {tech.jp}
                      </Text>
                      <Text
                        style={[styles.extraSub, { color: colors.t2 }]}
                        numberOfLines={2}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {hideHanjaInParens(guideFor(tech.id)?.glance ?? glanceFromTechnique(tech) ?? '')}
                      </Text>
                    </View>
                    <Text style={[styles.extraActionText, { color: colors.ink }]}>대조</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* 단계 나란히 대조: 칸 없이 두 열 */}
          {stepRows.length > 0 && (
            <View style={styles.section}>
              <View style={styles.tableHeader}>
                <Text style={[styles.sectionTitle, styles.flexShrink, { color: colors.ink }]} accessibilityRole="header">
                  단계 나란히 보기
                </Text>
                {items.length >= 3 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`비교 상대 바꾸기, 지금 ${partnerTech.ko}`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={handleCyclePartner}
                    style={({ pressed }) => [styles.partnerSwitch, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.partnerSwitchText, { color: colors.ink }]}>상대: {partnerTech.ko}</Text>
                    <Ionicons
                      name="repeat"
                      size={16}
                      color={colors.ink}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                )}
              </View>
              <View style={styles.colHeads}>
                <Text style={[styles.colHeadText, { color: colors.ink }]}>{activeTech.ko}</Text>
                <Text style={[styles.colHeadText, { color: colors.ink }]}>{partnerTech.ko}</Text>
              </View>
              {stepRows.map((row) => (
                <View key={row.label} style={styles.stepRow}>
                  <Text style={[styles.stepRowLabel, { color: colors.t2 }]}>{row.label}</Text>
                  <View style={styles.stepSideRow}>
                    <Text style={[styles.stepCellText, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
                      {row.aText ? hideHanjaInParens(row.aText) : '-'}
                    </Text>
                    <Text style={[styles.stepCellText, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
                      {row.bText ? hideHanjaInParens(row.bText) : '-'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={`${activeTech.ko}, ${partnerTech.ko}로 연결 세트 만들기`}
            onPress={handleMakePlaylist}
            contentStyle={[styles.makeSetBtn, { backgroundColor: colors.ink }]}
          >
            <Text style={[styles.makeSetText, { color: colors.bg }]} lineBreakStrategyIOS="hangul-word">
              이 기술들로 연결 세트 만들기
            </Text>
          </ScalePressable>

          <Text style={[styles.attributionNote, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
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
    paddingHorizontal: PAGE_MARGIN,
    paddingBottom: SPACE.sm,
  },
  noVideo: {
    height: 140,
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE.sm,
  },
  noVideoTitle: {
    ...TYPE.title,
  },
  noVideoSub: {
    ...TYPE.small,
  },
  scrollBody: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xl,
    gap: SPACE.xxl + SPACE.xs,
  },
  section: {
    gap: SPACE.md,
  },
  sectionTitle: {
    ...TYPE.head,
  },
  flexShrink: {
    flexShrink: 1,
  },
  overline: {
    ...TYPE.small,
    fontWeight: '600',
  },
  numberedList: {
    gap: SPACE.lg,
  },
  numberedRow: {
    flexDirection: 'row',
    gap: SPACE.md,
  },
  num: {
    ...TYPE.body,
    width: 24,
    fontVariant: ['tabular-nums'],
  },
  numberedBody: {
    flex: 1,
    gap: 2,
  },
  numberedText: {
    ...TYPE.body,
  },
  sideRow: {
    flexDirection: 'row',
    gap: SPACE.xl,
  },
  sideCol: {
    flex: 1,
    gap: SPACE.xs,
  },
  sideTitle: {
    ...TYPE.head,
  },
  sideJp: {
    ...TYPE.small,
  },
  sideSummary: {
    ...TYPE.small,
    marginTop: SPACE.xs,
    flex: 1,
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: TAP_MIN,
  },
  detailLinkText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: TAP_MIN,
    paddingVertical: SPACE.sm,
  },
  extraBody: {
    flex: 1,
    gap: 2,
  },
  extraTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  extraSub: {
    ...TYPE.small,
  },
  extraActionText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: SPACE.sm,
  },
  partnerSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: TAP_MIN,
  },
  partnerSwitchText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  colHeads: {
    flexDirection: 'row',
    gap: SPACE.xl,
  },
  colHeadText: {
    ...TYPE.small,
    fontWeight: '700',
    flex: 1,
  },
  stepRow: {
    gap: SPACE.xs,
    paddingTop: SPACE.sm,
  },
  stepRowLabel: {
    ...TYPE.cap,
  },
  stepSideRow: {
    flexDirection: 'row',
    gap: SPACE.xl,
  },
  stepCellText: {
    ...TYPE.small,
    flex: 1,
  },
  makeSetBtn: {
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.sm + 2,
  },
  makeSetText: {
    ...TYPE.body,
    fontWeight: '600',
    textAlign: 'center',
  },
  attributionNote: {
    ...TYPE.cap,
    fontWeight: '400',
    textAlign: 'center',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PAGE_MARGIN,
  },
  missingText: {
    ...TYPE.body,
    textAlign: 'center',
  },
});
