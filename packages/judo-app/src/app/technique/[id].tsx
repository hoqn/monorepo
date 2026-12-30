import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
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
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { collectSources, guideFor, guideSourceIds } from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import { confusableOf, orderedFor } from '@/data/confusables';
import {
  formatVideoTime,
  marksFor,
  stepMarkForText,
} from '@/data/video-scenes';
import { glanceFromTechnique } from '@/lib/glance';
import { safetyCardModel } from '@/lib/safety-card';
import { formatShortMonthDay, techniqueLogStats, toDateKey } from '@/lib/training-logs';
import { useNowPlaying, usePreferences } from '@/context/PreferencesContext';
import { playlistNeighbors } from '@/lib/playlists';
import { YoutubeVideoPlayer, type YoutubeVideoPlayerHandle } from '@/components/YoutubeVideoPlayer';
import { GlossedText } from '@/components/GlossedText';
import { SourceLinkRow } from '@/components/SourceLinkRow';
import { ScalePressable } from '@/components/ScalePressable';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { EASE_OUT, FADE_MS } from '@/lib/motion';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { PAGE_MARGIN, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import { PracticeButton } from '@/components/PracticeButton';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import type { Technique } from '@/types';

type VideoSource = 'main' | 'escape';
type DetailTab = 'steps' | 'tips' | 'links';

/** 연결 줄의 64×40 정지 썸네일 (활성 플레이어가 아니므로 가운데 확대 크롭) */
function LinkThumb({ technique }: { technique: Technique }) {
  return <TechniqueThumb technique={technique} width={64} height={40} />;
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
    noteForTechnique,
  } = usePreferences();
  const { setNowPlaying, updateNowPlayingPosition } = useNowPlaying();
  const isFocused = useIsFocused();
  const recentIdsRef = useRef(recentIds);
  recentIdsRef.current = recentIds;
  const playerRef = useRef<YoutubeVideoPlayerHandle>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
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
    railRef.current?.scrollTo({ x: Math.max(0, x - PAGE_MARGIN - 48), animated: !reducedMotion });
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
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.t2 }]}>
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
      // 성공 햅틱은 상태가 바뀌는 같은 프레임에 (끌 때는 햅틱 없음)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (result === 'full') {
      Alert.alert('오늘 기록이 가득 찼어요', '하루 최대 12개 기술까지 담을 수 있어요.');
    }
  };
  const glance = guide?.glance ?? glanceFromTechnique(technique);
  const safetyCard = safetyCardModel(technique, guide);
  const openInfo = () =>
    router.push({ pathname: '/technique-info', params: { id: technique.id } });
  // 항목 하나가 인용한 출처가 둘 이상일 때: 그 출처만 모은 목록(같은 모달, 푸시 화면 · 플레이어 모달 공통)
  const openSources = (sourceIds: string[], context: string, counterName?: string) =>
    router.push({
      pathname: '/technique-info',
      params: {
        id: technique.id,
        ...(counterName ? { counter: counterName } : {}),
        sourceIds: sourceIds.join(','),
        context,
      },
    });
  // 내 메모: 푸시 화면 · 플레이어 모달 어디서든 같은 메모 모달을 띄운다.
  const note = noteForTechnique(technique.id);
  const openNote = () =>
    router.push({ pathname: '/technique-note', params: { id: technique.id } });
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
    scrollViewRef.current?.scrollTo({ y: 0, animated: !reducedMotion });
    setCurrentPlaySec(at);
    playerRef.current?.jumpTo(at);
  };

  // 튀어 오르는 팝 없이 누름 피드백과 아이콘 바뀜만 (튕김 뒤에 손가락 힘이 없으므로)
  const handleToggleBookmark = () => {
    toggleBookmark(technique.id);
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
        duration: FADE_MS,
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
          onPress={() => navigateOut(`/playlist/${activePlaylist.id}`)}
          style={({ pressed }) => [styles.railHeader, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text
            style={[styles.railName, { color: colors.t2 }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.4}
          >
            {`${activePlaylist.name} · ${activeIdx + 1}/${total}`}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.t2}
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
                  // 처음 열 때 한 번만, 지금 기술이 보이도록 애니메이션 없이 맞춘다.
                  if (isCurrent && i > 0 && !railInitialScrolled.current) {
                    railInitialScrolled.current = true;
                    railRef.current?.scrollTo({
                      x: Math.max(0, e.nativeEvent.layout.x - PAGE_MARGIN - 48),
                      animated: false,
                    });
                  }
                }}
              >
                {i > 0 && (
                  <Text
                    style={[styles.railArrow, { color: colors.t2 }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    maxFontSizeMultiplier={1.4}
                  >
                    →
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent }}
                  accessibilityLabel={`${i + 1}번째 ${t.ko}`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => selectPlaylistTrack(t.id, false)}
                  style={({ pressed }) => [styles.railWord, { opacity: pressed && !isCurrent ? 0.6 : 1 }]}
                >
                  <Text
                    style={[
                      styles.railWordText,
                      { color: isCurrent ? colors.ink : colors.t2, fontWeight: isCurrent ? '700' : '500' },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.4}
                  >
                    {`${i + 1} ${t.ko}`}
                  </Text>
                </Pressable>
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`다음 연결, ${playlistTechs.length}개 중 ${activeIdx + 2}번째 ${nextTechnique.ko}로 넘어가기`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() => selectPlaylistTrack(nextTechnique.id, true)}
        style={({ pressed }) => [styles.nextRow, { opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={styles.nextText}>
          <Text style={[styles.smallLabel, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
            {`다음 연결 ${activeIdx + 2}/${playlistTechs.length}`}
          </Text>
          <Text
            style={[styles.nextTitle, { color: colors.ink }]}
            numberOfLines={2}
            lineBreakStrategyIOS="hangul-word"
            maxFontSizeMultiplier={1.4}
          >
            {nextTechnique.ko}
          </Text>
        </View>
        <Ionicons
          name="arrow-forward"
          size={22}
          color={colors.ink}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Pressable>
    );
  };

  const renderStepsTab = () => (
    <View style={styles.tabBody}>
      {guide?.entry.kuzushi && !steps[0]?.startsWith('무너뜨리기') && (
        <View style={styles.plainBlock}>
          <Text style={[styles.smallLabel, { color: colors.t2 }]}>무너뜨리기</Text>
          <GlossedText text={guide.entry.kuzushi} style={[styles.bodyText, { color: colors.ink }]} />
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
            const isActive = idx === activeStepIdx;
            const content = (
              <>
                <Text
                  style={[
                    styles.stepNum,
                    { color: isActive ? colors.ink : colors.t2, fontWeight: isActive ? '700' : '400' },
                  ]}
                  maxFontSizeMultiplier={1.4}
                >
                  {idx + 1}
                </Text>
                <View style={styles.stepMain}>
                  {(head || markTime) && (
                    <View style={styles.stepHeadRow}>
                      {head ? (
                        <GlossedText
                          text={head}
                          disableLinks
                          style={[styles.stepHead, { color: colors.ink }]}
                        />
                      ) : (
                        <View style={styles.flex1} />
                      )}
                      {markTime && (
                        <View style={styles.stepTime}>
                          <Ionicons
                            name="play"
                            size={11}
                            color={isActive ? colors.ink : colors.t2}
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                          />
                          <Text
                            style={[
                              styles.stepTimeText,
                              { color: isActive ? colors.ink : colors.t2, fontWeight: isActive ? '600' : '400' },
                            ]}
                            maxFontSizeMultiplier={1.4}
                          >
                            {markTime}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                  <GlossedText
                    text={body}
                    style={[styles.bodyText, { color: head ? colors.t2 : colors.ink }]}
                  />
                </View>
              </>
            );
            if (!mark || !markTime) {
              return (
                <View key={`${idx}-${stepText}`} style={styles.stepRow}>
                  {content}
                </View>
              );
            }
            return (
              <Pressable
                key={`${idx}-${stepText}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${idx + 1}단계${head ? ` ${head}` : ''}, 영상 ${markTime}로 이동${isActive ? ', 재생 중' : ''}`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => handleStepJump(mark.at)}
                style={({ pressed }) => [styles.stepRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                {content}
              </Pressable>
            );
          })}
        </View>
      ) : technique.isForbidden ? (
        // 시합 금지 기술: 따라 할 단계 대신 참고용 안내와 출처 있는 핵심 포인트만 (출처 없는 description은 쓰지 않는다)
        <View style={styles.plainBlock}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            참고용으로만 보는 기술이에요
          </Text>
          <Text style={[styles.bodyText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
            시합에서 금지된 기술이라 따라 하며 연습하는 용도가 아니에요. 단계 대신 출처가 있는 핵심만 담았어요.
          </Text>
          {(guide?.entry.keyPoints.length ?? 0) > 0 && (
            <View style={styles.referenceList}>
              <Text style={[styles.smallLabel, { color: colors.t2 }]}>핵심 포인트</Text>
              {guide?.entry.keyPoints.map((kp, i) => (
                <GlossedText
                  key={`${i}-${kp}`}
                  text={`• ${kp}`}
                  style={[styles.bodyText, { color: colors.ink }]}
                />
              ))}
            </View>
          )}
        </View>
      ) : (
        <GlossedText
          text={technique.description ?? '아직 정리된 설명이 없어요. 영상을 천천히 살펴보세요.'}
          style={[styles.bodyText, { color: colors.t2 }]}
        />
      )}

      {guide && (
        <SourceLinkRow
          sourceIds={guide.entry.sourceIds}
          techniqueId={technique.id}
          contextLabel={`${technique.ko} · 동작`}
          onOpenMultiple={openSources}
        />
      )}

      {renderNextCard()}
    </View>
  );

  const renderTipsTab = () => (
    <View style={styles.tabBody}>
      {mistakeCount > 0 && (
        <View style={styles.group}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            흔한 실수
          </Text>
          <View style={styles.itemList}>
            {guide
              ? guide.mistakes.map((m, i) => (
                  <View key={`${i}-${m.mistake}`} style={styles.pairItem}>
                    <GlossedText text={m.mistake} style={[styles.itemTitle, { color: colors.ink }]} />
                    <GlossedText text={`→ ${m.fix}`} style={[styles.bodyText, { color: colors.t2 }]} />
                    <SourceLinkRow
                      sourceIds={m.sourceIds}
                      techniqueId={technique.id}
                      contextLabel={`${technique.ko} · 흔한 실수`}
                      onOpenMultiple={openSources}
                    />
                  </View>
                ))
              : technique.mistakes.map((m, i) => (
                  <GlossedText
                    key={`${i}-${m}`}
                    text={m}
                    style={[styles.itemTitle, { color: colors.ink }]}
                  />
                ))}
          </View>
        </View>
      )}

      {defense && hasDefense && (
        <View style={styles.group}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            상대가 걸 때 방어
          </Text>
          {defense.signals.length > 0 && (
            <View style={styles.itemList}>
              <Text style={[styles.smallLabel, { color: colors.t2 }]}>미리 알아채는 신호</Text>
              {defense.signals.map((s, i) => (
                <View key={`${i}-${s.signal}`} style={styles.pairItem}>
                  <GlossedText
                    text={`${s.signal}${s.basis === 'mirrored' ? ' · 사범님 확인 전' : ''}`}
                    style={[styles.itemTitle, { color: colors.ink }]}
                  />
                  <GlossedText text={s.detail} style={[styles.bodyText, { color: colors.t2 }]} />
                  <SourceLinkRow
                    sourceIds={s.sourceIds}
                    techniqueId={technique.id}
                    contextLabel={`${technique.ko} · 미리 알아채는 신호`}
                    onOpenMultiple={openSources}
                  />
                </View>
              ))}
            </View>
          )}
          {defense.defenses.length > 0 && (
            <View style={styles.itemList}>
              <Text style={[styles.smallLabel, { color: colors.t2 }]}>막고 피하기</Text>
              {defense.defenses.map((d, i) => (
                <View key={`${i}-${d.how}`} style={styles.pairItem}>
                  <GlossedText text={d.how} style={[styles.bodyText, { color: colors.ink }]} />
                  {d.caution && (
                    <GlossedText
                      text={`주의: ${d.caution}`}
                      style={[styles.bodyText, { color: colors.t2 }]}
                    />
                  )}
                  <SourceLinkRow
                    sourceIds={d.sourceIds}
                    techniqueId={technique.id}
                    contextLabel={`${technique.ko} · 막고 피하기`}
                    onOpenMultiple={openSources}
                  />
                </View>
              ))}
            </View>
          )}
          {defense.safety.ukemiWhen.length > 0 && (
            <View style={styles.itemList}>
              <Text style={[styles.smallLabel, { color: colors.t2 }]}>낙법으로 받을 때</Text>
              {defense.safety.ukemiWhen.map((line, i) => (
                <GlossedText
                  key={`ukemi-${i}`}
                  text={`• ${line}`}
                  style={[styles.bodyText, { color: colors.ink }]}
                />
              ))}
              <SourceLinkRow
                sourceIds={defense.safety.sourceIds}
                techniqueId={technique.id}
                contextLabel={`${technique.ko} · 낙법으로 받을 때`}
                onOpenMultiple={openSources}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );

  const renderLinkCard = (opts: {
    key: string;
    target: Technique | undefined;
    title: string;
    desc: React.ReactNode;
    /** 이 연결 · 되치기 항목의 출처. 있으면 누름 영역 바깥 형제로 출처 줄을 단다(겹치지 않게) */
    sourceIds?: readonly string[];
    sourceContext?: string;
    /** 되치기 항목이면 그 이름. 되치기를 따로 실은 PDF 쪽을 연다 */
    counterName?: string;
  }) => {
    const target = opts.target;
    const sourceRow =
      opts.sourceIds && opts.sourceIds.length > 0 ? (
        <View style={target ? styles.linkSourceIndented : styles.linkSource}>
          <SourceLinkRow
            sourceIds={opts.sourceIds}
            techniqueId={technique.id}
            counterName={opts.counterName}
            contextLabel={opts.sourceContext ?? `${technique.ko} · 연결`}
            onOpenMultiple={openSources}
          />
        </View>
      ) : null;
    const body = (
      <>
        {target && <LinkThumb technique={target} />}
        <View style={styles.linkBody}>
          <Text
            style={[styles.itemTitle, { color: colors.ink }]}
            lineBreakStrategyIOS="hangul-word"
            maxFontSizeMultiplier={1.4}
          >
            {opts.title}
          </Text>
          {opts.desc}
        </View>
        {target && (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.t2}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        )}
      </>
    );
    if (!target) {
      // 이동할 기술이 없으면 누를 수 없는 정보 줄로만 둔다.
      return (
        <View key={opts.key}>
          <View style={styles.linkRow}>{body}</View>
          {sourceRow}
        </View>
      );
    }
    // 기술로 가는 누름 영역과 출처 줄은 형제다(출처 줄을 누름 영역 안에 넣지 않는다).
    return (
      <View key={opts.key}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${target.ko} 상세 보기`}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => navigateOut(`/technique/${target.id}`)}
          style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1 }]}
        >
          {body}
        </Pressable>
        {sourceRow}
      </View>
    );
  };

  const renderLinksTab = () => (
    <View style={styles.tabBody}>
      {combinations.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            이어지는 기술
          </Text>
          <View style={styles.linkList}>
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
                desc: <GlossedText text={c.how} style={[styles.linkDesc, { color: colors.t2 }]} />,
                sourceIds: c.sourceIds,
                sourceContext: `${technique.ko} · 이어지는 기술`,
              }),
            )}
          </View>
        </View>
      )}

      {counters.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            되치기
          </Text>
          <View style={styles.linkList}>
            {counters.map((c, i) =>
              renderLinkCard({
                key: `k-${i}-${c.name}`,
                target: c.byTechniqueId ? byId(c.byTechniqueId) : undefined,
                title: c.name,
                desc: c.howToAvoid ? (
                  <GlossedText text={c.howToAvoid} style={[styles.linkDesc, { color: colors.t2 }]} />
                ) : (
                  <Text style={[styles.linkDesc, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                    피하는 법은 도장에서 사범님께 확인해 보세요.
                  </Text>
                ),
                sourceIds: c.sourceIds,
                sourceContext: `${technique.ko} · 되치기`,
                counterName: c.name,
              }),
            )}
          </View>
        </View>
      )}

      {confusable && (
        <View style={styles.group}>
          <Text style={[styles.headText, { color: colors.ink }]} accessibilityRole="header">
            헷갈리는 기술 비교
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="헷갈리는 기술과 나란히 비교하기"
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={openCompare}
            style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={styles.linkBody}>
              <Text style={[styles.itemTitle, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                나란히 비교하기
              </Text>
              <Text style={[styles.linkDesc, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                {orderedFor(confusable, technique.id)
                  .map((tid) => byId(tid)?.ko ?? tid)
                  .join(' · ')}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.t2}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </Pressable>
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
        <View style={styles.noVideo}>
          <Text style={[styles.smallText, { color: colors.t2 }]}>등록된 시연 영상이 없는 기술이에요</Text>
        </View>
      )}
    </View>
  );

  const metaLine = [
    technique.jp,
    technique.kanji,
    technique.romaji,
    CATEGORY_LABEL[technique.category],
    technique.isCore ? '입문 핵심' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // 금지 기술은 오늘 배움을 새로 누를 수 없다. 오늘 이미 담았다면 되돌릴 수 있게만 둔다.
  const showTodayButton = !technique.isForbidden || loggedToday;
  const countLabel =
    logStats.count > 0
      ? `${logStats.count}번 배움`
      : null;
  const countMeta = logStats.lastDate
    ? logStats.lastDate === todayKey
      ? '오늘'
      : `마지막 ${formatShortMonthDay(logStats.lastDate)}`
    : null;

  const openLogForTechnique = () => {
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
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: showHeaderTitle ? technique.ko : '',
          ...(modalPresentation
            ? {
                headerLeft: () => (
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel="미니 플레이어로 접기"
                    onPress={() => router.back()}
                    contentStyle={styles.headerIconBtn}
                  >
                    <Ionicons
                      name="chevron-down"
                      size={24}
                      color={colors.ink}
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
                accessibilityRole="button"
                accessibilityLabel={inAnyPlaylist ? '연결 세트에 담김, 세트 고르기' : '연결 세트에 담기'}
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
                  size={22}
                  color={colors.ink}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </ScalePressable>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="다른 기술과 비교"
                onPress={openCompare}
                contentStyle={styles.headerIconBtn}
              >
                <Ionicons
                  name="swap-vertical"
                  size={22}
                  color={colors.ink}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </ScalePressable>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel={bookmarked ? '저장 해제' : '저장'}
                accessibilityState={{ selected: bookmarked }}
                onPress={handleToggleBookmark}
                contentStyle={styles.headerIconBtn}
              >
                <Ionicons
                  name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={22}
                  color={colors.ink}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </ScalePressable>
            </View>
          ),
        }}
      />

      <ScrollView
        ref={scrollViewRef}
        style={[styles.container, { backgroundColor: colors.bg }]}
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={64}
        onScroll={handleScroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 영상 히어로 (AppleZoom 전환 타깃, 플레이어 위 덮개 0개) */}
        <View style={{ paddingTop: headerOffset }}>
          {/* 탈출법 영상이 있는 굳히기 기술만 낱말 탭 둘. 플레이어 위에 두어, 장면 줄이 있는 시연 ↔ 없는 탈출법으로
              바꿀 때 플레이어 높이가 달라져도 낱말이 손가락 밑에서 움직이지 않는다(WebView 위 덮개 아님) */}
          {technique.escapeVideoId && technique.videoId && (
            <View style={styles.sourceRow} accessibilityRole="tablist">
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
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => handleSelectVideoSource(opt.value)}
                    style={({ pressed }) => [styles.sourceWord, { opacity: pressed && !active ? 0.6 : 1 }]}
                  >
                    <Text
                      style={[
                        styles.sourceWordText,
                        { color: active ? colors.ink : colors.t2, fontWeight: active ? '700' : '500' },
                      ]}
                      maxFontSizeMultiplier={1.4}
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
            {/* 제목 · 원어와 분류(글자) · 한 줄 설명 · 수련 버튼 */}
            <View style={styles.titleBlock}>
              <View style={styles.titleText}>
                <Text
                  style={[styles.title, { color: colors.ink }]}
                  lineBreakStrategyIOS="hangul-word"
                  accessibilityRole="header"
                >
                  {technique.ko}
                </Text>
                <Text style={[styles.smallText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                  {metaLine}
                  {technique.isForbidden ? (
                    <Text style={{ color: colors.red, fontWeight: '600' }}>{' · 시합 금지'}</Text>
                  ) : null}
                </Text>
              </View>
              {glance && <GlossedText text={glance} style={[styles.bodyText, { color: colors.ink }]} />}
              {technique.nameNote && (
                <Text style={[styles.smallText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                  {technique.nameNote}
                </Text>
              )}

              {/* 도감 ↔ 기록: 오늘 배움 한 번 누르기 + 내 기록으로 건너가기 (청색 글자는 내 기록으로 가는 곳에만) */}
              {(showTodayButton || countLabel) && (
                <View style={styles.matStrip}>
                  {showTodayButton && (
                    <PracticeButton
                      key={technique.id}
                      label="오늘 배움"
                      done={loggedToday}
                      onPress={onToggleToday}
                      accessibilityLabel={
                        loggedToday
                          ? `${technique.ko}, 오늘 도장 기록에서 빼기`
                          : `${technique.ko}, 오늘 도장 기록에 추가`
                      }
                    />
                  )}
                  {countLabel && (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`도장에서 ${logStats.count}번 배움${countMeta ? `, ${countMeta}` : ''}, 기록 보기`}
                      pressRetentionOffset={PRESS_RETENTION_OFFSET}
                      onPress={openLogForTechnique}
                      style={({ pressed }) => [styles.countLink, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Text style={[styles.smallText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                        <Text style={{ color: colors.blueText, fontWeight: '600' }}>{countLabel}</Text>
                        {countMeta ? ` · ${countMeta}` : ''}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.blueText}
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                      />
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            {/* 안전 주의 (high 등급일 때만, 상자 없이 두 가는 선 사이). 줄 고르기는 safety-card.ts */}
            {safetyCard && (
              <View style={[styles.safety, { borderColor: colors.line }]}>
                <View style={styles.safetyHeader}>
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Ionicons name="shield-outline" size={22} color={colors.red} />
                  </View>
                  <Text style={[styles.safetyTitle, { color: colors.red }]} accessibilityRole="header">
                    안전에 주의해야 하는 기술이에요
                  </Text>
                </View>
                {safetyCard.lines.map((line, i) => (
                  <GlossedText
                    key={`${i}-${line}`}
                    text={`• ${line}`}
                    style={[styles.bodyText, { color: colors.ink }]}
                  />
                ))}
                {safetyCard.sides.map((side) => (
                  <View key={side.label} style={styles.safetySide}>
                    <Text style={[styles.safetySideLabel, { color: colors.red }]} maxFontSizeMultiplier={1.4}>
                      {side.label}
                    </Text>
                    {side.lines.map((line, i) => (
                      <GlossedText
                        key={`${i}-${line}`}
                        text={`• ${line}`}
                        style={[styles.bodyText, { color: colors.ink }]}
                      />
                    ))}
                  </View>
                ))}
                {guide && (
                  <SourceLinkRow
                    sourceIds={guide.safety.sourceIds}
                    techniqueId={technique.id}
                    contextLabel={`${technique.ko} · 안전 안내`}
                    onOpenMultiple={openSources}
                  />
                )}
                {safetyCard.moreLabel && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${safetyCard.moreLabel}, 안전 안내와 참고 출처`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={openInfo}
                    style={({ pressed }) => [styles.safetyMore, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text
                      style={[styles.safetyMoreText, { color: colors.red }]}
                      maxFontSizeMultiplier={1.4}
                    >
                      {safetyCard.moreLabel}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.red}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                )}
              </View>
            )}

            {/* 내 메모 (있을 때만, 상자 없이 두 가는 선 사이. 청색 · 빨강 없이 먹과 회색만) */}
            {note && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`내 메모, ${[note.focus, note.memo].filter(Boolean).join(', ')}`}
                accessibilityHint="메모를 고쳐요"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={openNote}
                style={({ pressed }) => [
                  styles.noteBlock,
                  { borderColor: colors.line, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <View style={styles.noteHeader}>
                  <Text style={[styles.noteLabel, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                    내 메모
                  </Text>
                  <Text style={[styles.noteEdit, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                    편집
                  </Text>
                </View>
                {note.focus.length > 0 && (
                  <Text
                    style={[styles.noteFocus, { color: colors.ink }]}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {note.focus}
                  </Text>
                )}
                {note.memo.length > 0 && (
                  <Text
                    style={[styles.bodyText, { color: colors.t2 }]}
                    numberOfLines={3}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {note.memo}
                  </Text>
                )}
              </Pressable>
            )}

            {/* 내용 탭 (내용이 있는 탭만) */}
            {tabOptions.length > 1 && (
              <SegmentedControl options={tabOptions} value={effectiveTab} onChange={setTab} />
            )}

            {effectiveTab === 'steps' && renderStepsTab()}
            {effectiveTab === 'tips' && renderTipsTab()}
            {effectiveTab === 'links' && renderLinksTab()}

            {/* 메모가 없을 때: 조용한 한 줄 (메모가 있으면 위의 내 메모 블록이 대신한다) */}
            {!note && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="내 메모, 집중 포인트 남기기"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={openNote}
                style={({ pressed }) => [styles.infoRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.itemTitle, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                  내 메모 · 집중 포인트 남기기
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.t2}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            )}

            {/* 안전 · 참고 출처 (모달 한 줄) */}
            {hasInfo && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="안전 안내와 참고 출처 보기"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={openInfo}
                style={({ pressed }) => [styles.infoRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.itemTitle, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                  안전 · 참고 출처
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.t2}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            )}

            <Text style={[styles.attributionNote, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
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
  flex1: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 48,
  },
  noVideo: {
    paddingHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.md,
  },
  body: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xl,
    gap: SPACE.section,
  },
  rail: {
    gap: SPACE.xs,
  },
  fadeBlock: {
    gap: SPACE.section,
  },
  railHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 44,
    maxWidth: '100%',
  },
  railName: {
    ...TYPE.small,
    fontWeight: '600',
    flexShrink: 1,
  },
  railScroll: {
    marginHorizontal: -PAGE_MARGIN,
  },
  railContent: {
    paddingHorizontal: PAGE_MARGIN,
    alignItems: 'center',
  },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  railArrow: {
    ...TYPE.small,
    paddingHorizontal: SPACE.sm,
  },
  railWord: {
    minHeight: 44,
    justifyContent: 'center',
  },
  railWordText: {
    ...TYPE.body,
  },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 64,
  },
  nextText: {
    flex: 1,
    gap: 2,
  },
  nextTitle: {
    ...TYPE.head,
  },
  sourceRow: {
    flexDirection: 'row',
    gap: SPACE.xl + SPACE.xs,
    paddingHorizontal: PAGE_MARGIN,
  },
  sourceWord: {
    minHeight: 44,
    justifyContent: 'center',
  },
  sourceWordText: {
    ...TYPE.body,
  },
  titleBlock: {
    gap: SPACE.md,
  },
  titleText: {
    gap: SPACE.xs,
  },
  title: {
    ...TYPE.title,
  },
  smallText: {
    ...TYPE.small,
  },
  smallLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  bodyText: {
    ...TYPE.body,
  },
  headText: {
    ...TYPE.head,
  },
  matStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACE.lg,
    rowGap: SPACE.xs,
    marginTop: SPACE.sm,
  },
  countLink: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  safety: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.xl,
    paddingBottom: SPACE.sm,
    gap: SPACE.sm,
  },
  safetyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginBottom: SPACE.xs,
  },
  safetyTitle: {
    ...TYPE.head,
    flexShrink: 1,
  },
  safetySide: {
    gap: 2,
    marginTop: SPACE.xs,
  },
  safetySideLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  safetyMore: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    marginTop: SPACE.xs,
  },
  safetyMoreText: {
    ...TYPE.body,
    fontWeight: '600',
    flexShrink: 1,
  },
  referenceList: {
    gap: SPACE.sm,
    marginTop: SPACE.md,
  },
  tabBody: {
    gap: SPACE.section,
  },
  plainBlock: {
    gap: SPACE.sm,
  },
  stepList: {
    gap: SPACE.lg,
  },
  stepRow: {
    flexDirection: 'row',
    gap: SPACE.lg,
    minHeight: 44,
  },
  stepNum: {
    ...TYPE.body,
    minWidth: 20,
    fontVariant: ['tabular-nums'],
  },
  stepMain: {
    flex: 1,
    gap: 2,
  },
  stepHeadRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACE.sm,
  },
  stepHead: {
    ...TYPE.body,
    fontWeight: '600',
    flex: 1,
  },
  stepTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  stepTimeText: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  group: {
    gap: SPACE.md,
  },
  itemList: {
    gap: SPACE.md,
  },
  pairItem: {
    gap: 2,
  },
  itemTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  linkList: {
    gap: SPACE.xs,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 56,
    paddingVertical: SPACE.sm,
  },
  linkBody: {
    flex: 1,
    gap: 2,
  },
  linkDesc: {
    ...TYPE.small,
  },
  linkSource: {
    marginTop: -SPACE.xs,
  },
  /** 목록 사진(64) + 간격 뒤, 제목 글줄에 맞춘다 */
  linkSourceIndented: {
    marginTop: -SPACE.xs,
    marginLeft: 64 + SPACE.md,
  },
  noteBlock: {
    minHeight: TAP_MIN,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.lg,
    gap: SPACE.xs,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  noteLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  noteEdit: {
    ...TYPE.small,
    fontWeight: '600',
  },
  noteFocus: {
    ...TYPE.body,
    fontWeight: '700',
  },
  infoRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attributionNote: {
    ...TYPE.cap,
    fontWeight: '400',
    textAlign: 'center',
    paddingHorizontal: SPACE.md,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    ...TYPE.body,
  },
});
