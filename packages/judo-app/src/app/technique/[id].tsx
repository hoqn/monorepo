import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Link, Stack, router, useIsFocused, useLocalSearchParams, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { collectSources, guideFor, guideSourceIds } from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import { confusableOf, orderedFor } from '@/data/confusables';
import {
  formatVideoTime,
  marksFor,
  stepMarkForText,
  youtubeThumbnailUrl,
} from '@/data/video-scenes';
import { glanceFromTechnique } from '@/lib/glance';
import { safetyCardModel } from '@/lib/safety-card';
import { formatShortMonthDay, techniqueLogStats, toDateKey } from '@/lib/training-logs';
import { useNowPlaying, usePreferences } from '@/context/PreferencesContext';
import { playlistNeighbors } from '@/lib/playlists';
import { YoutubeVideoPlayer, type YoutubeVideoPlayerHandle } from '@/components/YoutubeVideoPlayer';
import { GlossedText } from '@/components/GlossedText';
import { ScalePressable } from '@/components/ScalePressable';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EASE_OUT, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

type VideoSource = 'main' | 'escape';
type DetailTab = 'steps' | 'tips' | 'links';

/** 연결 카드의 64×40 정지 썸네일 (활성 플레이어가 아니므로 가운데 확대 크롭) */
function LinkThumb({ technique }: { technique: Technique }) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [technique.videoId]);

  return (
    <View style={[styles.linkThumb, { backgroundColor: tint.bg }]}>
      {technique.videoId && !failed ? (
        <Image
          source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
          style={[StyleSheet.absoluteFill, styles.linkThumbCrop]}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.linkThumbKanji, { color: tint.fg }]}>{technique.kanji}</Text>
      )}
    </View>
  );
}

export default function TechniqueDetailScreen() {
  return <TechniqueDetailView />;
}

/**
 * 기술 상세 본문. 홈 썸네일에서는 `technique/[id]` 푸시(AppleZoom)로,
 * 미니 플레이어에서는 `player/[id]` 모달(`modalPresentation`)로 아래에서 올라와 띄운다.
 */
export function TechniqueDetailView({
  modalPresentation = false,
}: {
  modalPresentation?: boolean;
}) {
  const { id, from, playlistId, resumeSec } = useLocalSearchParams<{
    id: string;
    from?: string;
    playlistId?: string;
    resumeSec?: string;
  }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  // 모달은 불투명 네이티브 헤더 아래에 본문을 놓으므로 위 여백을 더하지 않는다.
  const headerOffset = modalPresentation ? 0 : insets.top + 52;
  const {
    recentIds,
    isBookmarked,
    toggleBookmark,
    recordRecent,
    playlistById,
    playlists,
    trainingLogs,
    toggleTechniqueToday,
  } = usePreferences();
  const { setNowPlaying, updateNowPlayingPosition } = useNowPlaying();
  const isFocused = useIsFocused();
  const recentIdsRef = useRef(recentIds);
  recentIdsRef.current = recentIds;
  const playerRef = useRef<YoutubeVideoPlayerHandle>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bookmarkScale = useRef(new Animated.Value(1)).current;
  // 제자리 트랙 전환 때 레일 아래 본문을 살짝 흐렸다 되살려 한 프레임 끊김을 감춘다.
  const contentFade = useRef(new Animated.Value(1)).current;

  // 연결 세트 트랙은 화면 전환 없이 이 화면 안에서 바꾼다 (route 파라미터는 첫 진입값).
  const [activeTechId, setActiveTechId] = useState<string | undefined>(id);
  useEffect(() => {
    setActiveTechId(id);
  }, [id]);

  const technique = activeTechId ? byId(activeTechId) : undefined;
  const guide = activeTechId ? guideFor(activeTechId) : undefined;
  const defense = activeTechId ? defenseFor(activeTechId) : undefined;
  const confusable = activeTechId ? confusableOf(activeTechId) : undefined;
  const railRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const railPillX = useRef<Record<string, number>>({});
  const railInitialScrolled = useRef(false);

  // 미니 플레이어에서 돌아올 때의 이어보기 시각 (탈출법으로 바꾸면 버린다)
  const initialResumeSec = useMemo(() => {
    const parsed = typeof resumeSec === 'string' ? Number(resumeSec) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  }, [resumeSec]);

  const [videoSource, setVideoSource] = useState<VideoSource>('main');
  const [currentPlaySec, setCurrentPlaySec] = useState(initialResumeSec);
  const [resumeAt, setResumeAt] = useState(initialResumeSec);
  const [tab, setTab] = useState<DetailTab>('steps');
  const [showHeaderTitle, setShowHeaderTitle] = useState(false);
  const showHeaderRef = useRef(false);

  useEffect(() => {
    // '최근 본' 그리드에서 이미 목록에 있는 항목을 열 때는 순서를 0번으로 끌어올리지 않아
    // AppleZoom 진입·복귀 시 타일의 공간 일관성(원래 위치)을 유지한다.
    if (technique) {
      const keepRecentPosition = from === 'recent' && recentIdsRef.current.includes(technique.id);
      if (!keepRecentPosition) {
        recordRecent(technique.id);
      }
    }
    setVideoSource('main');
    setTab('steps');
    showHeaderRef.current = false;
    setShowHeaderTitle(false);
  }, [technique, from, recordRecent]);

  // 연결 세트로 열었을 때만 (세트 안에 이 기술이 있어야 큐 막대를 띄운다)
  const activePlaylist = useMemo(() => {
    if (!playlistId || !technique) return undefined;
    const p = playlistById(playlistId);
    return p && p.techniqueIds.includes(technique.id) ? p : undefined;
  }, [playlistId, playlistById, technique]);
  const queue = useMemo(
    () => (technique ? playlistNeighbors(activePlaylist, technique.id) : { index: -1 }),
    [activePlaylist, technique],
  );
  const nextTechnique = queue.nextId ? byId(queue.nextId) : undefined;
  const playlistTechs = useMemo(
    () =>
      (activePlaylist?.techniqueIds ?? [])
        .map((tid) => byId(tid))
        .filter((t): t is Technique => t !== undefined),
    [activePlaylist],
  );
  const activeIdx = technique ? playlistTechs.findIndex((t) => t.id === technique.id) : -1;
  const inPlaylist = Boolean(activePlaylist) && activeIdx >= 0;

  // 활성 트랙 칩이 레일 안에서 편하게 보이도록 (왼쪽에 이전 칩이 살짝 보이게) 따라 스크롤
  useEffect(() => {
    if (!inPlaylist || !activeTechId) return;
    const x = railPillX.current[activeTechId];
    if (x === undefined) return;
    railRef.current?.scrollTo({ x: Math.max(0, x - SPACE.lg - 48), animated: !reducedMotion });
  }, [inPlaylist, activeTechId, activeIdx, reducedMotion]);
  const inAnyPlaylist = Boolean(
    technique && playlists.some((p) => p.techniqueIds.includes(technique.id)),
  );

  // 미니 플레이어용 세션: 화면이 포커스를 얻을 때마다 「지금 보던 기술」로 등록한다.
  const positionRef = useRef(initialResumeSec);
  const videoSourceRef = useRef<VideoSource>('main');
  videoSourceRef.current = videoSource;
  const activePlaylistId = activePlaylist?.id;
  useEffect(() => {
    if (!technique || !isFocused) return;
    setNowPlaying({
      techniqueId: technique.id,
      positionSec: positionRef.current,
      videoSource: videoSourceRef.current,
      ...(activePlaylistId ? { playlistId: activePlaylistId } : {}),
    });
  }, [technique, isFocused, activePlaylistId, setNowPlaying]);

  const handleTimeChange = useCallback(
    (sec: number) => {
      setCurrentPlaySec(sec);
      positionRef.current = sec;
      if (technique) updateNowPlayingPosition(technique.id, sec, videoSourceRef.current);
    },
    [technique, updateNowPlayingPosition],
  );

  const activeVideoId =
    videoSource === 'escape' && technique?.escapeVideoId
      ? technique.escapeVideoId
      : technique?.videoId;

  const activeMarks = useMemo(
    () => (activeVideoId ? marksFor(activeVideoId) : { steps: [], scenes: [] }),
    [activeVideoId],
  );

  const defenseSourceList = useMemo(() => {
    if (!defense) return [];
    const ids = [
      ...defense.signals.flatMap((x) => x.sourceIds),
      ...defense.defenses.flatMap((x) => x.sourceIds),
      ...(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
    ];
    return defenseSources(ids).filter((s) => s.kind !== 'instructor');
  }, [defense]);

  const guideSourceList = useMemo(
    () => (guide ? collectSources(guideSourceIds(guide)).filter((s) => s.kind !== 'instructor') : []),
    [guide],
  );

  const steps = useMemo(
    () => guide?.entry.steps ?? technique?.steps ?? [],
    [guide, technique],
  );

  const stepMarks = useMemo(() => {
    if (videoSource !== 'main') return steps.map(() => undefined);
    const used = new Set<string>();
    return steps.map((stepText) => {
      const mark = stepMarkForText(activeMarks.steps, stepText);
      if (!mark) return undefined;
      const key = `${mark.label}@${mark.at}`;
      if (used.has(key)) return undefined;
      used.add(key);
      return mark;
    });
  }, [videoSource, steps, activeMarks.steps]);

  // 재생 위치에 맞는 단계 카드 (해당 표시 시각 이상, 다음 표시 시각 미만)
  const activeStepIdx = useMemo(() => {
    if (videoSource !== 'main') return -1;
    const marked = stepMarks
      .map((m, idx) => (m ? { idx, at: m.at } : null))
      .filter((x): x is { idx: number; at: number } => x !== null)
      .sort((a, b) => a.at - b.at);
    let active = -1;
    for (const m of marked) {
      if (currentPlaySec + 0.05 >= m.at) active = m.idx;
    }
    return active;
  }, [videoSource, stepMarks, currentPlaySec]);

  const mistakeCount = guide ? guide.mistakes.length : (technique?.mistakes.length ?? 0);
  const hasDefense = Boolean(
    defense &&
      (defense.signals.length > 0 ||
        defense.defenses.length > 0 ||
        defense.safety.ukemiWhen.length > 0),
  );
  const combinations = guide?.combinations ?? [];
  const counters = guide?.counters ?? [];
  const hasTips = mistakeCount > 0 || hasDefense;
  const hasLinks = combinations.length > 0 || counters.length > 0 || Boolean(confusable);

  const tabOptions = useMemo(() => {
    const opts: { value: DetailTab; label: string }[] = [{ value: 'steps', label: '동작' }];
    if (hasTips) opts.push({ value: 'tips', label: '실수·방어' });
    if (hasLinks) opts.push({ value: 'links', label: '연결' });
    return opts;
  }, [hasTips, hasLinks]);

  const effectiveTab: DetailTab = tabOptions.some((o) => o.value === tab) ? tab : 'steps';

  // 자정을 넘겨 다시 돌아와도 오늘이 맞도록 포커스마다 다시 계산한다.
  const todayKey = useMemo(() => toDateKey(new Date()), [isFocused]);
  const techniqueId = technique?.id ?? '';
  const logStats = useMemo(
    () => techniqueLogStats(trainingLogs, techniqueId),
    [trainingLogs, techniqueId],
  );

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
  const loggedToday = Boolean(trainingLogs[todayKey]?.techniqueIds.includes(technique.id));

  const onToggleToday = () => {
    const result = toggleTechniqueToday(technique.id);
    if (result === 'added') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (result === 'removed') {
      void Haptics.selectionAsync();
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('오늘 기록이 가득 찼어요', '하루 최대 12개 기술까지 담을 수 있어요.');
    }
  };
  const tint = groupTint(colors, groupOf(technique.category));
  const glance = guide?.glance ?? glanceFromTechnique(technique);
  const safetyCard = safetyCardModel(technique, guide);
  const openInfo = () =>
    router.push({ pathname: '/technique-info', params: { id: technique.id } });
  const hasInfo =
    Boolean(
      guide &&
        (guide.safety.forUke.length > 0 ||
          guide.safety.forTori.length > 0 ||
          guide.entry.keyPoints.length > 0),
    ) ||
    guideSourceList.length > 0 ||
    defenseSourceList.length > 0;

  /**
   * 둘러보기 화면(세트 · 비교 · 다른 기술)으로 나갈 때. 미니 플레이어 모달 안이면 먼저 모달을
   * 내려 보내고 다음 프레임에 루트 스택에 푸시한다 (모달 안에 일반 화면이 쌓이지 않게).
   * 시트(`add-to-playlist` · `technique-info` · `term` · `pick-technique`)는 모달 위에 그대로 띄운다.
   */
  const navigateOut = (href: Href) => {
    if (!modalPresentation) {
      router.push(href);
      return;
    }
    router.back();
    requestAnimationFrame(() => router.push(href));
  };

  const openCompare = () => {
    if (confusable) {
      navigateOut({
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
    const next = e.nativeEvent.contentOffset.y > 260;
    if (next !== showHeaderRef.current) {
      showHeaderRef.current = next;
      setShowHeaderTitle(next);
    }
  };

  const handleStepJump = (at: number) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scrollViewRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
    setCurrentPlaySec(at);
    playerRef.current?.jumpTo(at);
  };

  const handleToggleBookmark = () => {
    const added = toggleBookmark(technique.id);
    if (added) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (!reducedMotion) {
        bookmarkScale.stopAnimation();
        // 짧은 ease-out 팝 뒤에는 인터럽트 가능한 스프링으로 제자리에 앉힌다.
        Animated.sequence([
          Animated.timing(bookmarkScale, {
            toValue: 1.18,
            duration: 80,
            easing: EASE_OUT,
            useNativeDriver: true,
          }),
          Animated.spring(bookmarkScale, {
            toValue: 1,
            stiffness: 400,
            damping: 24,
            mass: 1,
            useNativeDriver: true,
          }),
        ]).start();
      }
    } else {
      void Haptics.selectionAsync();
    }
  };

  const handleSelectVideoSource = (next: VideoSource) => {
    if (next === videoSource) return;
    void Haptics.selectionAsync();
    videoSourceRef.current = next;
    setVideoSource(next);
    setResumeAt(0);
    setCurrentPlaySec(0);
    positionRef.current = 0;
    updateNowPlayingPosition(technique.id, 0, next);
  };

  const selectPlaylistTrack = (nextTechId: string, scrollToTop = false) => {
    if (nextTechId === activeTechId) return;
    void Haptics.selectionAsync();
    // 트랙을 바꾸면 이어보기 시각은 버리고 introSkip부터 깔끔하게 시작한다.
    setResumeAt(0);
    setCurrentPlaySec(0);
    positionRef.current = 0;
    videoSourceRef.current = 'main';
    setVideoSource('main');
    setTab('steps');
    // 스택 이동 없이 제자리에서 트랙만 바꾼다 (페이지 전환 0).
    setActiveTechId(nextTechId);
    recordRecent(nextTechId);
    setNowPlaying({
      techniqueId: nextTechId,
      positionSec: 0,
      videoSource: 'main',
      ...(activePlaylist ? { playlistId: activePlaylist.id } : {}),
    });
    if (scrollToTop) scrollViewRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
    contentFade.stopAnimation();
    if (reducedMotion) {
      contentFade.setValue(1);
    } else {
      contentFade.setValue(0.65);
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 140,
        easing: EASE_OUT,
        useNativeDriver: true,
      }).start();
    }
  };

  const renderSequenceRail = () => {
    if (!activePlaylist || !inPlaylist) return null;
    const total = playlistTechs.length;
    return (
      <View style={styles.rail}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${activePlaylist.name} 연결 세트, ${total}개 중 ${activeIdx + 1}번째. 세트 보기`}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          hitSlop={6}
          onPress={() => navigateOut(`/playlist/${activePlaylist.id}`)}
          style={({ pressed }) => [styles.railHeader, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text
            style={[styles.railName, { color: colors.textSecondary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {activePlaylist.name}
          </Text>
          <Text
            style={[styles.railPos, { color: colors.textTertiary }]}
            maxFontSizeMultiplier={1.2}
          >
            {`${activeIdx + 1}/${total}`}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={13}
            color={colors.textTertiary}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>
        <ScrollView
          ref={railRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.railScroll}
          contentContainerStyle={styles.railContent}
        >
          {playlistTechs.map((t, i) => {
            const isCurrent = i === activeIdx;
            return (
              <View
                key={t.id}
                style={styles.railItem}
                onLayout={(e) => {
                  railPillX.current[t.id] = e.nativeEvent.layout.x;
                  // 처음 열 때 한 번만, 활성 칩이 보이도록 애니메이션 없이 맞춘다.
                  if (isCurrent && i > 0 && !railInitialScrolled.current) {
                    railInitialScrolled.current = true;
                    railRef.current?.scrollTo({
                      x: Math.max(0, e.nativeEvent.layout.x - SPACE.lg - 48),
                      animated: false,
                    });
                  }
                }}
              >
                {i > 0 && (
                  <Text
                    style={[styles.railArrow, { color: colors.textTertiary }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    maxFontSizeMultiplier={1.2}
                  >
                    →
                  </Text>
                )}
                <ScalePressable
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent }}
                  accessibilityLabel={`${i + 1}번째 ${t.ko}`}
                  onPress={() => selectPlaylistTrack(t.id, false)}
                  contentStyle={[
                    styles.railPill,
                    {
                      backgroundColor: isCurrent ? colors.accent : colors.surfaceSecondary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.railPillText,
                      isCurrent ? styles.railPillTextActive : null,
                      { color: isCurrent ? colors.onAccent : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {`${String(i + 1).padStart(2, '0')} ${t.ko}`}
                  </Text>
                </ScalePressable>
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderNextCard = () => {
    if (!inPlaylist || !nextTechnique) return null;
    return (
      <ScalePressable
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`다음 연결, ${playlistTechs.length}개 중 ${activeIdx + 2}번째 ${nextTechnique.ko}로 넘어가기`}
        onPress={() => selectPlaylistTrack(nextTechnique.id, true)}
        contentStyle={[styles.nextCard, { backgroundColor: colors.surfaceSecondary }]}
      >
        <Text
          style={[styles.nextOverline, { color: colors.textTertiary }]}
          maxFontSizeMultiplier={1.2}
        >
          {`다음 연결 (${activeIdx + 2}/${playlistTechs.length})`}
        </Text>
        <View style={styles.nextRow}>
          <Text
            style={[styles.nextTitle, { color: colors.text }]}
            numberOfLines={1}
            lineBreakStrategyIOS="hangul-word"
          >
            {nextTechnique.ko}
          </Text>
          <Ionicons
            name="arrow-forward"
            size={20}
            color={colors.accent}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
      </ScalePressable>
    );
  };

  const renderStepsTab = () => (
    <View style={styles.tabBody}>
      {guide?.entry.kuzushi && !steps[0]?.startsWith('무너뜨리기') && (
        <View style={[styles.calloutCard, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.calloutLabel, { color: colors.textSecondary }]}>무너뜨리기</Text>
          <GlossedText
            text={guide.entry.kuzushi}
            style={[styles.calloutText, { color: colors.text }]}
          />
        </View>
      )}

      {steps.length > 0 ? (
        <View style={styles.cardList}>
          {steps.map((stepText, idx) => {
            const mark = stepMarks[idx];
            const colonIdx = stepText.indexOf(':');
            const head = colonIdx > 0 && colonIdx <= 14 ? stepText.slice(0, colonIdx) : null;
            const body = head ? stepText.slice(colonIdx + 1).trim() : stepText;
            const markTime = mark ? formatVideoTime(mark.at).replace(/\.0$/, '') : null;
            const isActive = idx === activeStepIdx;
            const cardStyle = [
              styles.stepCard,
              {
                backgroundColor: colors.surfaceSecondary,
                borderColor: isActive ? colors.accent : 'transparent',
              },
            ];
            const cardContent = (
              <>
                <View style={styles.stepTop}>
                  <Text
                    style={[
                      styles.stepNum,
                      { color: isActive ? colors.accent : colors.textTertiary },
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </Text>
                  <View style={styles.stepHeadWrap}>
                    {head && (
                      <GlossedText
                        text={head}
                        disableLinks
                        style={[styles.stepHead, { color: colors.text }]}
                      />
                    )}
                  </View>
                  {markTime && (
                    <View
                      style={[
                        styles.timePill,
                        { backgroundColor: isActive ? colors.accent : colors.amberSoft },
                      ]}
                    >
                      <Text
                        style={[
                          styles.timePillText,
                          { color: isActive ? colors.onAccent : colors.amber },
                        ]}
                        maxFontSizeMultiplier={1.2}
                      >
                        ▶ {markTime}
                      </Text>
                    </View>
                  )}
                </View>
                <GlossedText
                  text={body}
                  style={[styles.stepBody, { color: colors.textSecondary }]}
                />
              </>
            );
            if (!mark || !markTime) {
              return (
                <View key={`${idx}-${stepText}`} style={cardStyle}>
                  {cardContent}
                </View>
              );
            }
            return (
              <ScalePressable
                key={`${idx}-${stepText}`}
                scaleTo={0.985}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${idx + 1}단계${head ? ` ${head}` : ''}, 영상 ${markTime}로 이동${isActive ? ', 재생 중' : ''}`}
                onPress={() => handleStepJump(mark.at)}
                contentStyle={cardStyle}
              >
                {cardContent}
              </ScalePressable>
            );
          })}
        </View>
      ) : technique.isForbidden ? (
        // 시합 금지 기술: 따라 할 단계 대신 참고용 안내와 출처 있는 핵심 포인트만 (출처 없는 description은 쓰지 않는다)
        <View style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>참고용으로만 보는 기술이에요</Text>
          <Text
            style={[styles.cardBody, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            시합에서 금지된 기술이라 따라 하며 연습하는 용도가 아니에요. 단계 대신 출처가 있는 핵심만 담았어요.
          </Text>
          {(guide?.entry.keyPoints.length ?? 0) > 0 && (
            <View style={styles.referenceList}>
              <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>핵심 포인트</Text>
              {guide?.entry.keyPoints.map((kp, i) => (
                <GlossedText
                  key={`${i}-${kp}`}
                  text={`• ${kp}`}
                  style={[styles.cardBody, { color: colors.text }]}
                />
              ))}
            </View>
          )}
        </View>
      ) : (
        <GlossedText
          text={technique.description ?? '아직 정리된 설명이 없어요. 영상을 천천히 살펴보세요.'}
          style={[styles.stepBody, { color: colors.textSecondary }]}
        />
      )}

      {renderNextCard()}
    </View>
  );

  const renderTipsTab = () => (
    <View style={styles.tabBody}>
      {mistakeCount > 0 && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>흔한 실수</Text>
          <View style={styles.cardList}>
            {guide
              ? guide.mistakes.map((m, i) => (
                  <View
                    key={`${i}-${m.mistake}`}
                    style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}
                  >
                    <GlossedText
                      text={m.mistake}
                      style={[styles.cardTitle, { color: colors.text }]}
                    />
                    <GlossedText
                      text={`→ ${m.fix}`}
                      style={[styles.fixText, { color: colors.green }]}
                    />
                  </View>
                ))
              : technique.mistakes.map((m, i) => (
                  <View
                    key={`${i}-${m}`}
                    style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}
                  >
                    <GlossedText text={m} style={[styles.cardTitle, { color: colors.text }]} />
                  </View>
                ))}
          </View>
        </View>
      )}

      {defense && hasDefense && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
            상대가 걸 때 방어
          </Text>
          <View style={styles.cardList}>
            {defense.signals.length > 0 && (
              <View style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}>
                <Text style={[styles.cardOverline, { color: colors.textSecondary }]}>
                  미리 알아채는 신호
                </Text>
                {defense.signals.map((s, i) => (
                  <View key={`${i}-${s.signal}`} style={styles.pairItem}>
                    <GlossedText
                      text={`${s.signal}${s.basis === 'mirrored' ? ' · 사범님 확인 전' : ''}`}
                      style={[styles.cardTitle, { color: colors.text }]}
                    />
                    <GlossedText
                      text={s.detail}
                      style={[styles.cardBody, { color: colors.textSecondary }]}
                    />
                  </View>
                ))}
              </View>
            )}
            {defense.defenses.length > 0 && (
              <View style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}>
                <Text style={[styles.cardOverline, { color: colors.textSecondary }]}>
                  막고 피하기
                </Text>
                {defense.defenses.map((d, i) => (
                  <View key={`${i}-${d.how}`} style={styles.pairItem}>
                    <GlossedText
                      text={d.how}
                      style={[styles.cardBodyStrong, { color: colors.text }]}
                    />
                    {d.caution && (
                      <GlossedText
                        text={`주의: ${d.caution}`}
                        style={[styles.cardBody, { color: colors.amber }]}
                      />
                    )}
                  </View>
                ))}
              </View>
            )}
            {defense.safety.ukemiWhen.length > 0 && (
              <View style={[styles.flatCard, { backgroundColor: colors.surfaceSecondary }]}>
                <Text style={[styles.cardOverline, { color: colors.textSecondary }]}>
                  낙법으로 받을 때
                </Text>
                {defense.safety.ukemiWhen.map((line, i) => (
                  <GlossedText
                    key={`ukemi-${i}`}
                    text={`• ${line}`}
                    style={[styles.cardBodyStrong, { color: colors.text }]}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );

  const renderLinkCard = (opts: {
    key: string;
    target: Technique | undefined;
    title: string;
    desc: React.ReactNode;
  }) => {
    const target = opts.target;
    const body = (
      <>
        {target && <LinkThumb technique={target} />}
        <View style={styles.linkBody}>
          <Text
            style={[styles.cardTitle, { color: colors.text }]}
            lineBreakStrategyIOS="hangul-word"
          >
            {opts.title}
          </Text>
          {opts.desc}
        </View>
        {target && (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.textTertiary}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        )}
      </>
    );
    const cardStyle = [styles.linkCard, { backgroundColor: colors.surfaceSecondary }];
    if (!target) {
      // 이동할 기술이 없으면 누를 수 없는 정보 카드로만 둔다.
      return (
        <View key={opts.key} style={cardStyle}>
          {body}
        </View>
      );
    }
    return (
      <ScalePressable
        key={opts.key}
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${target.ko} 상세 보기`}
        onPress={() => navigateOut(`/technique/${target.id}`)}
        contentStyle={cardStyle}
      >
        {body}
      </ScalePressable>
    );
  };

  const renderLinksTab = () => (
    <View style={styles.tabBody}>
      {combinations.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>이어지는 기술</Text>
          <View style={styles.cardList}>
            {combinations.map((c, i) =>
              renderLinkCard({
                key: `c-${i}-${c.name}`,
                target: byId(c.toTechniqueId),
                // 22개 항목은 이름에 이미 「A → B」 연결이 들어 있어 그대로 쓴다.
                title: c.name.includes('→')
                  ? c.name
                  : c.direction === 'to'
                    ? `${technique.ko} → ${c.name}`
                    : `${c.name} → ${technique.ko}`,
                desc: (
                  <GlossedText
                    text={c.how}
                    style={[styles.linkDesc, { color: colors.textSecondary }]}
                  />
                ),
              }),
            )}
          </View>
        </View>
      )}

      {counters.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>되치기</Text>
          <View style={styles.cardList}>
            {counters.map((c, i) =>
              renderLinkCard({
                key: `k-${i}-${c.name}`,
                target: c.byTechniqueId ? byId(c.byTechniqueId) : undefined,
                title: c.name,
                desc: c.howToAvoid ? (
                  <GlossedText
                    text={c.howToAvoid}
                    style={[styles.linkDesc, { color: colors.textSecondary }]}
                  />
                ) : (
                  <Text
                    style={[styles.linkDesc, { color: colors.textTertiary }]}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    피하는 법은 도장에서 사범님께 확인해 보세요.
                  </Text>
                ),
              }),
            )}
          </View>
        </View>
      )}

      {confusable && (
        <View style={styles.group}>
          <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>
            헷갈리는 기술 비교
          </Text>
          <ScalePressable
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel="헷갈리는 기술과 나란히 비교하기"
            onPress={openCompare}
            contentStyle={[styles.compareCard, { backgroundColor: colors.surfaceSecondary }]}
          >
            <View style={styles.linkBody}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>나란히 비교하기 ›</Text>
              <Text
                style={[styles.linkDesc, { color: colors.textSecondary }]}
                lineBreakStrategyIOS="hangul-word"
              >
                {orderedFor(confusable, technique.id)
                  .map((tid) => byId(tid)?.ko ?? tid)
                  .join(' · ')}
              </Text>
            </View>
          </ScalePressable>
        </View>
      )}
    </View>
  );

  const heroMedia = (
    <View collapsable={false}>
      {activeVideoId ? (
        <YoutubeVideoPlayer
          ref={playerRef}
          videoId={activeVideoId}
          marks={activeMarks}
          onTimeChange={handleTimeChange}
          resumeAt={videoSource === 'main' && resumeAt > 0 ? resumeAt : undefined}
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
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: showHeaderTitle ? technique.ko : '',
          ...(modalPresentation
            ? {
                headerLeft: () => (
                  <ScalePressable
                    scaleTo={0.9}
                    accessibilityRole="button"
                    accessibilityLabel="미니 플레이어로 접기"
                    hitSlop={10}
                    onPress={() => router.back()}
                    contentStyle={styles.headerIconBtn}
                  >
                    <Ionicons
                      name="chevron-down"
                      size={24}
                      color={colors.accent}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </ScalePressable>
                ),
              }
            : { headerBackTitle: from === 'log' ? '기록' : '도감' }),
          headerRight: () => (
            <View style={styles.headerActions}>
              <ScalePressable
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel={inAnyPlaylist ? '연결 세트에 담김, 세트 고르기' : '연결 세트에 담기'}
                hitSlop={10}
                onPress={() =>
                  router.push({
                    pathname: '/add-to-playlist',
                    params: { techniqueId: technique.id },
                  })
                }
                contentStyle={styles.headerIconBtn}
              >
                <Ionicons
                  name={inAnyPlaylist ? 'albums' : 'albums-outline'}
                  size={21}
                  color={colors.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel="다른 기술과 비교"
                hitSlop={10}
                onPress={openCompare}
                contentStyle={styles.headerIconBtn}
              >
                <Ionicons
                  name="git-compare-outline"
                  size={21}
                  color={colors.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </ScalePressable>
              <ScalePressable
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityLabel={bookmarked ? '저장 해제' : '저장'}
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
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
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
        scrollEventThrottle={64}
        onScroll={handleScroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 영상 히어로 (AppleZoom 전환 타깃, 플레이어 위 덮개 0개) */}
        <View style={{ paddingTop: headerOffset }}>
          {/* 탈출법 영상이 있는 굳히기 기술만 2개 필 전환. 플레이어 위에 두어, 장면 칩 줄이 있는 시연 ↔ 없는 탈출법으로
              바꿀 때 플레이어 높이가 달라져도 필이 손가락 밑에서 움직이지 않는다(WebView 위 덮개 아님) */}
          {technique.escapeVideoId && technique.videoId && (
            <View style={[styles.sourceRow, styles.sourceRowAboveHero]}>
              {(
                [
                  { value: 'main', label: '강도관 시연' },
                  { value: 'escape', label: '탈출법' },
                ] as const
              ).map((opt) => {
                const active = videoSource === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => handleSelectVideoSource(opt.value)}
                    style={({ pressed }) => [
                      styles.sourcePill,
                      {
                        backgroundColor: active ? colors.accent : colors.surfaceSecondary,
                        opacity: pressed ? 0.76 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourcePillText,
                        { color: active ? colors.onAccent : colors.textSecondary },
                      ]}
                      maxFontSizeMultiplier={1.2}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* 미니 플레이어 모달은 아래에서 올라오므로 AppleZoom 타깃 없이 그린다 */}
          {modalPresentation ? heroMedia : <Link.AppleZoomTarget>{heroMedia}</Link.AppleZoomTarget>}
        </View>

        <View style={styles.body}>
          {/* 연결 세트 시퀀스 레일 (세트로 열었을 때만, 화면 전환 없이 트랙 전환) */}
          {renderSequenceRail()}

          <Animated.View style={[styles.fadeBlock, { opacity: contentFade }]}>
            {/* 히어로 타이틀 */}
            <View style={styles.titleBlock}>
              <View style={styles.kickerRow}>
                <Text style={[styles.kickerCat, { color: tint.fg }]}>
                  {CATEGORY_LABEL[technique.category]}
                </Text>
                {technique.isCore && (
                  <Text style={[styles.kickerMeta, { color: colors.textSecondary }]}>
                    · 입문 핵심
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
              <Text style={[styles.title, { color: colors.text }]} lineBreakStrategyIOS="hangul-word">
                {technique.ko}
              </Text>
              <Text style={[styles.origin, { color: colors.textSecondary }]}>
                {technique.jp} · {technique.kanji} · {technique.romaji}
              </Text>
              {glance && (
                <GlossedText text={glance} style={[styles.glance, { color: colors.text }]} />
              )}
              {/* 도감 ↔ 기록: 오늘 배움 한 번 누르기 + 지난 기록으로 건너가기 */}
              <View style={styles.matStrip}>
                <ScalePressable
                  scaleTo={0.96}
                  accessibilityRole="button"
                  accessibilityState={{ selected: loggedToday }}
                  accessibilityLabel={
                    loggedToday
                      ? `${technique.ko}, 오늘 도장 기록에서 빼기`
                      : `${technique.ko}, 오늘 도장 기록에 추가`
                  }
                  onPress={onToggleToday}
                  contentStyle={[
                    styles.matPill,
                    { backgroundColor: loggedToday ? colors.accent : colors.surfaceSecondary },
                  ]}
                >
                  <Ionicons
                    name={loggedToday ? 'checkmark' : 'add'}
                    size={16}
                    color={loggedToday ? colors.onAccent : colors.text}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                  <Text
                    style={[
                      styles.matPillText,
                      { color: loggedToday ? colors.onAccent : colors.text },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    오늘 배움
                  </Text>
                </ScalePressable>
                {logStats.count > 0 && (
                  <ScalePressable
                    scaleTo={0.96}
                    accessibilityRole="button"
                    accessibilityLabel={`도장에서 ${logStats.count}번 배움${logStats.lastDate ? `, 마지막 ${formatShortMonthDay(logStats.lastDate)}` : ''}, 기록 보기`}
                    onPress={() => {
                      // 탭은 루트 스택에 이미 있으므로 새로 쌓지 않고 그 자리까지 내려간다.
                      const href: Href = {
                        pathname: '/(tabs)/log',
                        params: { filterTechId: technique.id, filterNonce: String(Date.now()) },
                      };
                      if (modalPresentation) {
                        router.back();
                        requestAnimationFrame(() => router.dismissTo(href));
                      } else {
                        router.dismissTo(href);
                      }
                    }}
                    contentStyle={[styles.matPill, { backgroundColor: colors.surfaceSecondary }]}
                  >
                    <Text
                      style={[styles.matPillText, styles.matPillCount, { color: colors.textSecondary }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {`도장에서 ${logStats.count}번${logStats.lastDate ? ` · ${formatShortMonthDay(logStats.lastDate)}` : ''}`}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color={colors.textTertiary}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </ScalePressable>
                )}
              </View>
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
            </View>

            {/* 안전 주의 (high 등급일 때만). 줄 고르기는 safety-card.ts */}
            {safetyCard && (
              <View
                style={[
                  styles.highSafetyCard,
                  { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                ]}
              >
                <View style={styles.highSafetyHeader}>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Ionicons name="shield-checkmark-outline" size={18} color={colors.danger} />
                  </View>
                  <Text style={[styles.highSafetyTitle, { color: colors.danger }]}>
                    안전에 주의해야 하는 기술이에요
                  </Text>
                </View>
                {safetyCard.lines.map((line, i) => (
                  <GlossedText
                    key={`${i}-${line}`}
                    text={`• ${line}`}
                    style={[styles.highSafetyLine, { color: colors.text }]}
                  />
                ))}
                {safetyCard.sides.map((side) => (
                  <View key={side.label} style={styles.highSafetySide}>
                    <Text
                      style={[styles.highSafetySideLabel, { color: colors.danger }]}
                      maxFontSizeMultiplier={1.3}
                    >
                      {side.label}
                    </Text>
                    {side.lines.map((line, i) => (
                      <GlossedText
                        key={`${i}-${line}`}
                        text={`• ${line}`}
                        style={[styles.highSafetySideLine, { color: colors.text }]}
                      />
                    ))}
                  </View>
                ))}
                {safetyCard.moreLabel && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${safetyCard.moreLabel}, 안전 안내와 참고 출처`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={openInfo}
                    style={({ pressed }) => [
                      styles.highSafetyMore,
                      { borderTopColor: colors.danger, opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Text
                      style={[styles.highSafetyMoreText, { color: colors.danger }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.3}
                    >
                      {safetyCard.moreLabel}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={15}
                      color={colors.danger}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                )}
              </View>
            )}

            {/* 3분할 세그먼트 (내용이 있는 탭만) */}
            {tabOptions.length > 1 && (
              <SegmentedControl options={tabOptions} value={effectiveTab} onChange={setTab} />
            )}

            {effectiveTab === 'steps' && renderStepsTab()}
            {effectiveTab === 'tips' && renderTipsTab()}
            {effectiveTab === 'links' && renderLinksTab()}

            {/* 안전 · 참고 출처 (모달 한 줄) */}
            {hasInfo && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="안전 안내와 참고 출처 보기"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={openInfo}
                style={({ pressed }) => [
                  styles.infoRow,
                  { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.infoRowText, { color: colors.text }]}>안전 · 참고 출처</Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.textTertiary}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            )}

            <Text
              style={[styles.attributionNote, { color: colors.textTertiary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              시연 영상은 강도관(Kodokan) 공식 YouTube 채널의 임베드 허용 영상을 재생합니다. 본 앱은 비공식 유도 학습 도감입니다.
            </Text>
          </Animated.View>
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
    fontSize: 14,
  },
  body: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    gap: SPACE.xl,
  },
  rail: {
    gap: SPACE.sm,
  },
  fadeBlock: {
    gap: SPACE.xl,
  },
  railHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 28,
    maxWidth: '100%',
  },
  railName: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  railPos: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  railScroll: {
    marginHorizontal: -SPACE.lg,
  },
  railContent: {
    paddingHorizontal: SPACE.lg,
    gap: 6,
    alignItems: 'center',
  },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  railArrow: {
    fontSize: 12,
  },
  railPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railPillText: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  railPillTextActive: {
    fontWeight: '700',
  },
  nextCard: {
    padding: SPACE.lg,
    borderRadius: 16,
    borderCurve: 'continuous',
    gap: 4,
  },
  nextOverline: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  nextTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  sourceRowAboveHero: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  sourcePill: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourcePillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  titleBlock: {
    gap: 6,
    paddingTop: SPACE.xs,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  kickerCat: {
    fontSize: 14,
    fontWeight: '700',
  },
  kickerMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  dangerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  dangerBadgeText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  origin: {
    fontSize: 15,
    lineHeight: 20,
  },
  glance: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '500',
    marginTop: SPACE.sm,
  },
  matStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACE.md,
  },
  matPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  matPillText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  matPillCount: {
    fontVariant: ['tabular-nums'],
  },
  noticeRule: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md,
    marginTop: SPACE.sm,
  },
  noticeText: {
    fontSize: 15,
    lineHeight: 22,
  },
  highSafetyCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  highSafetyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  highSafetyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  highSafetyLine: {
    fontSize: 15,
    lineHeight: 22,
  },
  highSafetySide: {
    gap: 1,
  },
  highSafetySideLabel: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  highSafetySideLine: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  highSafetyMore: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginBottom: -SPACE.sm,
  },
  highSafetyMoreText: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '600',
  },
  referenceList: {
    gap: SPACE.xs,
    marginTop: SPACE.xs,
  },
  tabBody: {
    gap: SPACE.xl,
  },
  calloutCard: {
    padding: SPACE.lg,
    borderRadius: 16,
    borderCurve: 'continuous',
    gap: SPACE.xs + 2,
  },
  calloutLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  calloutText: {
    fontSize: 16,
    lineHeight: 24,
  },
  cardList: {
    gap: SPACE.md,
  },
  stepCard: {
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  stepNum: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  stepHeadWrap: {
    flex: 1,
  },
  stepHead: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  timePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  timePillText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepBody: {
    fontSize: 16,
    lineHeight: 24,
  },
  group: {
    gap: SPACE.md,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  flatCard: {
    padding: SPACE.lg,
    borderRadius: 16,
    borderCurve: 'continuous',
    gap: SPACE.sm,
  },
  cardOverline: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  pairItem: {
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  fixText: {
    fontSize: 15.5,
    lineHeight: 23,
    fontWeight: '500',
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  cardBodyStrong: {
    fontSize: 16,
    lineHeight: 24,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.md + 2,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  linkThumb: {
    width: 64,
    height: 40,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkThumbCrop: {
    transform: [{ scale: 1.28 }],
  },
  linkThumbKanji: {
    fontSize: 12,
    fontWeight: '700',
  },
  linkBody: {
    flex: 1,
    gap: 3,
  },
  linkDesc: {
    fontSize: 15,
    lineHeight: 22,
  },
  compareCard: {
    padding: SPACE.lg,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  infoRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: SPACE.sm,
  },
  infoRowText: {
    fontSize: 16,
    fontWeight: '600',
  },
  attributionNote: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: SPACE.md,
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
