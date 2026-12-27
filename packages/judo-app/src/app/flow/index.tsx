import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { featuredChains, flowFor, flowHubs } from '@/lib/flow-graph';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GroupedCard, GroupedDivider, GroupedSection } from '@/components/GroupedList';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

const HUB_DIVIDER_INSET = SPACE.lg + 52 + SPACE.md;

export default function FlowOverviewScreen() {
  const colors = useThemeColors();
  const chains = useMemo(() => featuredChains(), []);
  const hubs = useMemo(() => flowHubs(), []);

  const openFlow = (techniqueId: string) => {
    void Haptics.selectionAsync();
    router.push(`/flow/${techniqueId}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: '연결·되치기 흐름' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 타이포그래피 헤더 (colors.bg 위 직접 배치) */}
        <View style={styles.pageHeader}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>연결 · 되치기 흐름</Text>
          <Text
            style={[styles.pageSub, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            출처가 확인된 {hubs.length}개 기술의 연속 공격과 되치기 관계를 따라가며 살펴봐요
          </Text>
        </View>

        {/* 대표 연속 흐름 */}
        {chains.length > 0 && (
          <GroupedSection title="대표 연속 흐름">
            <GroupedCard>
              {chains.map((chain, idx) => (
                <React.Fragment key={chain.id}>
                  <View style={styles.chainBlock}>
                    <View style={styles.chainHead}>
                      <Text
                        style={[styles.chainTitle, { color: colors.text }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {chain.title}
                      </Text>
                      <Text
                        style={[styles.chainSub, { color: colors.textSecondary }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {chain.subtitle}
                      </Text>
                    </View>
                    <View style={styles.nodePath}>
                      {chain.techniqueIds.map((techId, hopIdx) => {
                        const tech = byId(techId);
                        if (!tech) return null;
                        const tint = groupTint(colors, groupOf(tech.category));
                        return (
                          <React.Fragment key={`${chain.id}-${techId}-${hopIdx}`}>
                            {hopIdx > 0 && (
                              <Ionicons
                                name="arrow-forward"
                                size={12}
                                color={colors.textTertiary}
                              />
                            )}
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${tech.ko} 연결 흐름 보기`}
                              hitSlop={4}
                              pressRetentionOffset={PRESS_RETENTION_OFFSET}
                              onPress={() => openFlow(tech.id)}
                              style={({ pressed }) => [
                                styles.nodePill,
                                {
                                  backgroundColor: colors.bg,
                                  borderColor: colors.border,
                                  opacity: pressed ? 0.72 : 1,
                                },
                              ]}
                            >
                              <View style={[styles.nodeDot, { backgroundColor: tint.fg }]} />
                              <Text
                                style={[styles.nodePillText, { color: colors.text }]}
                                maxFontSizeMultiplier={1.2}
                              >
                                {tech.ko}
                              </Text>
                            </Pressable>
                          </React.Fragment>
                        );
                      })}
                    </View>
                  </View>
                  {idx < chains.length - 1 && <GroupedDivider insetLeft={SPACE.lg} />}
                </React.Fragment>
              ))}
            </GroupedCard>
          </GroupedSection>
        )}

        {/* 연결 허브 기술 목록 */}
        <GroupedSection title={`연결 · 되치기 허브 기술 (${hubs.length})`}>
          <GroupedCard>
            {hubs.map((hub, idx) => {
              const tech = byId(hub.techniqueId);
              if (!tech) return null;
              const tint = groupTint(colors, groupOf(tech.category));
              const detail = flowFor(hub.techniqueId);

              return (
                <React.Fragment key={hub.techniqueId}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko}, 연결 ${hub.outgoingCount}개, 진입 ${hub.incomingCount}개, 되치기 ${hub.counterCount}개`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => openFlow(tech.id)}
                    style={({ pressed }) => [
                      styles.hubRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                      },
                    ]}
                  >
                    <View style={[styles.kanjiBadge, { backgroundColor: tint.bg }]}>
                      <Text
                        style={[styles.kanjiText, { color: tint.fg }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                        maxFontSizeMultiplier={1.15}
                      >
                        {tech.kanji}
                      </Text>
                    </View>
                    <View style={styles.hubBody}>
                      <View style={styles.hubTitleLine}>
                        <Text
                          style={[styles.hubTitle, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {tech.ko}
                        </Text>
                        {detail.hasDefenseGuide && (
                          <View style={[styles.defBadge, { backgroundColor: colors.amberSoft }]}>
                            <Text
                              style={[styles.defBadgeText, { color: colors.amber }]}
                              maxFontSizeMultiplier={1.15}
                            >
                              방어
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[styles.hubMeta, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {CATEGORY_LABEL[tech.category]} · 연결 {hub.outgoingCount} · 진입{' '}
                        {hub.incomingCount} · 되치기 {hub.counterCount}
                      </Text>
                    </View>
                    <Text style={[styles.hubCount, { color: colors.textTertiary }]}>
                      {hub.totalEdges}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                  </Pressable>
                  {idx < hubs.length - 1 && <GroupedDivider insetLeft={HUB_DIVIDER_INSET} />}
                </React.Fragment>
              );
            })}
          </GroupedCard>
        </GroupedSection>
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
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.45,
  },
  pageSub: {
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  chainBlock: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  chainHead: {
    gap: 3,
  },
  chainTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  chainSub: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  nodePath: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  nodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  nodeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nodePillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  hubRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  kanjiBadge: {
    width: 52,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  hubBody: {
    flex: 1,
    gap: 2,
  },
  hubTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hubTitle: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  defBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  defBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  hubMeta: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  hubCount: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
