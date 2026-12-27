import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { featuredChains, flowHubs } from '@/lib/flow-graph';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { SPACE, useThemeColors } from '@/theme/colors';

export default function FlowOverviewScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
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
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 대표 연속 흐름 */}
        {chains.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>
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
                              onPress={() => openFlow(tech.id)}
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
        )}

        {/* 연결 허브 색인 */}
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>
            연결 허브 ({hubs.length})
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
                    onPress={() => openFlow(tech.id)}
                    style={({ pressed }) => [
                      styles.hubRow,
                      { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                    ]}
                  >
                    <Text style={[styles.hubTitle, { color: colors.text }]} numberOfLines={1}>
                      {tech.ko}
                    </Text>
                    <Text style={[styles.hubCat, { color: colors.textTertiary }]} numberOfLines={1}>
                      {CATEGORY_LABEL[tech.category]}
                    </Text>
                    <Text style={[styles.hubCount, { color: colors.textTertiary }]}>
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
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.md,
    paddingBottom: 48,
    gap: SPACE.xxl,
  },
  section: {
    gap: SPACE.sm,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
    fontVariant: ['tabular-nums'],
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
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
  hubCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
