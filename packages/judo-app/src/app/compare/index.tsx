import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { marksFor } from '@/data/video-scenes';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { buildStepCompareRows, sharedDifferencesFor } from '@/lib/step-compare';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { SegmentedControl } from '@/components/SegmentedControl';
import { GlossedText } from '@/components/GlossedText';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function CompareDetailScreen() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const headerOffset = insets.top + 52;

  const items = useMemo(() => {
    const raw = (ids ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const unique = [...new Set(raw)];
    return unique.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined);
  }, [ids]);

  const [activeId, setActiveId] = useState(items[0]?.id ?? '');
  const activeTech = items.find((t) => t.id === activeId) ?? items[0];

  const { differences } = useMemo(
    () => sharedDifferencesFor(items.map((t) => t.id)),
    [items],
  );

  const pairA = items[0];
  const pairB = items[1];
  const stepRows = useMemo(
    () => (pairA && pairB ? buildStepCompareRows(pairA, pairB) : []),
    [pairA, pairB],
  );

  if (items.length < 2 || !activeTech) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          비교할 기술을 두 개 이상 골라 주세요.
        </Text>
      </View>
    );
  }

  const activeMarks = activeTech.videoId
    ? marksFor(activeTech.videoId)
    : { steps: [], scenes: [] };

  const segmentOptions = items.map((t) => ({ value: t.id, label: t.ko }));

  return (
    <>
      <Stack.Screen options={{ title: `${items[0].ko} vs ${items[1].ko}` }} />
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        {/* 상단 전환 세그먼트 + 고정 영상 */}
        <View
          style={[
            styles.heroWrap,
            { backgroundColor: colors.bg, paddingTop: headerOffset },
          ]}
        >
          <Link.AppleZoomTarget>
            <View collapsable={false}>
              <View style={styles.switchWrap}>
                <SegmentedControl
                  options={segmentOptions}
                  value={activeTech.id}
                  onChange={setActiveId}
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
          </Link.AppleZoomTarget>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 핵심 차이 카드 (출처 검증된 차이 문장 우선) */}
          {differences.length > 0 && (
            <View
              style={[
                styles.diffCard,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
            >
              <View style={styles.diffHeader}>
                <Ionicons name="sparkles-outline" size={16} color={colors.accent} />
                <Text style={[styles.diffTitle, { color: colors.accent }]}>핵심 차이</Text>
              </View>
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

          {/* 한눈에 비교 */}
          <View style={styles.sideRow}>
            {items.slice(0, 2).map((tech) => {
              const g = guideFor(tech.id);
              const summary = g?.glance ?? glanceFromTechnique(tech);
              return (
                <View
                  key={tech.id}
                  style={[
                    styles.sideCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.sideCat, { color: colors.textTertiary }]}>
                    {CATEGORY_LABEL[tech.category]}
                  </Text>
                  <Text style={[styles.sideTitle, { color: colors.text }]}>{tech.ko}</Text>
                  <Text style={[styles.sideJp, { color: colors.textSecondary }]}>{tech.jp}</Text>
                  {summary && (
                    <Text style={[styles.sideSummary, { color: colors.textSecondary }]}>
                      {hideHanjaInParens(summary)}
                    </Text>
                  )}
                  <Pressable
                    onPress={() => router.push(`/technique/${tech.id}`)}
                    style={[styles.detailLink, { backgroundColor: colors.bg }]}
                  >
                    <Text style={[styles.detailLinkText, { color: colors.accent }]}>상세 보기</Text>
                    <Ionicons name="chevron-forward" size={13} color={colors.accent} />
                  </Pressable>
                </View>
              );
            })}
          </View>

          {/* 3번째 기술이 있을 때(예: 업어치기 3종) 바로가기 */}
          {items.length > 2 && (
            <View
              style={[
                styles.extraCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.extraLabel, { color: colors.textSecondary }]}>
                함께 묶인 기술
              </Text>
              {items.slice(2).map((tech) => (
                <Pressable
                  key={tech.id}
                  onPress={() => router.push(`/technique/${tech.id}`)}
                  style={styles.extraRow}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.extraTitle, { color: colors.text }]}>
                      {tech.ko} · {tech.jp}
                    </Text>
                    <Text style={[styles.extraSub, { color: colors.textSecondary }]} numberOfLines={2}>
                      {hideHanjaInParens(guideFor(tech.id)?.glance ?? glanceFromTechnique(tech) ?? '')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                </Pressable>
              ))}
            </View>
          )}

          {/* 단계 나란히 대조 */}
          {stepRows.length > 0 && (
            <View
              style={[
                styles.stepTableCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.tableTitle, { color: colors.text }]}>단계 나란히 보기</Text>
              <View style={styles.colHeads}>
                <Text style={[styles.colHeadText, { color: colors.accent }]}>{pairA.ko}</Text>
                <Text style={[styles.colHeadText, { color: colors.accent }]}>{pairB.ko}</Text>
              </View>
              {stepRows.map((row) => (
                <View key={row.label} style={[styles.stepRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.stepRowLabel, { color: colors.textSecondary }]}>
                    {row.label}
                  </Text>
                  <View style={styles.sideRow}>
                    <View style={[styles.stepCell, { backgroundColor: colors.bg }]}>
                      <Text style={[styles.stepCellText, { color: colors.text }]}>
                        {row.aText ? hideHanjaInParens(row.aText) : '—'}
                      </Text>
                    </View>
                    <View style={[styles.stepCell, { backgroundColor: colors.bg }]}>
                      <Text style={[styles.stepCellText, { color: colors.text }]}>
                        {row.bText ? hideHanjaInParens(row.bText) : '—'}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Text style={[styles.attributionNote, { color: colors.textTertiary }]}>
            시연 영상은 강도관(Kodokan) 공식 YouTube 채널의 임베드 허용 영상을 재생합니다. 본 앱은 비공식 유도 학습 도감입니다.
          </Text>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroWrap: {},
  switchWrap: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  noVideo: {
    height: 140,
    borderRadius: RADIUS.lg,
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
  scroll: {
    padding: SPACE.lg,
    gap: SPACE.md,
    paddingBottom: 40,
  },
  diffCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACE.lg,
    gap: 8,
  },
  diffHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  diffTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  diffText: {
    fontSize: 14,
    lineHeight: 21,
  },
  sideRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  sideCard: {
    flex: 1,
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.md,
    gap: 4,
  },
  sideCat: {
    fontSize: 11,
    fontWeight: '600',
  },
  sideTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  sideJp: {
    fontSize: 12,
  },
  sideSummary: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
    flex: 1,
  },
  detailLink: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    height: 32,
    borderRadius: RADIUS.sm,
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  extraCard: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  extraLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  extraTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  extraSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  stepTableCard: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  tableTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  colHeads: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  colHeadText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  stepRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
    gap: 6,
  },
  stepRowLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepCell: {
    flex: 1,
    borderRadius: RADIUS.sm,
    padding: SPACE.sm + 2,
  },
  stepCellText: {
    fontSize: 13,
    lineHeight: 18,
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
