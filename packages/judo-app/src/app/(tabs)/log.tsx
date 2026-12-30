import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { EASE_OUT, FADE_MS, FILL_MS, PRESS, SETTLE, releaseVelocity } from '@/lib/motion';
import { takeFirstRecordFill } from '@/lib/practice-fill';
import { PracticeButton } from '@/components/PracticeButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { useScrollToTopOnReselect, useTabContentBottomPadding } from '@/lib/tab-bar';
import {
  buildMonthGrid,
  buildRollingWeeksGrid,
  categoryCoverage,
  overallTrainingStats,
  formatDateHeading,
  FUNDAMENTAL_SHORT_LABEL,
  latestLoggedDateInMonth,
  monthSummary,
  techniqueLogStats,
  toDateKey,
} from '@/lib/training-logs';
import { MAX_PLAYLISTS } from '@/lib/storage';
import { sortedTechniqueNotes, type TechniqueNote } from '@/lib/technique-notes';
import { DISABLED_OPACITY, PAGE_MARGIN, RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import type { Technique } from '@/types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const SET_MAX_TECHNIQUES = 6;
/** 전체 기간 자주 배운 기술: 처음에는 이만큼만, 「더 보기」로 나머지 */
const ALL_TIME_PREVIEW = 8;
/** 수련 통계 분류 이름 칸 (기본 글자 크기). 큰 글자에서는 글자 배율만큼 넓혀 「누워메치기 · 뒤」가 잘리지 않게 */
const COVERAGE_LABEL_WIDTH = 104;
const COVERAGE_COUNT_WIDTH = 40;
const COVERAGE_MAX_FONT_SCALE = 1.4;

type SummaryMode = 'month' | 'all';
const SUMMARY_MODES = [
  { value: 'month', label: '이번 달' },
  { value: 'all', label: '전체' },
] as const;
/** 가로 스와이프로 인정하기 시작하는 이동량(pt). 세로 스크롤과 겹치지 않게 기울기도 함께 본다. */
const SWIPE_CAPTURE_DX = 16;
const SWIPE_DOMINANCE = 1.4;
/** 손을 뗄 때 이 이상 움직였으면 달을 넘긴다. */
const SWIPE_COMMIT_DX = 44;
/** 거리가 모자라도 이 속도(pt/ms) 이상으로 튕기면 달을 넘긴다. */
const SWIPE_COMMIT_VX = 0.35;
/** 튕기기로 인정하는 최소 이동량(pt). 탭 떨림은 넘기지 않는다. */
const SWIPE_FLICK_MIN_DX = 14;
const MONTH_ENTER_MS = FADE_MS;
/** 들어오는 달이 출발하는 가로 오프셋(pt) */
const MONTH_ENTER_OFFSET = 18;
/** 임계 감쇠 SETTLE 복귀: 오버슈트 없이 제자리로, 다시 잡아도 끊기지 않는다. */
const GRID_SPRING = { ...SETTLE, useNativeDriver: true } as const;

/** iOS 스크롤 끝 고무줄 저항: 끌수록 덜 따라오지만 벽처럼 멈추지는 않는다. */
function rubberband(offset: number, dimension: number, constant: number): number {
  const magnitude = Math.abs(offset);
  return (1 - 1 / ((magnitude * constant) / dimension + 1)) * dimension * Math.sign(offset);
}

function touchCount(e: { nativeEvent: { touches?: readonly unknown[] } }): number {
  return e.nativeEvent.touches?.length ?? 1;
}

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** 달력 칸 원 지름과 고른 날 바깥 고리 */
const DAY_DISC = 38;
const DAY_RING_GAP = 2;
const DAY_RING = 2;
/** 잔디 칸: 폭을 꽉 채우는 12열 정사각형, 모서리 3, 간격 3 (지나가는 표시는 둥글리지 않는다) */
const HEAT_GAP = 3;

function openDay(dateKey: string) {
  router.push({ pathname: '/log-day', params: { date: dateKey } });
}

function openTechnique(id: string) {
  router.push({ pathname: '/technique/[id]', params: { id, from: 'log' } });
}

/**
 * 달력 날짜 원. 다녀온 날은 청색 원(흰 글자). 첫 기록을 막 얻은 날은 한 번만 물든다
 * (고리 크기에서 커지며 짙어짐, 동작 줄이기에서는 불투명도만).
 */
function DayDisc({
  visited,
  fillToken,
  reducedMotion,
  color,
}: {
  visited: boolean;
  fillToken: number;
  reducedMotion: boolean;
  color: string;
}) {
  const grow = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const lastToken = useRef(fillToken);
  useEffect(() => {
    if (lastToken.current === fillToken) return;
    lastToken.current = fillToken;
    if (!visited) return;
    grow.stopAnimation();
    fade.stopAnimation();
    if (reducedMotion) {
      grow.setValue(1);
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: FADE_MS, easing: EASE_OUT, useNativeDriver: true }).start();
      return;
    }
    grow.setValue(0.55);
    fade.setValue(1);
    Animated.timing(grow, { toValue: 1, duration: FILL_MS, easing: EASE_OUT, useNativeDriver: true }).start();
  }, [fillToken, visited, reducedMotion, grow, fade]);
  if (!visited) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.dayDiscFill,
        { backgroundColor: color, opacity: fade, transform: [{ scale: grow }] },
      ]}
    />
  );
}

/**
 * 「기록」 탭: 한 달 달력 + 고른 날의 태그 · 한 줄 메모 + 배운 기술(이번 달 · 전체)
 * + 최근 12주 + 수련 통계 + 내 메모. 연속 기록 · 알림 없이, 날짜를 누르고 태그를 누르면 끝.
 */
export default function LogScreen() {
  const colors = useThemeColors();
  const isFocused = useIsFocused();
  const { trainingLogs, techniqueNotes, createPlaylist } = usePreferences();
  const bottomPadding = useTabContentBottomPadding();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollToTop = useScrollToTopOnReselect('log', scrollRef);
  /** 지금 스크롤 위치와 달력 맨 위 (스크롤 내용 기준) */
  const scrollYRef = useRef(0);
  const calendarYRef = useRef(0);
  /** 늘리면 다음 커밋 뒤 달력(과 필터 배너)이 보이도록 스크롤한다 */
  const [revealNonce, setRevealNonce] = useState(0);
  /** 필터 배너 높이(간격 포함)와 아래쪽 끝 (스크롤 내용 기준) */
  const bannerRef = useRef({ height: 0, bottom: 0 });
  /** 화면 위쪽 밖에서 배너가 빠질 때 그만큼 스크롤을 당겨 내용이 손가락 밑에서 밀리지 않게 */
  const compensateRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const { filterTechId: filterTechIdParam, filterNonce } = useLocalSearchParams<{
    filterTechId?: string;
    filterNonce?: string;
  }>();

  // 자정을 넘겨 다시 돌아와도 오늘이 맞도록 포커스마다 다시 계산한다.
  const today = useMemo(() => new Date(), [isFocused]);
  const todayKey = toDateKey(today);
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth() + 1;

  const [view, setView] = useState({ year: todayYear, month: todayMonth });
  // 물듦: 방금 첫 기록을 얻은 날이 있으면 기록 탭에 돌아온 그때 한 번만 (그 칸과 오늘 기록 버튼)
  const [fillDay, setFillDay] = useState<{ key: string; token: number } | null>(null);
  const [todayFillToken, setTodayFillToken] = useState(0);
  useEffect(() => {
    if (!isFocused) return;
    const key = takeFirstRecordFill();
    if (!key) return;
    setFillDay((prev) => ({ key, token: (prev?.token ?? 0) + 1 }));
    if (key === toDateKey(new Date())) setTodayFillToken((n) => n + 1);
  }, [isFocused]);
  /** null이면 기록 없는 지난 달을 보고 있는 중 */
  const [selectedKey, setSelectedKey] = useState<string | null>(todayKey);
  /** 고른 기술이 든 날만 또렷하게 보여 준다 */
  const [filterTechId, setFilterTechId] = useState<string | null>(null);
  const filterTech = filterTechId ? byId(filterTechId) : undefined;
  const filterStats = useMemo(
    () => (filterTechId ? techniqueLogStats(trainingLogs, filterTechId) : null),
    [trainingLogs, filterTechId],
  );
  const heatmap = useMemo(() => buildRollingWeeksGrid(trainingLogs, today, 12), [trainingLogs, today]);
  const overall = useMemo(() => overallTrainingStats(trainingLogs, today), [trainingLogs, today]);
  const coverage = useMemo(() => categoryCoverage(trainingLogs), [trainingLogs]);
  const notedTechniques = useMemo(
    () =>
      sortedTechniqueNotes(techniqueNotes)
        .map(({ techniqueId, note }) => ({ technique: byId(techniqueId), note }))
        .filter((x): x is { technique: Technique; note: TechniqueNote } => x.technique !== undefined),
    [techniqueNotes],
  );
  const { fontScale } = useWindowDimensions();
  const coverageScale = Math.min(Math.max(fontScale, 1), COVERAGE_MAX_FONT_SCALE);
  const coverageLabelWidth = Math.ceil(COVERAGE_LABEL_WIDTH * coverageScale);
  // 「6/11」처럼 넓은 수에서도 막대 끝이 줄마다 같은 자리에 오도록
  const coverageCountWidth = Math.ceil(COVERAGE_COUNT_WIDTH * coverageScale);
  const [summaryMode, setSummaryMode] = useState<SummaryMode>('month');
  const [allExpanded, setAllExpanded] = useState(false);

  // 도감의 「도장에서 N번 · 11/14 ›」에서 왔으면 그 기술로 거르고 마지막으로 배운 날로 간다.
  const trainingLogsRef = useRef(trainingLogs);
  trainingLogsRef.current = trainingLogs;
  useEffect(() => {
    if (typeof filterTechIdParam !== 'string' || !byId(filterTechIdParam)) return;
    setFilterTechId(filterTechIdParam);
    const { lastDate } = techniqueLogStats(trainingLogsRef.current, filterTechIdParam);
    if (lastDate) {
      const [y, m] = lastDate.split('-').map(Number);
      setView({ year: y, month: m });
      setSelectedKey(lastDate);
    }
  }, [filterTechIdParam, filterNonce]);

  const isCurrentMonth = view.year === todayYear && view.month === todayMonth;
  const grid = useMemo(() => buildMonthGrid(view.year, view.month), [view]);
  // 402pt · 430pt에서 100/7% + flexWrap은 Yoga float32 오차로 7번째 칸(토요일)이 다음 줄로 밀린다.
  const weeks = useMemo(() => {
    const rows: (typeof grid)[] = [];
    for (let i = 0; i < grid.length; i += 7) rows.push(grid.slice(i, i + 7));
    return rows;
  }, [grid]);
  const summary = useMemo(
    () => monthSummary(trainingLogs, view.year, view.month),
    [trainingLogs, view],
  );
  const selectedLog =
    selectedKey !== null && Object.prototype.hasOwnProperty.call(trainingLogs, selectedKey)
      ? trainingLogs[selectedKey]
      : undefined;

  const gridOpacity = useRef(new Animated.Value(1)).current;
  /** 달력 격자의 가로 끌기 오프셋 (오른쪽 +) */
  const gridDragX = useRef(new Animated.Value(0)).current;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  /** 제자리로. 놓을 때의 손가락 속도(pt/s)를 이어받는다. 동작 줄이기에서는 바로 */
  const springGridBack = (velocity = 0) => {
    gridDragX.stopAnimation();
    if (reducedMotionRef.current) {
      gridDragX.setValue(0);
      return;
    }
    Animated.spring(gridDragX, { toValue: 0, velocity, ...GRID_SPRING }).start();
  };

  /** 새 달이 넘긴 방향에서 살짝 밀려 들어온다. 동작 줄이기에서는 바로 바뀐다. */
  const enterGrid = (delta: number) => {
    gridOpacity.stopAnimation();
    gridDragX.stopAnimation();
    if (reducedMotionRef.current) {
      gridDragX.setValue(0);
      gridOpacity.setValue(1);
      return;
    }
    gridOpacity.setValue(0.65);
    gridDragX.setValue(delta > 0 ? MONTH_ENTER_OFFSET : -MONTH_ENTER_OFFSET);
    const timing = { duration: MONTH_ENTER_MS, easing: EASE_OUT, useNativeDriver: true };
    Animated.parallel([
      Animated.timing(gridOpacity, { toValue: 1, ...timing }),
      Animated.timing(gridDragX, { toValue: 0, ...timing }),
    ]).start();
  };

  const shiftMonth = (delta: number, _source?: 'swipe' | 'button') => {
    // 화살표든 밀기든 달이 바뀔 때 딱 한 번
    void Haptics.selectionAsync();
    enterGrid(delta);
    const d = new Date(view.year, view.month - 1 + delta, 1);
    const nextYear = d.getFullYear();
    const nextMonth = d.getMonth() + 1;
    setView({ year: nextYear, month: nextMonth });
    // 달을 넘기면 고른 날도 그 달 안으로: 이번 달은 오늘, 지난 달은 마지막 기록일, 없으면 비운다.
    if (nextYear === todayYear && nextMonth === todayMonth) {
      setSelectedKey(todayKey);
    } else {
      setSelectedKey(latestLoggedDateInMonth(trainingLogs, nextYear, nextMonth));
    }
  };

  // PanResponder는 한 번만 만들므로 최신 값은 ref로 읽는다.
  const isCurrentMonthRef = useRef(isCurrentMonth);
  isCurrentMonthRef.current = isCurrentMonth;
  const shiftMonthRef = useRef(shiftMonth);
  shiftMonthRef.current = shiftMonth;
  const springGridBackRef = useRef(springGridBack);
  springGridBackRef.current = springGridBack;

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (e, g) =>
          touchCount(e) <= 1 &&
          Math.abs(g.dx) > SWIPE_CAPTURE_DX &&
          Math.abs(g.dx) > Math.abs(g.dy) * SWIPE_DOMINANCE,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          // 들어오는 중이거나 복귀 중인 격자를 그 자리에서 다시 잡는다.
          gridDragX.stopAnimation();
        },
        onPanResponderMove: (e, g) => {
          // 두 번째 손가락이 닿으면 중심점이 튀므로 무시한다.
          if (touchCount(e) > 1) return;
          if (reducedMotionRef.current) return;
          if (g.dx < 0 && isCurrentMonthRef.current) {
            // 미래 달은 없다: 단단한 경계 저항으로 끝이라는 걸 손에 알려 준다.
            gridDragX.setValue(rubberband(g.dx, 28, 0.28));
          } else {
            gridDragX.setValue(rubberband(g.dx, 72, 0.55));
          }
        },
        onPanResponderRelease: (_e, g) => {
          const forward =
            g.dx <= -SWIPE_COMMIT_DX || (g.dx < -SWIPE_FLICK_MIN_DX && g.vx <= -SWIPE_COMMIT_VX);
          const backward =
            g.dx >= SWIPE_COMMIT_DX || (g.dx > SWIPE_FLICK_MIN_DX && g.vx >= SWIPE_COMMIT_VX);
          if (forward) {
            if (isCurrentMonthRef.current) {
              springGridBackRef.current(releaseVelocity(g.vx));
              return;
            }
            shiftMonthRef.current(1, 'swipe');
          } else if (backward) {
            shiftMonthRef.current(-1, 'swipe');
          } else {
            springGridBackRef.current(releaseVelocity(g.vx));
          }
        },
        onPanResponderTerminate: (_e, g) => {
          springGridBackRef.current(releaseVelocity(g.vx));
        },
      }),
    [gridDragX],
  );

  useEffect(
    () => () => {
      gridOpacity.stopAnimation();
      gridDragX.stopAnimation();
    },
    [gridOpacity, gridDragX],
  );

  const goToday = () => {
    setView({ year: todayYear, month: todayMonth });
    setSelectedKey(todayKey);
  };

  const toggleFilter = (techniqueId: string, jumpToDate?: string) => {
    const turningOn = filterTechId !== techniqueId;
    // 전체 목록에서 켰는데 마지막으로 배운 날이 보던 달 밖이면 그 달 · 그날로 간다.
    if (turningOn && jumpToDate) {
      const [y, m] = jumpToDate.split('-').map(Number);
      if (y !== view.year || m !== view.month) {
        enterGrid(jumpToDate < `${view.year}-${String(view.month).padStart(2, '0')}` ? -1 : 1);
        setView({ year: y, month: m });
        setSelectedKey(jumpToDate);
      }
    }
    if (!turningOn && scrollYRef.current > bannerRef.current.bottom) {
      compensateRef.current = bannerRef.current.height;
    }
    setFilterTechId(turningOn ? techniqueId : null);
    // 켤 때는 배너가 화면 위쪽 밖에 생기므로 달력과 배너를 보여 준다. 끌 때는 보던 자리를 지킨다.
    if (turningOn) setRevealNonce((n) => n + 1);
  };

  // 배너가 빠진 커밋 직후, 그리기 전에 같은 높이만큼 스크롤을 당긴다.
  useLayoutEffect(() => {
    const dy = compensateRef.current;
    if (filterTechId !== null || dy === 0) return;
    compensateRef.current = 0;
    const y = Math.max(0, scrollYRef.current - dy);
    scrollYRef.current = y;
    scrollRef.current?.scrollTo({ y, animated: false });
  }, [filterTechId]);

  // 달력이 화면 위쪽 밖에 있을 때만 끌어내린다. 동작 줄이기에서는 애니메이션 없이.
  useEffect(() => {
    if (revealNonce === 0) return;
    const frame = requestAnimationFrame(() => {
      const target = Math.max(0, calendarYRef.current - SPACE.sm);
      if (scrollYRef.current > target) {
        scrollRef.current?.scrollTo({ y: target, animated: !reducedMotion });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [revealNonce, reducedMotion]);

  const clearFilter = () => {
    setFilterTechId(null);
  };

  const openHeatmapDay = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    if (y !== view.year || m !== view.month) {
      enterGrid(dateKey < `${view.year}-${String(view.month).padStart(2, '0')}` ? -1 : 1);
      setView({ year: y, month: m });
    }
    setSelectedKey(dateKey);
    // 고른 날은 달력과 그 아래 카드에 보이므로, 화면 위쪽 밖이면 끌어내려 결과를 보여 준다.
    setRevealNonce((n) => n + 1);
  };

  const selectDay = (dateKey: string) => {
    if (dateKey > todayKey) return;
    setSelectedKey(dateKey);
  };

  const topTechniques = useMemo(
    () =>
      summary.topTechniques
        .map(({ techniqueId, count }) => ({ technique: byId(techniqueId), count }))
        .filter((x): x is { technique: Technique; count: number } => x.technique !== undefined),
    [summary.topTechniques],
  );

  const allTimeTechniques = useMemo(
    () =>
      overall.topTechniques
        .map(({ techniqueId, count, lastDate }) => ({ technique: byId(techniqueId), count, lastDate }))
        .filter(
          (x): x is { technique: Technique; count: number; lastDate: string } => x.technique !== undefined,
        ),
    [overall.topTechniques],
  );
  const allMode = summaryMode === 'all' && overall.totalVisits > 0;
  const summaryList: Array<{ technique: Technique; count: number; lastDate?: string }> = allMode
    ? allTimeTechniques
    : topTechniques;
  const visibleSummary =
    allMode && !allExpanded ? summaryList.slice(0, ALL_TIME_PREVIEW) : summaryList;

  const makeSet = () => {
    const ids = summaryList.slice(0, SET_MAX_TECHNIQUES).map((x) => x.technique.id);
    const created = createPlaylist(allMode ? '자주 배운 기술' : `${view.month}월 배운 기술`, ids);
    if (!created) {
      Alert.alert(
        '세트가 가득 찼어요',
        `연결 세트는 ${MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 시도해 주세요.`,
      );
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push({ pathname: '/playlist/[id]', params: { id: created.id, from: 'log' } });
  };

  const selectedTechniques = (selectedLog?.techniqueIds ?? [])
    .map(byId)
    .filter((t): t is Technique => t !== undefined);
  const selectedFundamentals = selectedLog?.fundamentalIds ?? [];
  const selectedTagCount = selectedTechniques.length + selectedFundamentals.length;
  const todayLogged = Object.prototype.hasOwnProperty.call(trainingLogs, todayKey);
  const summaryTitle = allMode
    ? '자주 배운 기술'
    : isCurrentMonth
      ? '이번 달 배운 기술'
      : `${view.month}월 배운 기술`;
  const monthModeLabel = isCurrentMonth ? '이번 달' : `${view.month}월`;
  const monthLabel = view.year === todayYear ? `${view.month}월` : `${view.year}년 ${view.month}월`;
  // 이번 달이 통째로 비어 있으면 고른 날 대신 달 안내 한 줄만 (처음 쓰는 사람의 출발점)
  const monthIsEmpty = summary.visitCount === 0;
  const showMonthEmpty = selectedKey === null || (monthIsEmpty && selectedKey === todayKey && !selectedLog);

  // 잔디 아래 달 이름: 그 달이 시작되는 첫 열에만
  const monthStarts = heatmap.columns
    .map((column, i) => {
      const month = Number(column[0]?.dateKey.slice(5, 7));
      const prev = i > 0 ? Number(heatmap.columns[i - 1]?.[0]?.dateKey.slice(5, 7)) : NaN;
      return month !== prev ? { i, label: `${month}월` } : null;
    })
    .filter((x): x is { i: number; label: string } => x !== null)
    // 첫 열이 달 중간이면 바로 다음 달 이름과 겹치니 뺀다
    .filter((x, idx, arr) => !(idx === 0 && arr[1] && arr[1].i - x.i < 3));
  // 잔디와 같은 12열에 맞춘 달 이름 (열마다 하나, 없으면 빈 칸)
  const heatmapMonthLabels = heatmap.columns.map(
    (_c, i) => monthStarts.find((m) => m.i === i)?.label ?? null,
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        {...scrollToTop}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
          scrollToTop.onScroll(e);
        }}
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{
          paddingHorizontal: PAGE_MARGIN,
          gap: SPACE.section,
          paddingBottom: bottomPadding,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 제목 + 오늘 기록 (하기 전 회색 고리, 한 뒤 청색 체크) */}
        <View style={styles.titleRow}>
          <Text
            style={[styles.screenTitle, { color: colors.ink }]}
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            기록
          </Text>
          <PracticeButton
            label="오늘 기록"
            done={todayLogged}
            animate={false}
            fillToken={todayFillToken}
            onPress={() => openDay(todayKey)}
            accessibilityLabel={todayLogged ? '오늘 도장 기록 있음, 편집' : '오늘 도장 기록하기'}
          />
        </View>

        {/* 1. 한 달 달력 */}
        <View
          style={styles.calendar}
          onLayout={(e) => {
            calendarYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <View style={styles.monthBar}>
            <View
              style={styles.monthTitleWrap}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`${view.year}년 ${view.month}월${summary.visitCount > 0 ? `, 도장 ${summary.visitCount}회` : ''}`}
            >
              <Text style={[styles.monthTitle, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                {monthLabel}
                {summary.visitCount > 0 ? (
                  <Text style={[styles.monthCount, { color: colors.t2 }]}>{`  ${summary.visitCount}회`}</Text>
                ) : null}
              </Text>
            </View>
            {!isCurrentMonth && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="이번 달로 돌아가기"
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={goToday}
                style={({ pressed }) => [styles.textBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.textBtnText, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                  오늘
                </Text>
              </Pressable>
            )}
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="이전 달"
              onPress={() => shiftMonth(-1, 'button')}
              style={styles.monthArrow}
            >
              <Ionicons name="chevron-back" size={22} color={colors.ink} {...HIDDEN_FROM_A11Y} />
            </ScalePressable>
            <ScalePressable
              accessibilityRole="button"
              accessibilityLabel="다음 달"
              accessibilityState={{ disabled: isCurrentMonth }}
              disabled={isCurrentMonth}
              onPress={() => shiftMonth(1, 'button')}
              style={[styles.monthArrow, { opacity: isCurrentMonth ? DISABLED_OPACITY : 1 }]}
            >
              <Ionicons name="chevron-forward" size={22} color={colors.ink} {...HIDDEN_FROM_A11Y} />
            </ScalePressable>
          </View>

          {filterTech && filterStats && (
            <View
              style={styles.filterRow}
              onLayout={(e) => {
                const { y, height } = e.nativeEvent.layout;
                // 달력 안 간격(gap)만큼 더 빠진다
                bannerRef.current = {
                  height: height + CALENDAR_GAP,
                  bottom: calendarYRef.current + y + height,
                };
              }}
            >
              <Text
                style={[styles.filterText, { color: colors.ink }]}
                numberOfLines={2}
                maxFontSizeMultiplier={1.4}
              >
                {`${filterTech.ko}만 보는 중 · ${filterStats.count}회`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`필터 중인 ${filterTech.ko} 기술 보기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openTechnique(filterTech.id)}
                style={({ pressed }) => [styles.textBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.textBtnText, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                  기술 보기
                </Text>
              </Pressable>
              <ScalePressable
                accessibilityRole="button"
                accessibilityLabel="기술 필터 지우기"
                onPress={clearFilter}
                style={styles.iconBtn}
              >
                <Ionicons name="close" size={20} color={colors.t2} {...HIDDEN_FROM_A11Y} />
              </ScalePressable>
            </View>
          )}

          <View style={styles.weekRow} {...HIDDEN_FROM_A11Y}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekday, { color: colors.t2 }]} maxFontSizeMultiplier={1.3}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.gridClip}>
            <Animated.View
              style={[styles.grid, { opacity: gridOpacity, transform: [{ translateX: gridDragX }] }]}
              {...swipeResponder.panHandlers}
            >
              {weeks.map((week, wIdx) => (
                <View key={`w-${wIdx}`} style={styles.weekGridRow}>
                  {week.map((cell, dIdx) => {
                    if (!cell) return <View key={`pad-${wIdx}-${dIdx}`} style={styles.cell} />;
                    const log = Object.prototype.hasOwnProperty.call(trainingLogs, cell.dateKey)
                      ? trainingLogs[cell.dateKey]
                      : undefined;
                    const isFuture = cell.dateKey > todayKey;
                    const isSelected = cell.dateKey === selectedKey;
                    const isToday = cell.dateKey === todayKey;
                    const hasFilterTech = Boolean(
                      filterTechId && log && log.techniqueIds.includes(filterTechId),
                    );
                    // 필터 중에는 그 기술을 배운 날만 청색
                    const blueDay = Boolean(log) && (!filterTechId || hasFilterTech);
                    const numColor = blueDay ? colors.onBlue : isFuture ? colors.t2 : colors.ink;
                    // 오늘(기록 전)은 안쪽 먹색 고리. 고른 날은 바깥 고리 (다녀온 날이면 청색, 아니면 먹색)
                    const todayRing = isToday && !blueDay;
                    const outerRing = isSelected && !todayRing;
                    return (
                      <Pressable
                        key={cell.dateKey}
                        accessibilityRole="button"
                        accessibilityLabel={`${formatDateHeading(cell.dateKey)}${isToday ? ', 오늘' : ''}${log ? ', 기록 있음' : ''}${hasFilterTech && filterTech ? `, ${filterTech.ko} 배움` : ''}`}
                        accessibilityState={{ selected: isSelected, disabled: isFuture }}
                        disabled={isFuture}
                        onPress={() => selectDay(cell.dateKey)}
                        style={styles.cell}
                      >
                        {({ pressed }) => (
                          <View
                            style={[
                              styles.dayRing,
                              outerRing ? { borderColor: blueDay ? colors.blue : colors.ink } : null,
                              isFuture ? { opacity: DISABLED_OPACITY } : null,
                              pressed && !isFuture && !reducedMotion
                                ? { transform: [{ scale: PRESS.scale }] }
                                : pressed && !isFuture
                                  ? { opacity: 0.6 }
                                  : null,
                            ]}
                          >
                            <View
                              style={[
                                styles.dayDisc,
                                todayRing ? { borderWidth: 1.5, borderColor: colors.ink } : null,
                              ]}
                            >
                              <DayDisc
                                visited={blueDay}
                                fillToken={fillDay?.key === cell.dateKey ? fillDay.token : 0}
                                reducedMotion={reducedMotion}
                                color={colors.blue}
                              />
                              <Text
                                style={[
                                  styles.dayNum,
                                  { color: numColor, fontWeight: blueDay || isToday ? '600' : '400' },
                                ]}
                                maxFontSizeMultiplier={1.2}
                              >
                                {cell.day}
                              </Text>
                            </View>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </Animated.View>
          </View>
        </View>

        {/* 2. 고른 날 (상자 없이). 비어 있는 달이면 달 안내 한 줄 */}
        {showMonthEmpty ? (
          <Text style={[styles.bodyText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
            이 달 기록이 없어요. 날짜를 눌러 기록할 수 있어요.
          </Text>
        ) : selectedKey !== null ? (
          <View style={styles.daySection}>
            <View style={styles.dayTop}>
              <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
                {formatDateHeading(selectedKey)}
              </Text>
              {selectedLog && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDateHeading(selectedKey)} 기록 편집`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  style={({ pressed }) => [styles.textBtn, { opacity: pressed ? 0.6 : 1 }]}
                  onPress={() => openDay(selectedKey)}
                >
                  <Text style={[styles.textBtnText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                    편집
                  </Text>
                </Pressable>
              )}
            </View>

            {selectedLog?.note ? (
              <Text
                style={[styles.bodyText, styles.dayNote, { color: colors.t2 }]}
                lineBreakStrategyIOS="hangul-word"
                accessibilityLabel={`한 줄 메모, ${selectedLog.note}`}
              >
                {selectedLog.note}
              </Text>
            ) : null}

            {selectedLog && selectedTagCount > 0 && (
              <View>
                {selectedTechniques.map((t) => (
                  <Pressable
                    key={t.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.ko} 기술 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => openTechnique(t.id)}
                    style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.rowText, { color: colors.ink }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
                      <Text style={styles.rowName}>{t.ko}</Text>
                      <Text style={[styles.rowMeta, { color: colors.t2 }]}>{`  ${CATEGORY_LABEL[t.category]}`}</Text>
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
                  </Pressable>
                ))}
                {selectedFundamentals.map((fid) => (
                  <Pressable
                    key={fid}
                    accessibilityRole="button"
                    accessibilityLabel={`기초 ${FUNDAMENTAL_SHORT_LABEL[fid] ?? fid} 보기`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() =>
                      router.push({ pathname: '/basics', params: { fundamentalId: fid, from: 'log' } })
                    }
                    style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.rowText, { color: colors.ink }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
                      <Text style={styles.rowName}>{FUNDAMENTAL_SHORT_LABEL[fid] ?? fid}</Text>
                      <Text style={[styles.rowMeta, { color: colors.t2 }]}>{'  기초'}</Text>
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
                  </Pressable>
                ))}
              </View>
            )}

            {selectedLog && selectedTagCount === 0 && (
              <View style={styles.quietBlock}>
                <Text style={[styles.bodyText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                  도장 출석을 기록했어요
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="배운 기술 태그 추가"
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  style={({ pressed }) => [styles.textBtn, styles.alignStart, { opacity: pressed ? 0.6 : 1 }]}
                  onPress={() => openDay(selectedKey)}
                >
                  <Ionicons name="add" size={20} color={colors.ink} {...HIDDEN_FROM_A11Y} />
                  <Text style={[styles.textBtnText, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                    배운 기술 태그 추가
                  </Text>
                </Pressable>
              </View>
            )}

            {!selectedLog && (
              <View style={styles.quietBlock}>
                <Text style={[styles.bodyText, { color: colors.t2 }]}>기록이 없어요</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDateHeading(selectedKey)} 도장 기록하기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  style={({ pressed }) => [styles.textBtn, styles.alignStart, { opacity: pressed ? 0.6 : 1 }]}
                  onPress={() => openDay(selectedKey)}
                >
                  <Ionicons name="add" size={20} color={colors.ink} {...HIDDEN_FROM_A11Y} />
                  <Text style={[styles.textBtnText, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                    이날 도장 기록
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}

        {/* 3. 배운 기술: 이번 달 · 전체 (줄을 누르면 달력에서 그 기술만) */}
        {(topTechniques.length > 0 || overall.totalVisits > 0) && (
          <View style={styles.summary}>
            <View style={styles.summaryHeader}>
              <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
                {summaryTitle}
              </Text>
              {summaryList.length >= 2 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${allMode ? '자주' : `${view.month}월`} 배운 기술로 연결 세트 만들기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  style={({ pressed }) => [styles.textBtn, { opacity: pressed ? 0.6 : 1 }]}
                  onPress={makeSet}
                >
                  <Text style={[styles.textBtnText, { color: colors.ink }]} maxFontSizeMultiplier={1.4}>
                    세트로 묶기
                  </Text>
                </Pressable>
              )}
            </View>
            {overall.totalVisits > 0 && (
              <SegmentedControl
                options={SUMMARY_MODES.map((o) =>
                  o.value === 'month' ? { ...o, label: monthModeLabel } : o,
                )}
                value={summaryMode}
                onChange={setSummaryMode}
              />
            )}
            {visibleSummary.length === 0 ? (
              <Text style={[styles.bodyText, styles.summaryEmpty, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
                {`${monthModeLabel}에 기록한 기술이 없어요`}
              </Text>
            ) : (
              <View>
                {visibleSummary.map(({ technique, count, lastDate }) => {
                  const active = filterTechId === technique.id;
                  return (
                    <Pressable
                      key={technique.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${technique.ko}, ${count}번, ${active ? '필터 지우기' : '달력에서 이 기술만 보기'}`}
                      accessibilityState={{ selected: active }}
                      pressRetentionOffset={PRESS_RETENTION_OFFSET}
                      onPress={() => toggleFilter(technique.id, allMode ? lastDate : undefined)}
                      style={({ pressed }) => [styles.listRow, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Text style={[styles.rowText, { color: colors.ink }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
                        <Text style={[styles.rowName, active ? styles.rowNameActive : null]}>{technique.ko}</Text>
                        <Text style={[styles.rowMeta, { color: colors.t2 }]}>
                          {`  ${active ? '달력에서 보는 중' : CATEGORY_LABEL[technique.category]}`}
                        </Text>
                      </Text>
                      <Text style={[styles.rowCount, { color: colors.blueText }]} maxFontSizeMultiplier={1.4}>
                        {`${count}번`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            {allMode && summaryList.length > ALL_TIME_PREVIEW && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={allExpanded ? '자주 배운 기술 접기' : `자주 배운 기술 ${summaryList.length - ALL_TIME_PREVIEW}개 더 보기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => setAllExpanded((v) => !v)}
                style={({ pressed }) => [styles.textBtn, styles.alignStart, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.textBtnText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                  {allExpanded ? '접기' : `더 보기 ${summaryList.length - ALL_TIME_PREVIEW}`}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* 4. 최근 12주: 사각 잔디. 다녀온 날만 청색, 분류 색 없이 아래에 글자로 */}
        <View style={styles.summary}>
          <View style={styles.summaryHeader}>
            <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
              최근 12주
            </Text>
            {heatmap.visitCount > 0 && (
              <Text
                style={[styles.smallText, styles.tabular, { color: colors.t2 }]}
                accessibilityLabel={`최근 12주 총 ${heatmap.visitCount}회, 주 평균 ${overall.rolling12wWeeklyAvg.toFixed(1)}회`}
                maxFontSizeMultiplier={1.4}
              >
                {'총 '}
                <Text style={[styles.strong, { color: colors.ink }]}>{`${heatmap.visitCount}회`}</Text>
                {' · 주 '}
                <Text style={[styles.strong, { color: colors.ink }]}>
                  {`${overall.rolling12wWeeklyAvg.toFixed(1)}회`}
                </Text>
              </Text>
            )}
          </View>
          <View>
            <View style={styles.heatmapGrid}>
              {heatmap.columns.map((column) => (
                <View key={column[0].dateKey} style={styles.heatmapColumn}>
                  {column.map((cell) => {
                    const cellStyle = [
                      styles.heatmapCell,
                      {
                        backgroundColor: cell.isFuture
                          ? 'transparent'
                          : cell.visited
                            ? colors.blueMark
                            : colors.dot,
                      },
                      cell.isToday && !cell.visited
                        ? { borderWidth: 1.5, borderColor: colors.t2 }
                        : null,
                    ];
                    if (!cell.visited) return <View key={cell.dateKey} style={cellStyle} />;
                    return (
                      <Pressable
                        key={cell.dateKey}
                        accessibilityRole="button"
                        accessibilityLabel={`${formatDateHeading(cell.dateKey)}, 기록 보기`}
                        hitSlop={2}
                        onPress={() => openHeatmapDay(cell.dateKey)}
                        style={({ pressed }) => [cellStyle, pressed ? { opacity: 0.6 } : null]}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
            <View style={styles.heatmapMonths} {...HIDDEN_FROM_A11Y}>
              {heatmapMonthLabels.map((label, i) => (
                <View key={`m-${i}`} style={styles.heatmapMonthCol}>
                  {label ? (
                    <Text
                      style={[styles.heatmapMonth, { color: colors.t2 }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {label}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
          {heatmap.totalAllTimeVisits === 0 ? (
            <Text style={[styles.smallText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
              도장에 다녀온 날을 기록하면 여기가 파랗게 채워져요.
            </Text>
          ) : (
            (heatmap.throwTagCount > 0 || heatmap.grappleTagCount > 0 || heatmap.fundamentalTagCount > 0) && (
              <Text
                style={[styles.smallText, { color: colors.t2 }]}
                accessibilityLabel={`메치기 ${heatmap.throwTagCount}, 굳히기 ${heatmap.grappleTagCount}${heatmap.fundamentalTagCount > 0 ? `, 기초 ${heatmap.fundamentalTagCount}` : ''}`}
                maxFontSizeMultiplier={1.4}
              >
                {'메치기 '}
                <Text style={[styles.strong, { color: colors.ink }]}>{heatmap.throwTagCount}</Text>
                {' · 굳히기 '}
                <Text style={[styles.strong, { color: colors.ink }]}>{heatmap.grappleTagCount}</Text>
                {heatmap.fundamentalTagCount > 0 ? ' · 기초 ' : ''}
                {heatmap.fundamentalTagCount > 0 ? (
                  <Text style={[styles.strong, { color: colors.ink }]}>{heatmap.fundamentalTagCount}</Text>
                ) : null}
              </Text>
            )
          )}
        </View>

        {/* 5. 수련 통계: 분류마다 배운 기술 수 (시합 금지 기술은 빼고 센다) */}
        {overall.totalVisits > 0 && (
          <View style={styles.summary}>
            <View style={styles.summaryHeader}>
              <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
                수련 통계
              </Text>
              <Text
                style={[styles.smallText, styles.tabular, styles.headerMeta, { color: colors.t2 }]}
                accessibilityLabel={`누적 ${overall.totalVisits}일, 기술 ${overall.practicableTechniqueTotal}개 중 ${overall.practicedTechniqueCount}개 배움`}
                maxFontSizeMultiplier={1.4}
              >
                {`누적 ${overall.totalVisits}일 · ${overall.practicedTechniqueCount}/${overall.practicableTechniqueTotal}`}
              </Text>
            </View>
            <View style={styles.coverageList}>
              {coverage.map((row) => (
                <View
                  key={row.slug}
                  style={styles.coverageRow}
                  accessible
                  accessibilityLabel={`${row.label}, ${row.total}개 중 ${row.learned}개`}
                >
                  <Text
                    style={[styles.coverageLabel, { color: colors.ink, width: coverageLabelWidth }]}
                    numberOfLines={2}
                    maxFontSizeMultiplier={COVERAGE_MAX_FONT_SCALE}
                  >
                    {row.label}
                  </Text>
                  <View style={[styles.coverageTrack, { backgroundColor: colors.dot }]}>
                    {row.learned > 0 && (
                      <View
                        style={[
                          styles.coverageFill,
                          {
                            backgroundColor: colors.blueMark,
                            width: `${Math.round((row.learned / row.total) * 100)}%`,
                          },
                        ]}
                      />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.smallText,
                      styles.tabular,
                      styles.coverageCount,
                      { color: colors.t2, width: coverageCountWidth },
                    ]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={COVERAGE_MAX_FONT_SCALE}
                  >
                    {`${row.learned}/${row.total}`}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 6. 내 메모: 메모를 남긴 기술 (최근에 고친 순) */}
        {notedTechniques.length > 0 && (
          <View style={styles.summary}>
            <View style={styles.summaryHeader}>
              <Text style={[styles.head, { color: colors.ink }]} accessibilityRole="header" maxFontSizeMultiplier={1.4}>
                내 메모
              </Text>
              <Text style={[styles.smallText, styles.tabular, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                {`${notedTechniques.length}개`}
              </Text>
            </View>
            <View>
              {notedTechniques.map(({ technique, note }) => (
                <Pressable
                  key={technique.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${technique.ko}, ${note.focus || note.memo}, 기술 보기`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => openTechnique(technique.id)}
                  style={({ pressed }) => [styles.listRow, styles.noteRow, { opacity: pressed ? 0.6 : 1 }]}
                >
                  <View style={styles.noteBody}>
                    <Text style={[styles.rowName, { color: colors.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>
                      {technique.ko}
                    </Text>
                    <Text style={[styles.smallText, { color: colors.t2 }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>
                      {(note.focus || note.memo).replace(/\s+/g, ' ')}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** 달력 안 막대 · 요일 · 칸 사이 간격 */
const CALENDAR_GAP = SPACE.sm;

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    paddingTop: SPACE.sm,
    gap: SPACE.md,
  },
  screenTitle: {
    ...TYPE.title,
    flexShrink: 1,
  },
  calendar: {
    gap: CALENDAR_GAP,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -10,
  },
  monthArrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleWrap: {
    flex: 1,
  },
  monthTitle: {
    ...TYPE.head,
    fontVariant: ['tabular-nums'],
  },
  monthCount: {
    ...TYPE.body,
    fontWeight: '600',
  },
  textBtn: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  alignStart: {
    alignSelf: 'flex-start',
    justifyContent: 'flex-start',
  },
  textBtnText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginRight: -10,
  },
  filterText: {
    ...TYPE.small,
    fontWeight: '600',
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekday: {
    ...TYPE.cap,
    flex: 1,
    textAlign: 'center',
  },
  gridClip: {
    overflow: 'hidden',
  },
  grid: {},
  weekGridRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: DAY_DISC + (DAY_RING_GAP + DAY_RING) * 2 + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayRing: {
    width: DAY_DISC + (DAY_RING_GAP + DAY_RING) * 2,
    height: DAY_DISC + (DAY_RING_GAP + DAY_RING) * 2,
    borderRadius: RADIUS.pill,
    borderWidth: DAY_RING,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDisc: {
    width: DAY_DISC,
    height: DAY_DISC,
    borderRadius: DAY_DISC / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDiscFill: {
    ...StyleSheet.absoluteFill,
    borderRadius: DAY_DISC / 2,
  },
  dayNum: {
    ...TYPE.body,
    fontVariant: ['tabular-nums'],
  },
  bodyText: {
    ...TYPE.body,
  },
  smallText: {
    ...TYPE.small,
  },
  strong: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  head: {
    ...TYPE.head,
    flexShrink: 1,
  },
  daySection: {
    gap: SPACE.xs,
  },
  dayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  listRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  rowText: {
    flex: 1,
  },
  rowName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  rowNameActive: {
    fontWeight: '700',
  },
  rowMeta: {
    ...TYPE.small,
  },
  rowCount: {
    ...TYPE.body,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  quietBlock: {
    gap: SPACE.xs,
  },
  dayNote: {
    marginBottom: SPACE.xs,
  },
  summaryEmpty: {
    paddingVertical: SPACE.sm,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  headerMeta: {
    flexShrink: 1,
    textAlign: 'right',
  },
  coverageList: {
    gap: SPACE.md,
    paddingTop: SPACE.xs,
  },
  coverageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  coverageLabel: {
    ...TYPE.small,
  },
  coverageTrack: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.mark,
    overflow: 'hidden',
  },
  coverageFill: {
    height: 4,
    borderRadius: RADIUS.mark,
  },
  coverageCount: {
    textAlign: 'right',
  },
  noteRow: {
    paddingVertical: SPACE.xs,
  },
  noteBody: {
    flex: 1,
    gap: 2,
  },
  summary: {
    gap: SPACE.sm,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 44,
  },
  heatmapGrid: {
    flexDirection: 'row',
    gap: HEAT_GAP,
  },
  heatmapColumn: {
    flex: 1,
    gap: HEAT_GAP,
  },
  heatmapCell: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: RADIUS.mark,
  },
  heatmapMonths: {
    flexDirection: 'row',
    gap: HEAT_GAP,
    height: 20,
    marginTop: SPACE.xs,
  },
  heatmapMonthCol: {
    flex: 1,
    overflow: 'visible',
  },
  heatmapMonth: {
    ...TYPE.cap,
    fontWeight: '400',
    position: 'absolute',
    left: 0,
    top: 0,
    // 열(약 25pt)보다 넓게 두어 「12월」이 잘리지 않게. 달 이름 사이는 3열 이상 떨어져 겹치지 않는다
    width: 64,
  },
});
