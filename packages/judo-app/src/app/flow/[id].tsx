import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { confusableOf, orderedFor } from '@/data/confusables';
import { gokyoLabelFor } from '@/data/tracks';
import { flowFor } from '@/lib/flow-graph';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GlossedText } from '@/components/GlossedText';
import { SPACE, groupTint, useThemeColors } from '@/theme/colors';

export default function TechniqueFlowScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;

  const technique = id ? byId(id) : undefined;
  const flow = useMemo(() => (id ? flowFor(id) : null), [id]);
  const confusable = id ? confusableOf(id) : undefined;
  const gokyoLabel = id ? gokyoLabelFor(id) : undefined;

  if (!technique || !flow) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          기술 흐름을 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const tint = groupTint(colors, groupOf(technique.category));

  const openTechnique = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/technique/${technique.id}`);
  };

  const openCompare = () => {
    void Haptics.selectionAsync();
    if (confusable) {
      router.push({
        pathname: '/compare',
        params: { ids: orderedFor(confusable, technique.id).join(',') },
      });
      return;
    }
    router.push({
      pathname: '/pick-technique',
      params: { mode: 'compare', baseId: technique.id },
    });
  };

  const openFlowNode = (targetId: string) => {
    void Haptics.selectionAsync();
    router.push(`/flow/${targetId}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: `${technique.ko} 흐름` }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 오픈 에디토리얼 중심 기술 헤더 */}
        <View style={styles.focusHeader}>
          <View style={styles.kickerRow}>
            <Text style={[styles.kickerCat, { color: tint.fg }]}>
              {CATEGORY_LABEL[technique.category]}
            </Text>
            {gokyoLabel && (
              <Text style={[styles.kickerMeta, { color: colors.textSecondary }]}>
                · {gokyoLabel}
              </Text>
            )}
          </View>
          <Text style={[styles.focusTitle, { color: colors.text }]}>{technique.ko}</Text>
          <Text style={[styles.focusSub, { color: colors.textSecondary }]}>
            {technique.jp} · {technique.kanji} · {technique.romaji}
          </Text>

          <View style={styles.inlineActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${technique.ko} 영상과 상세 보기`}
              hitSlop={8}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={openTechnique}
              style={({ pressed }) => [styles.actionLink, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.actionLinkText, { color: colors.accent }]}>영상 보기</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.accent} />
            </Pressable>
            <Text style={[styles.actionDot, { color: colors.textTertiary }]}>·</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${technique.ko} 다른 기술과 비교`}
              hitSlop={8}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={openCompare}
              style={({ pressed }) => [styles.actionLink, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.actionLinkText, { color: colors.textSecondary }]}>비교</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
            </Pressable>
          </View>
        </View>

        {flow.totalEdges === 0 ? (
          <View style={[styles.emptyBlock, { borderTopColor: colors.border }]}>
            <Text
              style={[styles.emptyTitle, { color: colors.text }]}
              lineBreakStrategyIOS="hangul-word"
            >
              등록된 연결 · 되치기 흐름이 없어요
            </Text>
            <Text
              style={[styles.emptySub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              출처가 확인된 연결과 되치기만 지어내지 않고 수록하고 있어요.
            </Text>
          </View>
        ) : (
          <View style={styles.sections}>
            {/* 1. 앞에서 들어오는 연결 */}
            {flow.incomingCombinations.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>
                  앞에서 들어오는 연결 ({flow.incomingCombinations.length})
                </Text>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {flow.incomingCombinations.map((edge, idx) => {
                    const source = byId(edge.techniqueId);
                    if (!source) return null;
                    return (
                      <View key={`in-${edge.techniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${source.ko}에서 ${technique.ko}로 이어지는 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(source.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                          ]}
                        >
                          <View style={styles.edgeBody}>
                            <Text style={[styles.edgeTitle, { color: colors.accent }]}>
                              {source.ko} → {technique.ko}
                            </Text>
                            <GlossedText
                              text={edge.note}
                              style={[styles.edgeNote, { color: colors.textSecondary }]}
                            />
                          </View>
                          <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.incomingCombinations.length - 1 && (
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
            )}

            {/* 2. 이어지는 연결 */}
            {flow.outgoingCombinations.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>
                  이어지는 연결 ({flow.outgoingCombinations.length})
                </Text>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {flow.outgoingCombinations.map((edge, idx) => {
                    const target = byId(edge.techniqueId);
                    if (!target) return null;
                    return (
                      <View key={`out-${edge.techniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${technique.ko}에서 ${target.ko}로 이어지는 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(target.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                          ]}
                        >
                          <View style={styles.edgeBody}>
                            <Text style={[styles.edgeTitle, { color: colors.accent }]}>
                              {technique.ko} → {target.ko}
                            </Text>
                            <GlossedText
                              text={edge.note}
                              style={[styles.edgeNote, { color: colors.textSecondary }]}
                            />
                          </View>
                          <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.outgoingCombinations.length - 1 && (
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
            )}

            {/* 3. 조심할 되치기 */}
            {flow.counteredBy.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>
                  조심할 되치기 ({flow.counteredBy.length})
                </Text>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {flow.counteredBy.map((edge, idx) => {
                    const target = edge.byTechniqueId ? byId(edge.byTechniqueId) : undefined;
                    const displayName = hideHanjaInParens(edge.name);

                    const bodyContent = (
                      <>
                        <View style={styles.edgeBody}>
                          <Text
                            style={[
                              styles.edgeTitle,
                              { color: target ? colors.accent : colors.textSecondary },
                            ]}
                          >
                            {displayName}
                          </Text>
                          {edge.howToAvoid ? (
                            <GlossedText
                              text={edge.howToAvoid}
                              style={[styles.edgeNote, { color: colors.textSecondary }]}
                            />
                          ) : (
                            <>
                              {edge.counterHow && (
                                <GlossedText
                                  text={edge.counterHow}
                                  style={[styles.edgeNote, { color: colors.textSecondary }]}
                                />
                              )}
                              <Text
                                style={[styles.fallbackNote, { color: colors.textTertiary }]}
                                lineBreakStrategyIOS="hangul-word"
                              >
                                피하는 법은 도장에서 사범님께 확인해 보세요.
                              </Text>
                            </>
                          )}
                        </View>
                        {target && (
                          <Ionicons
                            name="chevron-forward"
                            size={15}
                            color={colors.textTertiary}
                          />
                        )}
                      </>
                    );

                    return (
                      <View key={`cb-${edge.byTechniqueId ?? edge.name}-${idx}`}>
                        {target ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${displayName} 연결 흐름 보기`}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openFlowNode(target.id)}
                            style={({ pressed }) => [
                              styles.edgeRow,
                              { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                            ]}
                          >
                            {bodyContent}
                          </Pressable>
                        ) : (
                          <View style={[styles.edgeRow, { backgroundColor: canvas }]}>
                            {bodyContent}
                          </View>
                        )}
                        {idx < flow.counteredBy.length - 1 && (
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
            )}

            {/* 4. 되치기 대상 */}
            {flow.countersOthers.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>
                  되치기 대상 ({flow.countersOthers.length})
                </Text>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {flow.countersOthers.map((edge, idx) => {
                    const attacker = byId(edge.againstTechniqueId);
                    if (!attacker) return null;
                    return (
                      <View key={`co-${edge.againstTechniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${attacker.ko} 공격에 대한 되치기 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(attacker.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                          ]}
                        >
                          <View style={styles.edgeBody}>
                            <Text style={[styles.edgeTitle, { color: colors.accent }]}>
                              상대 {attacker.ko} → {technique.ko}
                            </Text>
                            {edge.counterHow && (
                              <GlossedText
                                text={edge.counterHow}
                                style={[styles.edgeNote, { color: colors.textSecondary }]}
                              />
                            )}
                          </View>
                          <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.countersOthers.length - 1 && (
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
            )}
          </View>
        )}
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
  focusHeader: {
    paddingHorizontal: SPACE.lg,
    gap: 5,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kickerCat: {
    fontSize: 13,
    fontWeight: '700',
  },
  kickerMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  focusTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  focusSub: {
    fontSize: 14,
    fontWeight: '500',
  },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginTop: SPACE.xs,
  },
  actionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  actionLinkText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  actionDot: {
    fontSize: 14,
  },
  sections: {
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
  edgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
  },
  edgeBody: {
    flex: 1,
    gap: 4,
  },
  edgeTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  edgeNote: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  fallbackNote: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
  emptyBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xxl,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    lineHeight: 20,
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
