import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { gokyoLabelFor } from '@/data/tracks';
import { flowFor } from '@/lib/flow-graph';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GlossedText } from '@/components/GlossedText';
import { GroupedCard, GroupedDivider, GroupedSection } from '@/components/GroupedList';
import { ScalePressable } from '@/components/ScalePressable';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

export default function TechniqueFlowScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();

  const technique = id ? byId(id) : undefined;
  const flow = useMemo(() => (id ? flowFor(id) : null), [id]);
  const gokyoLabel = id ? gokyoLabelFor(id) : undefined;

  if (!technique || !flow) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          기술 흐름을 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const tint = groupTint(colors, groupOf(technique.category));
  const statParts: string[] = [];
  if (flow.outgoingCombinations.length > 0) {
    statParts.push(`이어지는 연결 ${flow.outgoingCombinations.length}`);
  }
  if (flow.incomingCombinations.length > 0) {
    statParts.push(`들어오는 연결 ${flow.incomingCombinations.length}`);
  }
  if (flow.counteredBy.length > 0) {
    statParts.push(`되치기 ${flow.counteredBy.length}`);
  }
  if (flow.countersOthers.length > 0) {
    statParts.push(`되받아치기 ${flow.countersOthers.length}`);
  }

  const openTechnique = (targetId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/technique/${targetId}`);
  };

  const openFlowNode = (targetId: string) => {
    void Haptics.selectionAsync();
    router.push(`/flow/${targetId}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: `${technique.ko} 흐름` }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 현재 중심 기술 카드 */}
        <View
          style={[
            styles.focusCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.badgeRow}>
            <View style={[styles.badge, { backgroundColor: tint.bg }]}>
              <Text
                style={[styles.badgeText, { color: tint.fg }]}
                maxFontSizeMultiplier={1.15}
              >
                {CATEGORY_LABEL[technique.category]}
              </Text>
            </View>
            {gokyoLabel && (
              <View style={[styles.badge, { backgroundColor: colors.surfaceSecondary }]}>
                <Text
                  style={[styles.badgeText, { color: colors.textSecondary }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {gokyoLabel}
                </Text>
              </View>
            )}
            {flow.hasDefenseGuide && (
              <View style={[styles.badge, { backgroundColor: colors.amberSoft }]}>
                <Text
                  style={[styles.badgeText, { color: colors.amber }]}
                  maxFontSizeMultiplier={1.15}
                >
                  방어 가이드
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.focusTitle, { color: colors.text }]}>{technique.ko}</Text>
          <Text style={[styles.focusSub, { color: colors.textSecondary }]}>
            {technique.jp} · {technique.kanji} · {technique.romaji}
          </Text>

          {statParts.length > 0 && (
            <Text style={[styles.inlineStats, { color: colors.textTertiary }]}>
              {statParts.join(' · ')}
            </Text>
          )}

          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`${technique.ko} 영상과 상세 설명 보기`}
            onPress={() => openTechnique(technique.id)}
            contentStyle={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            <Ionicons name="play-circle-outline" size={18} color={colors.onAccent} />
            <Text
              style={[styles.primaryBtnText, { color: colors.onAccent }]}
              maxFontSizeMultiplier={1.25}
            >
              영상 · 상세 보기
            </Text>
          </ScalePressable>
        </View>

        {flow.totalEdges === 0 && !flow.hasDefenseGuide ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="git-branch-outline" size={26} color={colors.textTertiary} />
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
          <>
            {/* 1. 이 기술로 들어오는 연결 */}
            {flow.incomingCombinations.length > 0 && (
              <GroupedSection title={`이 기술로 들어오는 연결 (${flow.incomingCombinations.length})`}>
                <GroupedCard>
                  {flow.incomingCombinations.map((edge, idx) => {
                    const source = byId(edge.techniqueId);
                    if (!source) return null;
                    return (
                      <React.Fragment key={`in-${edge.techniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${source.ko}에서 ${technique.ko}로 이어지는 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(source.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            {
                              backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                            },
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
                          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.incomingCombinations.length - 1 && (
                          <GroupedDivider insetLeft={SPACE.lg} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </GroupedCard>
              </GroupedSection>
            )}

            {/* 2. 이 기술에서 이어지는 연결 */}
            {flow.outgoingCombinations.length > 0 && (
              <GroupedSection title={`이 기술에서 이어지는 연결 (${flow.outgoingCombinations.length})`}>
                <GroupedCard>
                  {flow.outgoingCombinations.map((edge, idx) => {
                    const target = byId(edge.techniqueId);
                    if (!target) return null;
                    return (
                      <React.Fragment key={`out-${edge.techniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${technique.ko}에서 ${target.ko}로 이어지는 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(target.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            {
                              backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                            },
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
                          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.outgoingCombinations.length - 1 && (
                          <GroupedDivider insetLeft={SPACE.lg} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </GroupedCard>
              </GroupedSection>
            )}

            {/* 3. 조심해야 할 되치기 */}
            {flow.counteredBy.length > 0 && (
              <GroupedSection title={`조심해야 할 되치기 (${flow.counteredBy.length})`}>
                <GroupedCard>
                  {flow.counteredBy.map((edge, idx) => {
                    const target = edge.byTechniqueId ? byId(edge.byTechniqueId) : undefined;
                    const showDivider = idx < flow.counteredBy.length - 1;
                    const displayName = hideHanjaInParens(edge.name);

                    const bodyContent = (
                      <>
                        <View style={styles.edgeBody}>
                          <View style={styles.counterTitleLine}>
                            <Text
                              style={[
                                styles.edgeTitle,
                                { color: target ? colors.accent : colors.text },
                              ]}
                            >
                              {displayName}
                            </Text>
                            {!target && (
                              <View
                                style={[
                                  styles.unregisteredPill,
                                  { backgroundColor: colors.surfaceSecondary },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.unregisteredText,
                                    { color: colors.textSecondary },
                                  ]}
                                  maxFontSizeMultiplier={1.15}
                                >
                                  사전 미등록
                                </Text>
                              </View>
                            )}
                          </View>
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
                            size={16}
                            color={colors.textTertiary}
                          />
                        )}
                      </>
                    );

                    return (
                      <React.Fragment key={`cb-${edge.byTechniqueId ?? edge.name}-${idx}`}>
                        {target ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${displayName} 연결 흐름 보기`}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openFlowNode(target.id)}
                            style={({ pressed }) => [
                              styles.edgeRow,
                              {
                                backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                              },
                            ]}
                          >
                            {bodyContent}
                          </Pressable>
                        ) : (
                          <View style={[styles.edgeRow, { backgroundColor: colors.surface }]}>
                            {bodyContent}
                          </View>
                        )}
                        {showDivider && <GroupedDivider insetLeft={SPACE.lg} />}
                      </React.Fragment>
                    );
                  })}
                </GroupedCard>
              </GroupedSection>
            )}

            {/* 4. 이 기술로 되받아치는 기술 (역방향 되치기) */}
            {flow.countersOthers.length > 0 && (
              <GroupedSection title={`이 기술로 되치기할 수 있는 공격 (${flow.countersOthers.length})`}>
                <GroupedCard>
                  {flow.countersOthers.map((edge, idx) => {
                    const attacker = byId(edge.againstTechniqueId);
                    if (!attacker) return null;
                    return (
                      <React.Fragment key={`co-${edge.againstTechniqueId}`}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${attacker.ko} 공격에 대한 되치기 흐름 보기`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() => openFlowNode(attacker.id)}
                          style={({ pressed }) => [
                            styles.edgeRow,
                            {
                              backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                            },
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
                          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                        </Pressable>
                        {idx < flow.countersOthers.length - 1 && (
                          <GroupedDivider insetLeft={SPACE.lg} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </GroupedCard>
              </GroupedSection>
            )}

            {/* 5. 방어 가이드 바로가기 */}
            {flow.hasDefenseGuide && (
              <GroupedSection title="방어 가이드">
                <GroupedCard>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`상대가 ${technique.ko} 걸 때 방어 가이드 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => openTechnique(technique.id)}
                    style={({ pressed }) => [
                      styles.defenseRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                      },
                    ]}
                  >
                    <View style={[styles.defenseIcon, { backgroundColor: colors.amberSoft }]}>
                      <Ionicons name="shield-outline" size={18} color={colors.amber} />
                    </View>
                    <View style={styles.edgeBody}>
                      <Text style={[styles.edgeTitle, { color: colors.text }]}>
                        상대가 {technique.ko} 걸 때 방어
                      </Text>
                      <Text
                        style={[styles.edgeNote, { color: colors.textSecondary }]}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        상세 화면에서 미리 알아채는 신호·막고 피하기·낙법 기준을 확인해요
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                  </Pressable>
                </GroupedCard>
              </GroupedSection>
            )}
          </>
        )}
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
  focusCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  focusTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.45,
    marginTop: 2,
  },
  focusSub: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  inlineStats: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.1,
    marginTop: 2,
  },
  primaryBtn: {
    marginTop: 6,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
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
  counterTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  edgeTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  unregisteredPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  unregisteredText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  edgeNote: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  fallbackNote: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  defenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
  },
  defenseIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.xxl,
    alignItems: 'center',
    gap: SPACE.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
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
