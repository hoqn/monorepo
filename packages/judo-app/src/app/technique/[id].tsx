import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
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
import {
  formatVideoTime,
  marksFor,
  stepMarkForText,
  youtubeThumbnailUrl,
} from '@/data/video-scenes';
import { flowFor } from '@/lib/flow-graph';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { MAX_NOTE_LENGTH, type PersonalClip, type PracticeStatus } from '@/lib/storage';
import { usePreferences } from '@/context/PreferencesContext';
import { YoutubeVideoPlayer, type YoutubeVideoPlayerHandle } from '@/components/YoutubeVideoPlayer';
import { GlossedText } from '@/components/GlossedText';
import { CollapsibleSection } from '@/components/CollapsibleSection';
import { ScalePressable } from '@/components/ScalePressable';
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

type VideoSource =
  | { kind: 'main' }
  | { kind: 'escape' }
  | { kind: 'clip'; clipId: string };

const PRACTICE_STATUS_OPTIONS: readonly { value: PracticeStatus; label: string }[] = [
  { value: 'studying', label: '보는 중' },
  { value: 'practicing', label: '연습 중' },
  { value: 'ready', label: '실전 가능' },
];

function PersonalClipThumb({ videoId }: { videoId: string }) {
  const colors = useThemeColors();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [videoId]);

  return (
    <View style={[styles.clipThumb, { backgroundColor: colors.mediaBg }]}>
      {!failed ? (
        <Image
          source={{ uri: youtubeThumbnailUrl(videoId) }}
          style={[StyleSheet.absoluteFill, styles.clipThumbCrop]}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Ionicons name="play-circle-outline" size={18} color={colors.textTertiary} />
      )}
    </View>
  );
}

export default function TechniqueDetailScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const headerOffset = insets.top + 52;
  const { height: windowHeight } = useWindowDimensions();
  const {
    recentIds,
    isBookmarked,
    toggleBookmark,
    recordRecent,
    personalById,
    setTechniqueStatus,
    setTechniqueNote,
    removePersonalClip,
  } = usePreferences();
  const recentIdsRef = useRef(recentIds);
  recentIdsRef.current = recentIds;
  const playerRef = useRef<YoutubeVideoPlayerHandle>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bookmarkScale = useRef(new Animated.Value(1)).current;

  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const defense = id ? defenseFor(id) : undefined;
  const confusable = id ? confusableOf(id) : undefined;
  const techFlow = useMemo(() => (id ? flowFor(id) : null), [id]);
  const gokyoLabel = id ? gokyoLabelFor(id) : undefined;
  const personal = id ? personalById(id) : undefined;
  const personalClips = useMemo(() => personal?.clips ?? [], [personal?.clips]);

  const [videoSource, setVideoSource] = useState<VideoSource>({ kind: 'main' });
  // P1-5: iPhone SE 등 세로 700pt 미만 화면은 고정 플레이어가 본문을 ~200pt로 압박하므로
  // 기본을 '고정 해제'로 시작한다. 사용자는 언제든 고정 버튼으로 다시 고정할 수 있다.
  const [isVideoPinned, setIsVideoPinned] = useState(() => windowHeight >= 700);
  const [showHeaderTitle, setShowHeaderTitle] = useState(false);
  const showHeaderRef = useRef(false);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  // P0-2: 인라인 메모 편집 시 패널을 키보드 위로 끌어올리기 위한 레이아웃 측정값
  const scrollBodyYRef = useRef(0);
  const personalPanelYRef = useRef(0);
  const noteScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 편집 진입 직전 스크롤 위치. 편집 종료 시 복원해 고정 플레이어가 즉시 다시 붙도록 한다.
  const scrollYRef = useRef(0);
  const preEditScrollYRef = useRef(0);

  useEffect(
    () => () => {
      if (noteScrollTimerRef.current) clearTimeout(noteScrollTimerRef.current);
    },
    [],
  );

  const scrollNotePanelIntoView = () => {
    if (noteScrollTimerRef.current) clearTimeout(noteScrollTimerRef.current);
    // 고정 플레이어 해제(stickyHeaderIndices 변경) 후 레이아웃이 안정된 뒤 스크롤한다.
    noteScrollTimerRef.current = setTimeout(() => {
      noteScrollTimerRef.current = null;
      const panelY = scrollBodyYRef.current + personalPanelYRef.current;
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, panelY - headerOffset - SPACE.sm),
        animated: !reducedMotion,
      });
    }, 80);
  };

  useEffect(() => {
    // '최근 본' 레일에서 이미 목록에 있는 항목을 열 때는 순서를 0번으로 끌어올리지 않아
    // AppleZoom 진입·복귀 시 카드의 공간 일관성(원래 위치)을 유지한다.
    if (technique) {
      const keepRecentPosition = from === 'recent' && recentIdsRef.current.includes(technique.id);
      if (!keepRecentPosition) {
        recordRecent(technique.id);
      }
    }
    setVideoSource({ kind: 'main' });
    setEditingNote(false);
    setNoteDraft('');
    showHeaderRef.current = false;
    setShowHeaderTitle(false);
  }, [technique, from, recordRecent]);

  const activeClip = useMemo<PersonalClip | undefined>(
    () =>
      videoSource.kind === 'clip'
        ? personalClips.find((c) => c.id === videoSource.clipId)
        : undefined,
    [videoSource, personalClips],
  );

  useEffect(() => {
    if (videoSource.kind === 'clip' && !activeClip) {
      setVideoSource({ kind: 'main' });
    }
  }, [videoSource, activeClip]);

  const activeVideoId =
    videoSource.kind === 'clip' && activeClip
      ? activeClip.videoId
      : videoSource.kind === 'escape' && technique?.escapeVideoId
        ? technique.escapeVideoId
        : technique?.videoId;

  const activeStartOverride =
    videoSource.kind === 'clip' && activeClip ? activeClip.startSec : undefined;

  const activeMarks = useMemo(
    () =>
      activeVideoId && videoSource.kind !== 'clip'
        ? marksFor(activeVideoId)
        : { steps: [], scenes: [] },
    [activeVideoId, videoSource.kind],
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
    if (videoSource.kind !== 'main') return steps.map(() => undefined);
    const used = new Set<string>();
    return steps.map((stepText) => {
      const mark = stepMarkForText(activeMarks.steps, stepText);
      if (!mark) return undefined;
      const key = `${mark.label}@${mark.at}`;
      if (used.has(key)) return undefined;
      used.add(key);
      return mark;
    });
  }, [videoSource.kind, steps, activeMarks.steps]);

  if (!technique) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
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
  const kickerSuffix = [gokyoLabel, technique.isCore ? '입문 핵심' : null]
    .filter(Boolean)
    .join(' · ');

  const handleComparePress = () => {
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
    scrollYRef.current = e.nativeEvent.contentOffset.y;
    const next = e.nativeEvent.contentOffset.y > 96;
    if (next !== showHeaderRef.current) {
      showHeaderRef.current = next;
      setShowHeaderTitle(next);
    }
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

  const handleStartEditNote = () => {
    setNoteDraft(personal?.note ?? '');
    preEditScrollYRef.current = scrollYRef.current;
    setEditingNote(true);
    scrollNotePanelIntoView();
  };

  // 편집 종료 시 stickyHeaderIndices가 [0]으로 돌아와도 iOS는 다음 스크롤 전까지 플레이어를
  // 다시 붙이지 않는다. 레이아웃이 안정된 뒤 편집 전 위치로 스크롤해 즉시 재고정한다.
  const closeNoteEditor = () => {
    Keyboard.dismiss();
    setEditingNote(false);
    if (!isVideoPinned) return;
    if (noteScrollTimerRef.current) clearTimeout(noteScrollTimerRef.current);
    noteScrollTimerRef.current = setTimeout(() => {
      noteScrollTimerRef.current = null;
      const target = preEditScrollYRef.current;
      const scroller = scrollViewRef.current;
      if (!scroller) return;
      if (Math.abs(scrollYRef.current - target) < 1) {
        // 같은 위치면 스크롤 이벤트가 생기지 않으므로 1pt 이동 후 되돌려 재고정을 유도한다.
        scroller.scrollTo({ y: target + 1, animated: false });
      }
      scroller.scrollTo({ y: target, animated: !reducedMotion });
    }, 80);
  };

  const handleSaveNote = () => {
    void Haptics.selectionAsync();
    setTechniqueNote(technique.id, noteDraft);
    closeNoteEditor();
  };

  const handleSelectVideoSource = (next: VideoSource) => {
    void Haptics.selectionAsync();
    setVideoSource(next);
    if (!isVideoPinned) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleConfirmDeleteClip = (clip: PersonalClip) => {
    Alert.alert(
      '참고 영상 삭제',
      `「${clip.title}」 영상을 내 목록에서 지울까요?`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () => {
            removePersonalClip(technique.id, clip.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ],
    );
  };

  const showSourceSwitcher = Boolean(technique.escapeVideoId || personalClips.length > 0);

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
                hitSlop={10}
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
                hitSlop={10}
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
        style={[styles.container, { backgroundColor: canvas }]}
        contentContainerStyle={styles.scrollContent}
        stickyHeaderIndices={isVideoPinned && !editingNote ? [0] : []}
        scrollEventThrottle={64}
        onScroll={handleScroll}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* 상단 고정 영상 영역 (AppleZoom 전환 타깃, YouTube RMF 100% 유지) */}
        <View
          style={[
            styles.heroWrap,
            { backgroundColor: canvas, paddingTop: headerOffset },
          ]}
        >
          <Link.AppleZoomTarget>
            <View collapsable={false}>
              {activeVideoId ? (
                <YoutubeVideoPlayer
                  ref={playerRef}
                  videoId={activeVideoId}
                  marks={activeMarks}
                  badgeLabel={activeClip?.title}
                  startAtOverride={activeStartOverride}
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

        {/* 오픈 에디토리얼 본문 */}
        <View
          style={styles.scrollBody}
          onLayout={(e: LayoutChangeEvent) => {
            scrollBodyYRef.current = e.nativeEvent.layout.y;
          }}
        >
          {/* 통합 영상 소스 스위처 (강도관 시연 · 탈출법 · 내 참고 영상 · + 영상) */}
          {showSourceSwitcher && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sourceBar}
              style={styles.sourceBarWrap}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: videoSource.kind === 'main' }}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => handleSelectVideoSource({ kind: 'main' })}
                style={({ pressed }) => [
                  styles.sourcePill,
                  {
                    backgroundColor:
                      videoSource.kind === 'main' ? colors.accent : colors.surfaceSecondary,
                    opacity: pressed ? 0.74 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sourcePillText,
                    {
                      color:
                        videoSource.kind === 'main' ? colors.onAccent : colors.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  강도관 시연
                </Text>
              </Pressable>

              {technique.escapeVideoId && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: videoSource.kind === 'escape' }}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => handleSelectVideoSource({ kind: 'escape' })}
                  style={({ pressed }) => [
                    styles.sourcePill,
                    {
                      backgroundColor:
                        videoSource.kind === 'escape' ? colors.accent : colors.surfaceSecondary,
                      opacity: pressed ? 0.74 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sourcePillText,
                      {
                        color:
                          videoSource.kind === 'escape' ? colors.onAccent : colors.textSecondary,
                      },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    탈출법
                  </Text>
                </Pressable>
              )}

              {personalClips.map((clip) => {
                const active = videoSource.kind === 'clip' && videoSource.clipId === clip.id;
                return (
                  <Pressable
                    key={clip.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => handleSelectVideoSource({ kind: 'clip', clipId: clip.id })}
                    style={({ pressed }) => [
                      styles.sourcePill,
                      styles.sourceClipPill,
                      {
                        backgroundColor: active ? colors.accent : colors.surfaceSecondary,
                        opacity: pressed ? 0.74 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourcePillText,
                        { color: active ? colors.onAccent : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {clip.title}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="참고 영상 추가"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() =>
                  router.push({ pathname: '/clip-modal', params: { techniqueId: technique.id } })
                }
                style={({ pressed }) => [
                  styles.sourcePill,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text
                  style={[styles.sourcePillText, { color: colors.accent }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  + 영상
                </Text>
              </Pressable>
            </ScrollView>
          )}

          {/* 기술 머리말: 단일 타이포그래피 키커 + 시합 금지(기능성 안전 배지만 유지) */}
          <View style={styles.titleBlock}>
            <View style={styles.kickerRow}>
              <Text style={[styles.kickerCat, { color: tint.fg }]}>
                {CATEGORY_LABEL[technique.category]}
              </Text>
              {kickerSuffix.length > 0 && (
                <Text style={[styles.kickerMeta, { color: colors.textSecondary }]}>
                  · {kickerSuffix}
                </Text>
              )}
              {technique.isForbidden && (
                <View style={[styles.dangerBadge, { backgroundColor: colors.dangerSoft }]}>
                  <Text
                    style={[styles.dangerBadgeText, { color: colors.danger }]}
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
              <View style={[styles.noticeRule, { borderLeftColor: colors.amber }]}>
                <Text
                  style={[styles.noticeText, { color: colors.textSecondary }]}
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

          {/* 안전 주의 배너 (high 등급일 때 최상단 노출 — 필수 안전 경고) */}
          {guide?.safety.level === 'high' && (
            <View
              style={[
                styles.highSafetyCard,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
            >
              <View style={styles.highSafetyHeader}>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Ionicons name="shield-checkmark-outline" size={17} color={colors.danger} />
                </View>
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

          {/* 내 노트 · 연습 상태 · 참고 영상 (플랫 surfaceSecondary 패널) */}
          <View
            style={[styles.personalPanel, { backgroundColor: colors.surfaceSecondary }]}
            onLayout={(e: LayoutChangeEvent) => {
              personalPanelYRef.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.personalHeader}>
              <Text style={[styles.personalLabel, { color: colors.textSecondary }]}>내 노트</Text>
              {personal?.status && (
                <Text style={[styles.personalStatusMeta, { color: colors.textTertiary }]}>
                  {PRACTICE_STATUS_OPTIONS.find((o) => o.value === personal.status)?.label}
                </Text>
              )}
            </View>

            {/* 3단계 연습 상태 필 */}
            <View style={styles.statusRow}>
              {PRACTICE_STATUS_OPTIONS.map((opt) => {
                const active = personal?.status === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTechniqueStatus(technique.id, opt.value);
                    }}
                    style={({ pressed }) => [
                      styles.statusPill,
                      {
                        backgroundColor: active ? colors.accent : canvas,
                        opacity: pressed ? 0.76 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: active ? colors.onAccent : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 인라인 포인트 메모 */}
            {editingNote ? (
              <View style={styles.noteEditWrap}>
                <TextInput
                  value={noteDraft}
                  onChangeText={setNoteDraft}
                  placeholder="예: 오른발 먼저 깊게, 팔꿈치 들지 말기"
                  placeholderTextColor={colors.textTertiary}
                  style={[styles.noteInput, { backgroundColor: canvas, color: colors.text }]}
                  maxLength={MAX_NOTE_LENGTH}
                  multiline
                  textAlignVertical="top"
                  autoFocus
                  onFocus={scrollNotePanelIntoView}
                />
                <View style={styles.noteEditFooter}>
                  <Text style={[styles.noteCounter, { color: colors.textTertiary }]}>
                    {noteDraft.trim().length}/{MAX_NOTE_LENGTH}
                  </Text>
                  <View style={styles.noteEditBtns}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="메모 편집 취소"
                      hitSlop={6}
                      onPress={closeNoteEditor}
                      style={({ pressed }) => [styles.noteActionBtn, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Text style={[styles.noteCancelText, { color: colors.textSecondary }]}>
                        취소
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="메모 저장"
                      hitSlop={6}
                      onPress={handleSaveNote}
                      style={({ pressed }) => [
                        styles.noteSaveBtn,
                        { backgroundColor: colors.accent, opacity: pressed ? 0.78 : 1 },
                      ]}
                    >
                      <Text style={[styles.noteSaveText, { color: colors.onAccent }]}>저장</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : personal?.note ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="내 포인트 메모 편집"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={handleStartEditNote}
                style={({ pressed }) => [
                  styles.noteDisplay,
                  { backgroundColor: canvas, opacity: pressed ? 0.76 : 1 },
                ]}
              >
                <Text
                  style={[styles.noteDisplayText, { color: colors.text }]}
                  lineBreakStrategyIOS="hangul-word"
                >
                  {personal.note}
                </Text>
                <Text style={[styles.noteEditHint, { color: colors.textTertiary }]}>편집</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="내 포인트 메모 추가"
                hitSlop={8}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={handleStartEditNote}
                style={({ pressed }) => [
                  styles.noteAddRow,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Ionicons name="create-outline" size={15} color={colors.textSecondary} />
                <Text style={[styles.noteAddText, { color: colors.textSecondary }]}>
                  + 내 포인트 메모 추가
                </Text>
              </Pressable>
            )}

            {/* 저장한 참고 영상 목록 + 추가 진입 */}
            <View style={[styles.clipsSection, { borderTopColor: colors.border }]}>
              <View style={styles.clipsHeader}>
                <Text style={[styles.personalLabel, { color: colors.textSecondary }]}>
                  참고 영상{personalClips.length > 0 ? ` (${personalClips.length})` : ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="참고 영상 추가"
                  hitSlop={12}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() =>
                    router.push({ pathname: '/clip-modal', params: { techniqueId: technique.id } })
                  }
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={[styles.clipAddLink, { color: colors.accent }]}>
                    + 참고 영상 추가
                  </Text>
                </Pressable>
              </View>

              {personalClips.length > 0 && (
                <View style={styles.clipList}>
                  {personalClips.map((clip) => {
                    const isPlayingClip =
                      videoSource.kind === 'clip' && videoSource.clipId === clip.id;
                    return (
                      <View
                        key={clip.id}
                        style={[styles.clipRow, { backgroundColor: canvas }]}
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${clip.title}, ${formatVideoTime(clip.startSec).replace(/\.0$/, '')}부터 재생`}
                          pressRetentionOffset={PRESS_RETENTION_OFFSET}
                          onPress={() =>
                            handleSelectVideoSource({ kind: 'clip', clipId: clip.id })
                          }
                          style={({ pressed }) => [
                            styles.clipRowMain,
                            { opacity: pressed ? 0.72 : 1 },
                          ]}
                        >
                          <PersonalClipThumb videoId={clip.videoId} />
                          <View style={styles.clipMeta}>
                            <View style={styles.clipTitleLine}>
                              <Text
                                style={[styles.clipTitle, { color: colors.text }]}
                                numberOfLines={1}
                              >
                                {clip.title}
                              </Text>
                              {isPlayingClip && (
                                <Text
                                  style={[styles.clipPlayingTag, { color: colors.accent }]}
                                  maxFontSizeMultiplier={1.15}
                                >
                                  재생 중
                                </Text>
                              )}
                            </View>
                            <Text
                              style={[styles.clipSub, { color: colors.textSecondary }]}
                              numberOfLines={1}
                            >
                              {formatVideoTime(clip.startSec).replace(/\.0$/, '')}
                              {clip.note ? ` · ${clip.note}` : ''}
                            </Text>
                          </View>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`${clip.title} 삭제`}
                          hitSlop={8}
                          onPress={() => handleConfirmDeleteClip(clip)}
                          style={({ pressed }) => [
                            styles.clipDeleteBtn,
                            { opacity: pressed ? 0.55 : 1 },
                          ]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.textTertiary} />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* 핵심 단계 (오픈 에디토리얼 01/02/03 + 헤어라인) */}
          <View style={[styles.stepsSection, { borderTopColor: colors.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {steps.length > 0 ? '들어가는 법' : '기술 설명'}
              </Text>
              {activeMarks.steps.length > 0 && videoSource.kind === 'main' && (
                <Text style={[styles.sectionHint, { color: colors.textTertiary }]}>
                  단계를 누르면 영상 이동
                </Text>
              )}
            </View>

            {guide?.entry.kuzushi && (
              <View style={[styles.kuzushiRule, { borderLeftColor: colors.accent }]}>
                <Text style={[styles.kuzushiLabel, { color: colors.textSecondary }]}>
                  무너뜨리기
                </Text>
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
                        idx < steps.length - 1 && {
                          borderBottomColor: colors.border,
                          borderBottomWidth: StyleSheet.hairlineWidth,
                        },
                        {
                          backgroundColor: pressed && mark ? colors.surfaceSecondary : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.stepNum,
                          { color: mark ? colors.amber : colors.textTertiary },
                        ]}
                        maxFontSizeMultiplier={1.15}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </Text>
                      <View style={styles.stepBody}>
                        {(head || markTime) && (
                          <View style={styles.stepHeadLine}>
                            {head && (
                              <GlossedText
                                text={head}
                                style={[styles.stepHeadText, { color: colors.text }]}
                              />
                            )}
                            {markTime && (
                              <View style={styles.jumpInline}>
                                <Ionicons name="play" size={9} color={colors.amber} />
                                <Text
                                  style={[styles.jumpInlineText, { color: colors.amber }]}
                                  maxFontSizeMultiplier={1.15}
                                >
                                  {markTime}
                                </Text>
                              </View>
                            )}
                          </View>
                        )}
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

          {/* 점진적 공개 아코디언 그룹 */}
          <View>
            {/* 흔한 실수 */}
            {((guide && guide.mistakes.length > 0) || technique.mistakes.length > 0) && (
              <CollapsibleSection
                title="흔한 실수"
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
                count={techFlow && techFlow.totalEdges > 0 ? techFlow.totalEdges : relationCount}
              >
                {guide && guide.combinations.length > 0 && (
                  <View style={styles.subGroup}>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                      이어지는 기술
                    </Text>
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
                            router.push(`/technique/${target.id}`);
                          }}
                          style={({ pressed }) => [
                            styles.relRow,
                            i < guide.combinations.length - 1 && {
                              borderBottomColor: colors.border,
                              borderBottomWidth: StyleSheet.hairlineWidth,
                            },
                            {
                              backgroundColor:
                                pressed && target ? colors.surfaceSecondary : 'transparent',
                            },
                          ]}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              style={[
                                styles.relTitle,
                                { color: target ? colors.accent : colors.text },
                              ]}
                            >
                              {c.direction === 'to'
                                ? `${technique.ko} → ${c.name}`
                                : `${c.name} → ${technique.ko}`}
                            </Text>
                            <GlossedText
                              text={c.how}
                              style={[styles.relDesc, { color: colors.textSecondary }]}
                            />
                          </View>
                          {target && (
                            <Ionicons
                              name="chevron-forward"
                              size={15}
                              color={colors.textTertiary}
                            />
                          )}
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
                            router.push(`/technique/${target.id}`);
                          }}
                          style={({ pressed }) => [
                            styles.relRow,
                            i < guide.counters.length - 1 && {
                              borderBottomColor: colors.border,
                              borderBottomWidth: StyleSheet.hairlineWidth,
                            },
                            {
                              backgroundColor:
                                pressed && target ? colors.surfaceSecondary : 'transparent',
                            },
                          ]}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              style={[
                                styles.relTitle,
                                { color: target ? colors.accent : colors.text },
                              ]}
                            >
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
                          {target && (
                            <Ionicons
                              name="chevron-forward"
                              size={15}
                              color={colors.textTertiary}
                            />
                          )}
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
                    onPress={() => router.push(`/flow/${technique.id}`)}
                    style={({ pressed }) => [
                      styles.flowLinkRow,
                      { opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Text
                      style={[styles.flowLinkText, { color: colors.accent }]}
                      maxFontSizeMultiplier={1.2}
                    >
                      흐름 지도로 보기
                    </Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.accent} />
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
                  count={defense.defenses.length}
                >
                  {defense.signals.length > 0 && (
                    <View style={styles.subGroup}>
                      <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                        미리 알아채는 신호
                      </Text>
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
                      <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                        막고 피하기
                      </Text>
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
                      <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                        낙법으로 받을 때
                      </Text>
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
                              styles.sourceInline,
                              { opacity: pressed ? 0.6 : 1 },
                            ]}
                          >
                            <Text style={[styles.sourceText, { color: colors.textSecondary }]} numberOfLines={1}>
                              {sourceShortName(s)}
                            </Text>
                            <Ionicons name="open-outline" size={12} color={colors.textTertiary} />
                          </Pressable>
                        ) : null,
                      )}
                    </View>
                  )}
                </CollapsibleSection>
              )}

            {/* 안전 · 참고 출처 */}
            {guide && (
              <CollapsibleSection title="안전 · 참고 출처" count={sources.length}>
                {guide.safety.forUke.length > 0 && (
                  <View style={styles.subGroup}>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                      받는 쪽 안전
                    </Text>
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
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                      거는 쪽 안전
                    </Text>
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
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
                      참고 자료
                    </Text>
                    {sources.map((s, idx) => (
                      <Pressable
                        key={s.id}
                        accessibilityRole="link"
                        accessibilityLabel={`${sourceShortName(s)}, ${s.title} 열기`}
                        pressRetentionOffset={PRESS_RETENTION_OFFSET}
                        onPress={() => void Linking.openURL(s.url)}
                        style={({ pressed }) => [
                          styles.sourceRow,
                          idx < sources.length - 1 && {
                            borderBottomColor: colors.border,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                          },
                          {
                            backgroundColor: pressed ? colors.surfaceSecondary : 'transparent',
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
                        <Ionicons name="open-outline" size={14} color={colors.textTertiary} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </CollapsibleSection>
            )}
          </View>

          {/* 헷갈리는 기술 비교 (오픈 헤어라인 블록) */}
          {confusable && (
            <View style={[styles.compareBlock, { borderTopColor: colors.border }]}>
              <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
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
                onPress={() =>
                  router.push({
                    pathname: '/compare',
                    params: { ids: orderedFor(confusable, technique.id).join(',') },
                  })
                }
                contentStyle={[styles.comparePrimaryBtn, { backgroundColor: colors.accent }]}
              >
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
    paddingBottom: 48,
  },
  heroWrap: {
    zIndex: 2,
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
    gap: SPACE.xl,
  },
  sourceBarWrap: {
    marginHorizontal: -SPACE.lg,
    marginTop: -SPACE.xs,
  },
  sourceBar: {
    paddingHorizontal: SPACE.lg,
    gap: 8,
  },
  sourcePill: {
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceClipPill: {
    maxWidth: 152,
  },
  sourcePillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  personalPanel: {
    borderRadius: 14,
    borderCurve: 'continuous',
    padding: SPACE.md + 2,
    gap: SPACE.md,
  },
  personalHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  personalLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.1,
    fontVariant: ['tabular-nums'],
  },
  personalStatusMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusPill: {
    flex: 1,
    minHeight: 34,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  noteAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingVertical: 4,
  },
  noteAddText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  noteDisplay: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: SPACE.md,
  },
  noteDisplayText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  noteEditHint: {
    fontSize: 12,
    fontWeight: '600',
    paddingTop: 1,
  },
  noteEditWrap: {
    gap: SPACE.sm,
  },
  noteInput: {
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: SPACE.md,
    minHeight: 76,
    maxHeight: 120,
    fontSize: 14,
    lineHeight: 20,
  },
  noteEditFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  noteCounter: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  noteEditBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  noteActionBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  noteCancelText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  noteSaveBtn: {
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteSaveText: {
    fontSize: 13,
    fontWeight: '700',
  },
  clipsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
    gap: SPACE.sm + 2,
  },
  clipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clipAddLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  clipList: {
    gap: SPACE.sm,
  },
  clipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: SPACE.sm,
    gap: SPACE.xs,
  },
  clipRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm + 2,
  },
  clipThumb: {
    width: 64,
    height: 40,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipThumbCrop: {
    transform: [{ scale: 1.28 }],
  },
  clipMeta: {
    flex: 1,
    gap: 2,
  },
  clipTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clipTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  clipPlayingTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  clipSub: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  clipDeleteBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: 6,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  kickerCat: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  kickerMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  dangerBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
  },
  dangerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  noticeRule: {
    borderLeftWidth: 2,
    paddingLeft: SPACE.md,
    marginTop: 6,
  },
  noticeText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  glanceText: {
    fontSize: 16,
    lineHeight: 24,
    marginTop: 6,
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
  stepsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.lg,
    gap: SPACE.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  kuzushiRule: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md,
    paddingVertical: 2,
    gap: 3,
  },
  kuzushiLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  kuzushiText: {
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '500',
  },
  stepList: {
    gap: 0,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
  },
  stepNum: {
    width: 24,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingTop: 2,
  },
  stepBody: {
    flex: 1,
    gap: 4,
  },
  stepHeadLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  stepHeadText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  jumpInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  jumpInlineText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepDesc: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 23,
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
    fontSize: 14.5,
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
    paddingVertical: SPACE.sm + 2,
    gap: SPACE.sm,
  },
  relTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  relDesc: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  flowLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: SPACE.xs,
  },
  flowLinkText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sourceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.md,
    paddingTop: SPACE.xs,
  },
  sourceInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  sourceText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingVertical: SPACE.sm + 2,
  },
  sourceRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  sourceRowSub: {
    fontSize: 12.5,
  },
  compareBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.lg,
    gap: SPACE.sm,
  },
  compareNames: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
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
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingTop: SPACE.sm,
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
