import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Link, Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { collectSources, guideFor, guideSourceIds, sourceShortName, splitUkeStages } from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import { confusableOf, orderedFor } from '@/data/confusables';
import { gokyoLabelFor } from '@/data/tracks';
import { formatVideoTime, marksFor, stepMarkForText } from '@/data/video-scenes';
import { flowFor } from '@/lib/flow-graph';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { usePreferences } from '@/context/PreferencesContext';
import { YoutubeVideoPlayer, type YoutubeVideoPlayerHandle } from '@/components/YoutubeVideoPlayer';
import { GlossedText } from '@/components/GlossedText';
import { CollapsibleSection } from '@/components/CollapsibleSection';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ScalePressable } from '@/components/ScalePressable';
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

const VIDEO_SWITCH_OPTIONS = [
  { value: 'main' as const, label: '기술 영상' },
  { value: 'escape' as const, label: '탈출법' },
];

export default function TechniqueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const headerOffset = insets.top + 52;
  const { isBookmarked, toggleBookmark, recordRecent } = usePreferences();
  const playerRef = useRef<YoutubeVideoPlayerHandle>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bookmarkScale = useRef(new Animated.Value(1)).current;

  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const defense = id ? defenseFor(id) : undefined;
  const confusable = id ? confusableOf(id) : undefined;
  const techFlow = useMemo(() => (id ? flowFor(id) : null), [id]);
  const gokyoLabel = id ? gokyoLabelFor(id) : undefined;

  const [videoMode, setVideoMode] = useState<'main' | 'escape'>('main');
  const [isVideoPinned, setIsVideoPinned] = useState(true);
  const [showHeaderTitle, setShowHeaderTitle] = useState(false);

  useEffect(() => {
    if (technique) recordRecent(technique.id);
    setVideoMode('main');
    setShowHeaderTitle(false);
  }, [technique, recordRecent]);

  const activeVideoId =
    videoMode === 'escape' && technique?.escapeVideoId
      ? technique.escapeVideoId
      : technique?.videoId;

  const activeMarks = useMemo(
    () => (activeVideoId ? marksFor(activeVideoId) : { steps: [], scenes: [] }),
    [activeVideoId],
  );

  const sources = useMemo(() => {
    if (!guide) return [];
    const list = collectSources(guideSourceIds(guide));
    return list.filter((s) => s.kind !== 'instructor');
  }, [guide]);

  const defenseSourceList = useMemo(() => {
    if (!defense) return [];
    const ids = [
      ...defense.signals.flatMap((x) => x.sourceIds),
      ...defense.defenses.flatMap((x) => x.sourceIds),
      ...(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
    ];
    return defenseSources(ids);
  }, [defense]);

  const steps = useMemo(
    () => guide?.entry.steps ?? technique?.steps ?? [],
    [guide, technique],
  );

  const stepMarks = useMemo(() => {
    if (videoMode !== 'main') return steps.map(() => undefined);
    const used = new Set<string>();
    return steps.map((stepText) => {
      const mark = stepMarkForText(activeMarks.steps, stepText);
      if (!mark) return undefined;
      const key = `${mark.label}@${mark.at}`;
      if (used.has(key)) return undefined;
      used.add(key);
      return mark;
    });
  }, [videoMode, steps, activeMarks.steps]);

  if (!technique) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          기술을 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const bookmarked = isBookmarked(technique.id);
  const tint = groupTint(colors, groupOf(technique.category));
  const glance = guide?.glance ?? glanceFromTechnique(technique);
  const ukeSplit = guide ? splitUkeStages(guide.safety.forUke) : null;
  const relationCount = (guide?.combinations.length ?? 0) + (guide?.counters.length ?? 0);

  const handleComparePress = () => {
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

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 96;
    if (next !== showHeaderTitle) setShowHeaderTitle(next);
  };

  const handleStepJump = (at: number) => {
    if (!isVideoPinned) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
    playerRef.current?.jumpTo(at);
  };

  const handleToggleBookmark = () => {
    const added = toggleBookmark(technique.id);
    if (added) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (!reducedMotion) {
        bookmarkScale.stopAnimation();
        Animated.sequence([
          Animated.timing(bookmarkScale, {
            toValue: 1.2,
            duration: 90,
            easing: EASE_OUT,
            useNativeDriver: true,
          }),
          Animated.timing(bookmarkScale, {
            toValue: 1,
            duration: 130,
            easing: EASE_OUT,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } else {
      void Haptics.selectionAsync();
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: showHeaderTitle ? technique.ko : '',
          headerRight: () => (
            <View style={styles.headerActions}>
              <ScalePressable
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="다른 기술과 비교"
                hitSlop={8}
                onPress={handleComparePress}
                contentStyle={styles.headerIconBtn}
              >
                <Ionicons name="git-compare-outline" size={21} color={colors.accent} />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel={bookmarked ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                accessibilityState={{ selected: bookmarked }}
                hitSlop={8}
                onPress={handleToggleBookmark}
                contentStyle={styles.headerIconBtn}
              >
                <Animated.View style={{ transform: [{ scale: bookmarkScale }] }}>
                  <Ionicons
                    name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                    size={22}
                    color={bookmarked ? colors.amber : colors.accent}
                  />
                </Animated.View>
              </ScalePressable>
            </View>
          ),
        }}
      />

      <ScrollView
        ref={scrollViewRef}
        style={[styles.container, { backgroundColor: colors.bg }]}
        contentContainerStyle={styles.scrollContent}
        stickyHeaderIndices={isVideoPinned ? [0] : []}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 고정 영상 영역 (AppleZoom 전환 타깃) */}
        <View
          style={[
            styles.heroWrap,
            { backgroundColor: colors.bg, paddingTop: headerOffset },
          ]}
        >
          <Link.AppleZoomTarget>
            <View collapsable={false}>
              {activeVideoId ? (
                <YoutubeVideoPlayer
                  ref={playerRef}
                  videoId={activeVideoId}
                  marks={activeMarks}
                  pinned={isVideoPinned}
                  onTogglePin={() => setIsVideoPinned((p) => !p)}
                />
              ) : (
                <View
                  style={[
                    styles.noVideoHeader,
                    { backgroundColor: tint.bg, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.noVideoKanji, { color: tint.fg }]}>{technique.kanji}</Text>
                  <Text style={[styles.noVideoNote, { color: colors.textSecondary }]}>
                    등록된 시연 영상이 없는 기술이에요
                  </Text>
                </View>
              )}
            </View>
          </Link.AppleZoomTarget>
        </View>

        {/* 스크롤 본문 */}
        <View style={styles.scrollBody}>
          {/* 탈출법 영상 전환 (고정 영역 압축을 위해 본문 최상단 배치) */}
          {technique.escapeVideoId && (
            <View style={styles.videoSwitchWrap}>
              <SegmentedControl
                options={VIDEO_SWITCH_OPTIONS}
                value={videoMode}
                onChange={setVideoMode}
              />
            </View>
          )}

          {/* 기술 머리말 */}
          <View style={styles.titleBlock}>
            <View style={styles.badgeLine}>
              <View style={[styles.catBadge, { backgroundColor: tint.bg }]}>
                <Text
                  style={[styles.catBadgeText, { color: tint.fg }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {CATEGORY_LABEL[technique.category]}
                </Text>
              </View>
              {gokyoLabel && (
                <View style={[styles.catBadge, { backgroundColor: colors.surfaceSecondary }]}>
                  <Text
                    style={[styles.catBadgeText, { color: colors.textSecondary }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    {gokyoLabel}
                  </Text>
                </View>
              )}
              {technique.isCore && (
                <View style={[styles.catBadge, { backgroundColor: colors.accentSoft }]}>
                  <Text
                    style={[styles.catBadgeText, { color: colors.accent }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    입문 핵심
                  </Text>
                </View>
              )}
              {technique.isForbidden && (
                <View style={[styles.catBadge, { backgroundColor: colors.dangerSoft }]}>
                  <Text
                    style={[styles.catBadgeText, { color: colors.danger }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    시합 금지
                  </Text>
                </View>
              )}
            </View>

            <Text style={[styles.title, { color: colors.text }]}>{technique.ko}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {technique.jp} · {technique.kanji} · {technique.romaji}
            </Text>

            {technique.nameNote && (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: colors.amberSoft, borderColor: colors.border },
                ]}
              >
                <Ionicons name="information-circle-outline" size={16} color={colors.amber} />
                <Text
                  style={[styles.noticeText, { color: colors.text }]}
                  lineBreakStrategyIOS="hangul-word"
                >
                  {technique.nameNote}
                </Text>
              </View>
            )}

            {glance && (
              <GlossedText
                text={glance}
                style={[styles.glanceText, { color: colors.text }]}
              />
            )}
          </View>

          {/* 안전 주의 배너 (high 등급일 때 최상단 노출) */}
          {guide?.safety.level === 'high' && (
            <View
              style={[
                styles.highSafetyCard,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
            >
              <View style={styles.highSafetyHeader}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.danger} />
                <Text style={[styles.highSafetyTitle, { color: colors.danger }]}>
                  안전에 주의해야 하는 기술이에요
                </Text>
              </View>
              {(ukeSplit?.stages.length ? ukeSplit.stages : guide.safety.forUke)
                .slice(0, 3)
                .map((line, i) => (
                  <GlossedText
                    key={`${i}-${line}`}
                    text={`• ${line}`}
                    style={[styles.highSafetyLine, { color: colors.text }]}
                  />
                ))}
            </View>
          )}

          {/* 핵심 단계 (기본 펼침) */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {steps.length > 0 ? '들어가는 법' : '기술 설명'}
              </Text>
              {activeMarks.steps.length > 0 && videoMode === 'main' && (
                <Text style={[styles.cardHint, { color: colors.textTertiary }]}>
                  단계를 누르면 영상 이동
                </Text>
              )}
            </View>

            {guide?.entry.kuzushi && (
              <View style={[styles.kuzushiBox, { backgroundColor: colors.accentSoft }]}>
                <Text style={[styles.kuzushiLabel, { color: colors.accent }]}>무너뜨리기 방향</Text>
                <GlossedText
                  text={guide.entry.kuzushi}
                  style={[styles.kuzushiText, { color: colors.text }]}
                />
              </View>
            )}

            {steps.length > 0 ? (
              <View style={styles.stepList}>
                {steps.map((stepText, idx) => {
                  const mark = stepMarks[idx];
                  const colonIdx = stepText.indexOf(':');
                  const head = colonIdx > 0 && colonIdx <= 14 ? stepText.slice(0, colonIdx) : null;
                  const body = head ? stepText.slice(colonIdx + 1).trim() : stepText;
                  const markTime = mark ? formatVideoTime(mark.at).replace(/\.0$/, '') : null;

                  return (
                    <Pressable
                      key={`${idx}-${stepText}`}
                      disabled={!mark}
                      accessibilityRole={mark ? 'button' : undefined}
                      accessibilityLabel={
                        mark && markTime
                          ? `${head ?? `${idx + 1}단계`}, 영상 ${markTime}로 이동`
                          : undefined
                      }
                      pressRetentionOffset={PRESS_RETENTION_OFFSET}
                      onPress={() => mark && handleStepJump(mark.at)}
                      style={({ pressed }) => [
                        styles.stepItem,
                        {
                          backgroundColor: pressed && mark ? colors.accentSoft : colors.bg,
                          borderColor: mark ? colors.border : 'transparent',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.stepNum,
                          { backgroundColor: mark ? colors.amberSoft : colors.accentSoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepNumText,
                            { color: mark ? colors.amber : colors.accent },
                          ]}
                          maxFontSizeMultiplier={1.15}
                        >
                          {idx + 1}
                        </Text>
                      </View>
                      <View style={styles.stepBody}>
                        <View style={styles.stepHeadLine}>
                          {head && (
                            <GlossedText
                              text={head}
                              style={[styles.stepHeadText, { color: colors.text }]}
                            />
                          )}
                          {mark && markTime && (
                            <View style={[styles.jumpPill, { backgroundColor: colors.amberSoft }]}>
                              <Ionicons name="play" size={9} color={colors.amber} />
                              <Text
                                style={[styles.jumpPillText, { color: colors.amber }]}
                                maxFontSizeMultiplier={1.15}
                              >
                                {markTime}
                              </Text>
                            </View>
                          )}
                        </View>
                        <GlossedText
                          text={body}
                          style={[styles.stepDesc, { color: colors.textSecondary }]}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : technique.description ? (
              <GlossedText
                text={technique.description}
                style={[styles.bodyText, { color: colors.textSecondary }]}
              />
            ) : (
              <Text
                style={[styles.bodyText, { color: colors.textSecondary }]}
                lineBreakStrategyIOS="hangul-word"
              >
                아직 정리된 설명이 없어요. 영상을 천천히 살펴보세요.
              </Text>
            )}

            {guide && guide.entry.keyPoints.length > 0 && (
              <View style={[styles.keyPointsBox, { borderTopColor: colors.border }]}>
                <Text style={[styles.subLabel, { color: colors.textSecondary }]}>핵심 포인트</Text>
                {guide.entry.keyPoints.map((kp, i) => (
                  <GlossedText
                    key={`${i}-${kp}`}
                    text={`• ${kp}`}
                    style={[styles.bulletText, { color: colors.text }]}
                  />
                ))}
              </View>
            )}
          </View>

          {/* 흔한 실수 */}
          {((guide && guide.mistakes.length > 0) || technique.mistakes.length > 0) && (
            <CollapsibleSection
              title="흔한 실수"
              icon="alert-circle-outline"
              count={guide ? guide.mistakes.length : technique.mistakes.length}
            >
              {guide
                ? guide.mistakes.map((m, i) => (
                    <View key={`${i}-${m.mistake}`} style={styles.pairItem}>
                      <GlossedText
                        text={m.mistake}
                        style={[styles.pairTitle, { color: colors.text }]}
                      />
                      <GlossedText
                        text={`→ ${m.fix}`}
                        style={[styles.pairFix, { color: colors.green }]}
                      />
                    </View>
                  ))
                : technique.mistakes.map((m, i) => (
                    <Text
                      key={`${i}-${m}`}
                      style={[styles.bulletText, { color: colors.text }]}
                      lineBreakStrategyIOS="hangul-word"
                    >
                      • {m}
                    </Text>
                  ))}
            </CollapsibleSection>
          )}

          {/* 연결 · 되치기 */}
          {((guide && relationCount > 0) || (techFlow && techFlow.totalEdges > 0)) && (
            <CollapsibleSection
              title="연결 · 되치기"
              icon="git-branch-outline"
              count={techFlow && techFlow.totalEdges > 0 ? techFlow.totalEdges : relationCount}
            >
              {guide && guide.combinations.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>이어지는 기술</Text>
                  {guide.combinations.map((c, i) => {
                    const target = byId(c.toTechniqueId);
                    return (
                      <Pressable
                        key={`${i}-${c.name}`}
                        disabled={!target}
                        accessibilityRole={target ? 'button' : undefined}
                        accessibilityLabel={target ? `${target.ko} 상세 보기` : undefined}
                        pressRetentionOffset={PRESS_RETENTION_OFFSET}
                        onPress={() => {
                          if (!target) return;
                          void Haptics.selectionAsync();
                          router.push(`/technique/${target.id}`);
                        }}
                        style={({ pressed }) => [
                          styles.relRow,
                          {
                            backgroundColor:
                              pressed && target ? colors.surfaceSecondary : colors.bg,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.relTitle, { color: target ? colors.accent : colors.text }]}>
                            {c.direction === 'to'
                              ? `${technique.ko} → ${c.name}`
                              : `${c.name} → ${technique.ko}`}
                          </Text>
                          <GlossedText
                            text={c.how}
                            style={[styles.relDesc, { color: colors.textSecondary }]}
                          />
                        </View>
                        {target && <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />}
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {guide && guide.counters.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>되치기</Text>
                  {guide.counters.map((c, i) => {
                    const target = c.byTechniqueId ? byId(c.byTechniqueId) : undefined;
                    return (
                      <Pressable
                        key={`${i}-${c.name}`}
                        disabled={!target}
                        accessibilityRole={target ? 'button' : undefined}
                        accessibilityLabel={target ? `${target.ko} 상세 보기` : undefined}
                        pressRetentionOffset={PRESS_RETENTION_OFFSET}
                        onPress={() => {
                          if (!target) return;
                          void Haptics.selectionAsync();
                          router.push(`/technique/${target.id}`);
                        }}
                        style={({ pressed }) => [
                          styles.relRow,
                          {
                            backgroundColor:
                              pressed && target ? colors.surfaceSecondary : colors.bg,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.relTitle, { color: target ? colors.accent : colors.text }]}>
                            {c.name}
                          </Text>
                          {c.howToAvoid ? (
                            <GlossedText
                              text={c.howToAvoid}
                              style={[styles.relDesc, { color: colors.textSecondary }]}
                            />
                          ) : (
                            <Text
                              style={[styles.relDesc, { color: colors.textTertiary }]}
                              lineBreakStrategyIOS="hangul-word"
                            >
                              피하는 법은 도장에서 사범님께 확인해 보세요.
                            </Text>
                          )}
                        </View>
                        {target && <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />}
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {techFlow && techFlow.totalEdges > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${technique.ko} 연결·되치기 흐름 지도로 보기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push(`/flow/${technique.id}`);
                  }}
                  style={({ pressed }) => [
                    styles.flowMapBtn,
                    {
                      backgroundColor: pressed ? colors.surfaceSecondary : colors.accentSoft,
                    },
                  ]}
                >
                  <View style={styles.flowMapLeft}>
                    <Ionicons name="git-branch-outline" size={16} color={colors.accent} />
                    <Text
                      style={[styles.flowMapText, { color: colors.accent }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      흐름 지도로 보기
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.accent} />
                </Pressable>
              )}
            </CollapsibleSection>
          )}

          {/* 방어 가이드 */}
          {defense &&
            (defense.signals.length > 0 ||
              defense.defenses.length > 0 ||
              defense.safety.ukemiWhen.length > 0) && (
            <CollapsibleSection
              title="상대가 걸 때 방어"
              icon="shield-outline"
              count={defense.defenses.length}
            >
              {defense.signals.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>미리 알아채는 신호</Text>
                  {defense.signals.map((s, i) => (
                    <View key={`${i}-${s.signal}`} style={styles.pairItem}>
                      <GlossedText
                        text={`${s.signal}${s.basis === 'mirrored' ? ' · 사범님 확인 전' : ''}`}
                        style={[styles.pairTitle, { color: colors.text }]}
                      />
                      <GlossedText
                        text={s.detail}
                        style={[styles.relDesc, { color: colors.textSecondary }]}
                      />
                    </View>
                  ))}
                </View>
              )}
              {defense.defenses.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>막고 피하기</Text>
                  {defense.defenses.map((d, i) => (
                    <View key={`${i}-${d.how}`} style={styles.pairItem}>
                      <GlossedText
                        text={`• ${d.how}`}
                        style={[styles.bulletText, { color: colors.text }]}
                      />
                      {d.caution && (
                        <GlossedText
                          text={`주의: ${d.caution}`}
                          style={[styles.relDesc, { color: colors.amber }]}
                        />
                      )}
                    </View>
                  ))}
                </View>
              )}
              {defense.safety.ukemiWhen.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>낙법으로 받을 때</Text>
                  {defense.safety.ukemiWhen.map((line, i) => (
                    <GlossedText
                      key={`ukemi-${i}`}
                      text={`• ${line}`}
                      style={[styles.bulletText, { color: colors.text }]}
                    />
                  ))}
                </View>
              )}
              {defenseSourceList.length > 0 && (
                <View style={styles.sourceWrap}>
                  {defenseSourceList.map((s) =>
                    s.kind !== 'instructor' ? (
                      <Pressable
                        key={s.id}
                        accessibilityRole="link"
                        accessibilityLabel={`${sourceShortName(s)} 출처 열기`}
                        hitSlop={8}
                        pressRetentionOffset={PRESS_RETENTION_OFFSET}
                        onPress={() => void Linking.openURL(s.url)}
                        style={({ pressed }) => [
                          styles.sourceChip,
                          {
                            backgroundColor: colors.bg,
                            opacity: pressed ? 0.72 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.sourceText, { color: colors.accent }]} numberOfLines={1}>
                          {sourceShortName(s)}
                        </Text>
                        <Ionicons name="open-outline" size={12} color={colors.accent} />
                      </Pressable>
                    ) : null,
                  )}
                </View>
              )}
            </CollapsibleSection>
          )}

          {/* 안전 · 참고 출처 */}
          {guide && (
            <CollapsibleSection title="안전 · 참고 출처" icon="document-text-outline" count={sources.length}>
              {guide.safety.forUke.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>받는 쪽 안전</Text>
                  {guide.safety.forUke.map((line, i) => (
                    <GlossedText
                      key={`u-${i}`}
                      text={`• ${line}`}
                      style={[styles.bulletText, { color: colors.text }]}
                    />
                  ))}
                </View>
              )}
              {guide.safety.forTori.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>거는 쪽 안전</Text>
                  {guide.safety.forTori.map((line, i) => (
                    <GlossedText
                      key={`t-${i}`}
                      text={`• ${line}`}
                      style={[styles.bulletText, { color: colors.text }]}
                    />
                  ))}
                </View>
              )}
              {sources.length > 0 && (
                <View style={styles.subGroup}>
                  <Text style={[styles.subLabel, { color: colors.textSecondary }]}>참고 자료</Text>
                  {sources.map((s) => (
                    <Pressable
                      key={s.id}
                      accessibilityRole="link"
                      accessibilityLabel={`${sourceShortName(s)}, ${s.title} 열기`}
                      pressRetentionOffset={PRESS_RETENTION_OFFSET}
                      onPress={() => void Linking.openURL(s.url)}
                      style={({ pressed }) => [
                        styles.sourceRow,
                        {
                          backgroundColor: pressed ? colors.surfaceSecondary : colors.bg,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sourceRowTitle, { color: colors.accent }]} numberOfLines={1}>
                          {sourceShortName(s)}
                        </Text>
                        <Text style={[styles.sourceRowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                          {s.title}
                        </Text>
                      </View>
                      <Ionicons name="open-outline" size={15} color={colors.accent} />
                    </Pressable>
                  ))}
                </View>
              )}
            </CollapsibleSection>
          )}

          {/* 헷갈리는 기술 비교 카드 (혼동 묶음이 있을 때만 맥락 추천 노출) */}
          {confusable && (
            <View
              style={[
                styles.compareCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.compareLabel, { color: colors.accent }]}>
                헷갈리는 기술과 비교
              </Text>
              <Text style={[styles.compareNames, { color: colors.text }]}>
                {orderedFor(confusable, technique.id)
                  .map((tid) => byId(tid)?.ko ?? tid)
                  .join(' · ')}
              </Text>
              {confusable.differences[0] && (
                <Text
                  style={[styles.comparePreview, { color: colors.textSecondary }]}
                  numberOfLines={2}
                  lineBreakStrategyIOS="hangul-word"
                >
                  {hideHanjaInParens(confusable.differences[0].text)}
                </Text>
              )}
              <ScalePressable
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel="헷갈리는 기술과 나란히 비교하기"
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push({
                    pathname: '/compare',
                    params: { ids: orderedFor(confusable, technique.id).join(',') },
                  });
                }}
                contentStyle={[styles.comparePrimaryBtn, { backgroundColor: colors.accent }]}
              >
                <Ionicons name="git-compare-outline" size={17} color={colors.onAccent} />
                <Text
                  style={[styles.comparePrimaryText, { color: colors.onAccent }]}
                  maxFontSizeMultiplier={1.25}
                >
                  나란히 비교하기
                </Text>
              </ScalePressable>
            </View>
          )}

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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  headerIconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroWrap: {
    zIndex: 2,
  },
  videoSwitchWrap: {
    paddingBottom: SPACE.xs,
  },
  noVideoHeader: {
    height: 132,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.sm,
  },
  noVideoKanji: {
    fontSize: 34,
    fontWeight: '800',
  },
  noVideoNote: {
    fontSize: 13,
  },
  scrollBody: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  titleBlock: {
    gap: 6,
    paddingBottom: SPACE.xs,
  },
  badgeLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
  },
  catBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  glanceText: {
    fontSize: 16,
    lineHeight: 24,
    marginTop: 4,
    fontWeight: '500',
  },
  highSafetyCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: SPACE.lg,
    gap: 6,
  },
  highSafetyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  highSafetyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  highSafetyLine: {
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  cardHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  kuzushiBox: {
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    padding: SPACE.md,
    gap: 3,
  },
  kuzushiLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  kuzushiText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  stepList: {
    gap: SPACE.sm,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    gap: SPACE.md,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepBody: {
    flex: 1,
    gap: 3,
  },
  stepHeadLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepHeadText: {
    fontSize: 15,
    fontWeight: '700',
  },
  jumpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  jumpPillText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 22,
  },
  keyPointsBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
    gap: 6,
  },
  subLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  bulletText: {
    fontSize: 14,
    lineHeight: 21,
  },
  pairItem: {
    gap: 3,
  },
  pairTitle: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  pairFix: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  subGroup: {
    gap: 8,
  },
  relRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    gap: SPACE.sm,
  },
  relTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  relDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  flowMapBtn: {
    minHeight: 42,
    paddingHorizontal: SPACE.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  flowMapLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  flowMapText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sourceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
  },
  sourceRowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  sourceRowSub: {
    fontSize: 12,
  },
  compareCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  compareLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  compareNames: {
    fontSize: 17,
    fontWeight: '700',
  },
  comparePreview: {
    fontSize: 14,
    lineHeight: 20,
  },
  comparePrimaryBtn: {
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  comparePrimaryText: {
    fontSize: 15,
    fontWeight: '700',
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
