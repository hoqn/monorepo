import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { confusableOf, orderedFor } from '@/data/confusables';
import { gokyoLabelFor } from '@/data/tracks';
import { youtubeHqThumbnailUrl, youtubeThumbnailUrl } from '@/data/video-scenes';
import { flowFor } from '@/lib/flow-graph';
import { kuzushiDirectionFor } from '@/lib/kuzushi-direction';
import { hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GlossedText } from '@/components/GlossedText';
import { KuzushiCompass } from '@/components/KuzushiCompass';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

const INCOMING_W = 112;
const INCOMING_H = Math.round((INCOMING_W * 9) / 16);
const BRANCH_THUMB_W = 84;
const BRANCH_THUMB_H = Math.round((BRANCH_THUMB_W * 9) / 16);

function MiniThumb({
  technique,
  width,
  height,
  hd = false,
  radius = RADIUS.sm,
}: {
  technique: Technique;
  width: number;
  height: number;
  hd?: boolean;
  radius?: number;
}) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [stage, setStage] = useState<'hd' | 'mq' | 'failed'>(hd ? 'hd' : 'mq');

  useEffect(() => {
    setStage(hd ? 'hd' : 'mq');
  }, [technique.videoId, hd]);

  const uri =
    technique.videoId && stage !== 'failed'
      ? stage === 'hd'
        ? youtubeHqThumbnailUrl(technique.videoId)
        : youtubeThumbnailUrl(technique.videoId)
      : null;

  return (
    <View
      style={[
        styles.thumbBase,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: tint.bg,
        },
      ]}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setStage((prev) => (prev === 'hd' ? 'mq' : 'failed'))}
        />
      ) : (
        <Text style={[styles.thumbKanji, { color: tint.fg }]}>{technique.kanji}</Text>
      )}
      <View
        pointerEvents="none"
        style={[
          styles.thumbBorder,
          { borderRadius: radius, borderColor: colors.border },
        ]}
      />
    </View>
  );
}

export default function TechniqueFlowScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { width: winWidth } = useWindowDimensions();

  const technique = id ? byId(id) : undefined;
  const flow = useMemo(() => (id ? flowFor(id) : null), [id]);
  const confusable = id ? confusableOf(id) : undefined;
  const gokyoLabel = id ? gokyoLabelFor(id) : undefined;
  const centerKuzushi = id ? kuzushiDirectionFor(id) : null;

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
  const focalW = Math.max(240, winWidth - SPACE.lg * 2);
  const focalH = Math.round((focalW * 9) / 16);

  const openTechnique = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/technique/${technique.id}`);
  };

  const openComparePair = (targetId?: string) => {
    void Haptics.selectionAsync();
    if (targetId) {
      router.push({ pathname: '/compare', params: { ids: `${technique.id},${targetId}` } });
      return;
    }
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
        {/* 1단: 들어오는 연결 (상단 16:9 썸네일 스트립 + 수직 스파인 커넥터) */}
        {flow.incomingCombinations.length > 0 && (
          <View style={styles.incomingTier}>
            <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
              ↑ 들어오는 연결 ({flow.incomingCombinations.length})
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.incomingStrip}
            >
              {flow.incomingCombinations.map((edge) => {
                const source = byId(edge.techniqueId);
                if (!source) return null;
                return (
                  <Pressable
                    key={`in-${edge.techniqueId}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${source.ko}에서 ${technique.ko}로 이어지는 흐름 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => openFlowNode(source.id)}
                    style={({ pressed }) => [
                      styles.incomingCard,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <MiniThumb technique={source} width={INCOMING_W} height={INCOMING_H} />
                    <Text style={[styles.incomingLabel, { color: colors.text }]} numberOfLines={1}>
                      {source.ko}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.spineConnector}>
              <View style={[styles.spineLine, { backgroundColor: colors.border }]} />
              <Ionicons name="arrow-down" size={14} color={colors.textTertiary} />
            </View>
          </View>
        )}

        {/* 2단: 중심 포컬 프레임 (풀폭 16:9 썸네일 + 제목 + 구즈시 컴퍼스 + 인라인 액션) */}
        <View style={styles.focalBlock}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${technique.ko} 영상과 상세 보기`}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={openTechnique}
            style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
          >
            <MiniThumb
              technique={technique}
              width={focalW}
              height={focalH}
              hd
              radius={RADIUS.lg}
            />
          </Pressable>

          <View style={styles.focalMetaRow}>
            <View style={styles.focalTextCol}>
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
              <Text style={[styles.focalTitle, { color: colors.text }]}>{technique.ko}</Text>
              <Text style={[styles.focalSub, { color: colors.textSecondary }]}>
                {technique.jp} · {technique.kanji} · {technique.romaji}
              </Text>
            </View>
            {centerKuzushi && (
              <View style={styles.compassSlot}>
                <KuzushiCompass
                  angleDeg={centerKuzushi.angleDeg}
                  label={centerKuzushi.shortLabel}
                  size={36}
                />
              </View>
            )}
          </View>

          <View style={styles.inlineActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${technique.ko} 영상 보기`}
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
              onPress={() => openComparePair()}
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
          <View style={styles.branchSections}>
            {/* 3단 A: 이어지는 공격 (좌측 중립 수직 스파인 + 84pt 썸네일 + 컴퍼스 + 원탭 대조) */}
            {flow.outgoingCombinations.length > 0 && (
              <View style={styles.branchGroup}>
                <Text style={[styles.overline, { color: colors.textSecondary }]}>
                  ↓ 이어지는 공격 ({flow.outgoingCombinations.length})
                </Text>
                <View style={[styles.forwardSpine, { borderLeftColor: colors.border }]}>
                  {flow.outgoingCombinations.map((edge, idx) => {
                    const target = byId(edge.techniqueId);
                    if (!target) return null;
                    const targetKuzushi = kuzushiDirectionFor(target.id);

                    return (
                      <View
                        key={`out-${edge.techniqueId}`}
                        style={[
                          styles.branchItem,
                          idx < flow.outgoingCombinations.length - 1 && {
                            borderBottomColor: colors.border,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <View style={styles.branchTopRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${target.ko} 연결 흐름 보기`}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openFlowNode(target.id)}
                            style={({ pressed }) => [
                              styles.branchMainTouch,
                              { opacity: pressed ? 0.68 : 1 },
                            ]}
                          >
                            <MiniThumb
                              technique={target}
                              width={BRANCH_THUMB_W}
                              height={BRANCH_THUMB_H}
                            />
                            <View style={styles.branchHeadCol}>
                              <View style={styles.branchTitleLine}>
                                <Text
                                  style={[styles.branchTitle, { color: colors.text }]}
                                  numberOfLines={1}
                                >
                                  {target.ko}
                                </Text>
                                {targetKuzushi && (
                                  <KuzushiCompass
                                    angleDeg={targetKuzushi.angleDeg}
                                    size={24}
                                  />
                                )}
                              </View>
                              <Text
                                style={[styles.branchMeta, { color: colors.textSecondary }]}
                                numberOfLines={1}
                              >
                                {target.jp} · {CATEGORY_LABEL[target.category]}
                              </Text>
                            </View>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${technique.ko}와 ${target.ko} 나란히 대조`}
                            hitSlop={6}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openComparePair(target.id)}
                            style={({ pressed }) => [
                              styles.compareBtn,
                              {
                                backgroundColor: colors.surfaceSecondary,
                                opacity: pressed ? 0.65 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={[styles.compareBtnText, { color: colors.accent }]}
                              maxFontSizeMultiplier={1.15}
                            >
                              대조
                            </Text>
                          </Pressable>
                        </View>

                        <GlossedText
                          text={edge.note}
                          style={[styles.branchNote, { color: colors.textSecondary }]}
                        />
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* 3단 B: 조심할 되치기 (↺ + 2pt 앰버 좌측 레일) */}
            {flow.counteredBy.length > 0 && (
              <View style={styles.branchGroup}>
                <Text style={[styles.overline, { color: colors.amber }]}>
                  ↺ 조심할 되치기 ({flow.counteredBy.length})
                </Text>
                <View style={[styles.counterSpine, { borderLeftColor: colors.amber }]}>
                  {flow.counteredBy.map((edge, idx) => {
                    const target = edge.byTechniqueId ? byId(edge.byTechniqueId) : undefined;
                    const displayName = hideHanjaInParens(edge.name);
                    const targetKuzushi = target ? kuzushiDirectionFor(target.id) : null;

                    return (
                      <View
                        key={`cb-${edge.byTechniqueId ?? edge.name}-${idx}`}
                        style={[
                          styles.branchItem,
                          idx < flow.counteredBy.length - 1 && {
                            borderBottomColor: colors.border,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        {target ? (
                          <View style={styles.branchTopRow}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${displayName} 연결 흐름 보기`}
                              pressRetentionOffset={PRESS_RETENTION_OFFSET}
                              onPress={() => openFlowNode(target.id)}
                              style={({ pressed }) => [
                                styles.branchMainTouch,
                                { opacity: pressed ? 0.68 : 1 },
                              ]}
                            >
                              <MiniThumb
                                technique={target}
                                width={BRANCH_THUMB_W}
                                height={BRANCH_THUMB_H}
                              />
                              <View style={styles.branchHeadCol}>
                                <View style={styles.branchTitleLine}>
                                  <Text
                                    style={[styles.branchTitle, { color: colors.text }]}
                                    numberOfLines={1}
                                  >
                                    {displayName}
                                  </Text>
                                  {targetKuzushi && (
                                    <KuzushiCompass
                                      angleDeg={targetKuzushi.angleDeg}
                                      size={24}
                                    />
                                  )}
                                </View>
                                <Text
                                  style={[styles.branchMeta, { color: colors.textSecondary }]}
                                  numberOfLines={1}
                                >
                                  {target.jp} · {CATEGORY_LABEL[target.category]}
                                </Text>
                              </View>
                            </Pressable>

                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${technique.ko}와 ${target.ko} 나란히 대조`}
                              hitSlop={6}
                              pressRetentionOffset={PRESS_RETENTION_OFFSET}
                              onPress={() => openComparePair(target.id)}
                              style={({ pressed }) => [
                                styles.compareBtn,
                                {
                                  backgroundColor: colors.surfaceSecondary,
                                  opacity: pressed ? 0.65 : 1,
                                },
                              ]}
                            >
                              <Text
                                style={[styles.compareBtnText, { color: colors.accent }]}
                                maxFontSizeMultiplier={1.15}
                              >
                                대조
                              </Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Text style={[styles.unregisteredTitle, { color: colors.textSecondary }]}>
                            {displayName}
                          </Text>
                        )}

                        {edge.howToAvoid ? (
                          <GlossedText
                            text={edge.howToAvoid}
                            style={[styles.branchNote, { color: colors.textSecondary }]}
                          />
                        ) : (
                          <>
                            {edge.counterHow && (
                              <GlossedText
                                text={edge.counterHow}
                                style={[styles.branchNote, { color: colors.textSecondary }]}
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
                    );
                  })}
                </View>
              </View>
            )}

            {/* 3단 C: 되치기 대상 (역방향, ↺ + 2pt 앰버 좌측 레일) */}
            {flow.countersOthers.length > 0 && (
              <View style={styles.branchGroup}>
                <Text style={[styles.overline, { color: colors.amber }]}>
                  ↺ 되치기 대상 ({flow.countersOthers.length})
                </Text>
                <View style={[styles.counterSpine, { borderLeftColor: colors.amber }]}>
                  {flow.countersOthers.map((edge, idx) => {
                    const attacker = byId(edge.againstTechniqueId);
                    if (!attacker) return null;

                    return (
                      <View
                        key={`co-${edge.againstTechniqueId}`}
                        style={[
                          styles.branchItem,
                          idx < flow.countersOthers.length - 1 && {
                            borderBottomColor: colors.border,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <View style={styles.branchTopRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${attacker.ko} 공격에 대한 되치기 흐름 보기`}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openFlowNode(attacker.id)}
                            style={({ pressed }) => [
                              styles.branchMainTouch,
                              { opacity: pressed ? 0.68 : 1 },
                            ]}
                          >
                            <MiniThumb
                              technique={attacker}
                              width={BRANCH_THUMB_W}
                              height={BRANCH_THUMB_H}
                            />
                            <View style={styles.branchHeadCol}>
                              <Text
                                style={[styles.branchTitle, { color: colors.text }]}
                                numberOfLines={1}
                              >
                                상대 {attacker.ko}
                              </Text>
                              <Text
                                style={[styles.branchMeta, { color: colors.textSecondary }]}
                                numberOfLines={1}
                              >
                                {attacker.jp} → {technique.ko}
                              </Text>
                            </View>
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${technique.ko}와 ${attacker.ko} 나란히 대조`}
                            hitSlop={6}
                            pressRetentionOffset={PRESS_RETENTION_OFFSET}
                            onPress={() => openComparePair(attacker.id)}
                            style={({ pressed }) => [
                              styles.compareBtn,
                              {
                                backgroundColor: colors.surfaceSecondary,
                                opacity: pressed ? 0.65 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={[styles.compareBtnText, { color: colors.accent }]}
                              maxFontSizeMultiplier={1.15}
                            >
                              대조
                            </Text>
                          </Pressable>
                        </View>

                        {edge.counterHow && (
                          <GlossedText
                            text={edge.counterHow}
                            style={[styles.branchNote, { color: colors.textSecondary }]}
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
    paddingTop: SPACE.sm,
    paddingBottom: 48,
    gap: SPACE.xl,
  },
  thumbBase: {
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbBorder: {
    ...StyleSheet.absoluteFill,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumbKanji: {
    fontSize: 16,
    fontWeight: '700',
    opacity: 0.85,
  },
  incomingTier: {
    gap: SPACE.sm,
  },
  overline: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
    fontVariant: ['tabular-nums'],
  },
  overlinePx: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
    fontVariant: ['tabular-nums'],
  },
  incomingStrip: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  incomingCard: {
    width: INCOMING_W,
    gap: 5,
  },
  incomingLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  spineConnector: {
    alignItems: 'center',
    marginTop: 2,
    marginBottom: -SPACE.md,
  },
  spineLine: {
    width: 1.5,
    height: 18,
  },
  focalBlock: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
  },
  focalMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  focalTextCol: {
    flex: 1,
    gap: 3,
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
  focalTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  focalSub: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  compassSlot: {
    paddingTop: 4,
  },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginTop: -4,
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
  branchSections: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.xxl,
  },
  branchGroup: {
    gap: SPACE.md,
  },
  forwardSpine: {
    borderLeftWidth: 1.5,
    paddingLeft: SPACE.md,
  },
  counterSpine: {
    borderLeftWidth: 2,
    paddingLeft: SPACE.md,
  },
  branchItem: {
    paddingVertical: SPACE.md,
    gap: SPACE.sm,
  },
  branchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  branchMainTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  branchHeadCol: {
    flex: 1,
    gap: 2,
  },
  branchTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  branchTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  branchMeta: {
    fontSize: 12,
  },
  unregisteredTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  compareBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  branchNote: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  fallbackNote: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  emptyBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: SPACE.lg,
    paddingTop: SPACE.xl,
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
