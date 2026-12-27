import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { Link, Stack, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { collectSources, guideFor, guideSourceIds, splitUkeStages } from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import { confusableOf, orderedFor } from '@/data/confusables';
import {
  formatVideoTime,
  marksFor,
  stepMarkForText,
  youtubeThumbnailUrl,
} from '@/data/video-scenes';
import { glanceFromTechnique } from '@/lib/glance';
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
  const headerOffset = insets.top + 52;
  const { recentIds, isBookmarked, toggleBookmark, recordRecent, playlistById, playlists } =
    usePreferences();
  const { setNowPlaying, updateNowPlayingPosition } = useNowPlaying();
  const isFocused = useIsFocused();
  const recentIdsRef = useRef(recentIds);
  recentIdsRef.current = recentIds;
  const playerRef = useRef<YoutubeVideoPlayerHandle>(null);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bookmarkScale = useRef(new Animated.Value(1)).current;

  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const defense = id ? defenseFor(id) : undefined;
  const confusable = id ? confusableOf(id) : undefined;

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
  const prevTechnique = queue.prevId ? byId(queue.prevId) : undefined;
  const nextTechnique = queue.nextId ? byId(queue.nextId) : undefined;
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
  const isHighSafety = guide?.safety.level === 'high';
  const ukeSplit = guide ? splitUkeStages(guide.safety.forUke) : null;
  const hasInfo =
    Boolean(
      guide &&
        (guide.safety.forUke.length > 0 ||
          guide.safety.forTori.length > 0 ||
          guide.entry.keyPoints.length > 0),
    ) ||
    guideSourceList.length > 0 ||
    defenseSourceList.length > 0;

  const openCompare = () => {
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

  const goToQueueItem = (targetId: string | undefined) => {
    if (!targetId || !activePlaylist) return;
    void Haptics.selectionAsync();
    router.replace({
      pathname: '/technique/[id]',
      params: { id: targetId, playlistId: activePlaylist.id },
    });
  };

  const renderQueueStrip = () => {
    if (!activePlaylist || queue.index < 0) return null;
    const total = activePlaylist.techniqueIds.length;
    const position = `${queue.index + 1}/${total}`;
    return (
      <View style={[styles.queueStrip, { backgroundColor: colors.surfaceSecondary }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${activePlaylist.name} 연결 세트, ${total}개 중 ${queue.index + 1}번째. 세트 보기`}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => router.push(`/playlist/${activePlaylist.id}`)}
          style={({ pressed }) => [styles.queueInfo, { opacity: pressed ? 0.6 : 1 }]}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Ionicons name="albums-outline" size={16} color={colors.textSecondary} />
          </View>
          <Text
            style={[styles.queueName, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {activePlaylist.name}
          </Text>
          <Text
            style={[styles.queuePos, { color: colors.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            {position}
          </Text>
        </Pressable>
        <View style={styles.queueControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              prevTechnique ? `이전 연결 기술, ${prevTechnique.ko}` : '이전 연결 기술 없음'
            }
            accessibilityState={{ disabled: !prevTechnique }}
            disabled={!prevTechnique}
            hitSlop={6}
            onPress={() => goToQueueItem(prevTechnique?.id)}
            style={({ pressed }) => [
              styles.queueIconBtn,
              { opacity: !prevTechnique ? 0.32 : pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons
              name="play-skip-back"
              size={17}
              color={colors.accent}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              nextTechnique ? `다음 연결 기술, ${nextTechnique.ko}` : '마지막 연결 기술'
            }
            accessibilityState={{ disabled: !nextTechnique }}
            disabled={!nextTechnique}
            hitSlop={6}
            onPress={() => goToQueueItem(nextTechnique?.id)}
            style={({ pressed }) => [
              styles.queueNextPill,
              {
                backgroundColor: nextTechnique ? colors.accent : 'transparent',
                opacity: pressed ? 0.76 : 1,
              },
            ]}
          >
            {nextTechnique ? (
              <Text
                style={[styles.queueNextText, { color: colors.onAccent }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                다음: {nextTechnique.ko} ›
              </Text>
            ) : (
              <Text
                style={[styles.queueNextText, { color: colors.textTertiary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                마지막
              </Text>
            )}
          </Pressable>
        </View>
      </View>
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
      ) : (
        <GlossedText
          text={technique.description ?? '아직 정리된 설명이 없어요. 영상을 천천히 살펴보세요.'}
          style={[styles.stepBody, { color: colors.textSecondary }]}
        />
      )}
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
  }) => (
    <Pressable
      key={opts.key}
      disabled={!opts.target}
      accessibilityRole={opts.target ? 'button' : undefined}
      accessibilityLabel={opts.target ? `${opts.target.ko} 상세 보기` : undefined}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => {
        if (!opts.target) return;
        router.push(`/technique/${opts.target.id}`);
      }}
      style={({ pressed }) => [
        styles.linkCard,
        {
          backgroundColor: colors.surfaceSecondary,
          opacity: pressed && opts.target ? 0.76 : 1,
        },
      ]}
    >
      {opts.target && <LinkThumb technique={opts.target} />}
      <View style={styles.linkBody}>
        <Text
          style={[styles.cardTitle, { color: colors.text }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {opts.title}
        </Text>
        {opts.desc}
      </View>
      {opts.target && (
        <Ionicons
          name="chevron-forward"
          size={16}
          color={colors.textTertiary}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      )}
    </Pressable>
  );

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

          <Link.AppleZoomTarget>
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
          </Link.AppleZoomTarget>
        </View>

        <View style={styles.body}>
          {/* 연결 세트 큐 (세트로 열었을 때만) */}
          {renderQueueStrip()}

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

          {/* 안전 주의 (high 등급일 때만) */}
          {isHighSafety && guide && (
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
              onPress={() =>
                router.push({ pathname: '/technique-info', params: { id: technique.id } })
              }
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
  queueStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingLeft: SPACE.md,
    paddingRight: 6,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    gap: SPACE.sm,
  },
  queueInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  queueName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  queuePos: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  queueControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 1,
  },
  queueIconBtn: {
    minWidth: 36,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueNextPill: {
    minHeight: 34,
    maxWidth: 168,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueNextText: {
    fontSize: 13.5,
    fontWeight: '700',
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
