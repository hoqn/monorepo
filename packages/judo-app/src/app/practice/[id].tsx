import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { usePreferences } from '@/context/PreferencesContext';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import {
  DEFAULT_DRILL_PRESET,
  DRILL_PRESETS,
  createPracticeState,
  formatClock,
  pausePractice,
  phaseProgress,
  skipPracticeNext,
  skipPracticePrev,
  startPractice,
  tickPractice,
  type DrillPreset,
  type PracticeEvent,
  type PracticePhase,
  type PracticeState,
} from '@/lib/practice-timer';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { SPACE, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

/** 이 간격마다 벽시계를 확인한다. 초 경계는 `nextTickAt`(벽시계 마감)으로 잡아 밀리지 않는다 */
const POLL_MS = 200;
const TICK_MS = 1000;
/** 임계 감쇠(ζ ≈ 0.97): 진행 막대가 넘치지 않고 붙는다 */
const SPRING = { stiffness: 380, damping: 38, mass: 1, useNativeDriver: true } as const;

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

const PHASE_LABEL: Record<PracticePhase, string> = {
  ready: '준비',
  work: '연습',
  rest: '휴식',
  done: '완료',
};

function glanceOf(technique: Technique): string {
  const raw = guideFor(technique.id)?.glance ?? glanceFromTechnique(technique);
  return raw ? hideHanjaInParens(raw) : CATEGORY_LABEL[technique.category];
}

function fireCue(event: PracticeEvent) {
  if (event === 'phase-rest') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } else if (event === 'phase-work') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } else {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

/**
 * 연결 세트 「연습 타이머」 (전체 화면 모달, 미니 플레이어 없음).
 * 기술마다 연습 → 휴식 → 다음 기술 → 완료. 기록·연속 일수는 남기지 않는 한 번 쓰고 끝나는 도구다.
 */
export default function PracticeTimerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { playlistById } = usePreferences();
  const playlist = id ? playlistById(id) : undefined;

  // 연습 중 세트가 바뀌어도 순서가 흔들리지 않도록 처음 연 세트의 기술을 고정한다.
  const liveTechniques = useMemo(
    () =>
      (playlist?.techniqueIds ?? [])
        .map((tid) => byId(tid))
        .filter((t): t is Technique => t !== undefined),
    [playlist],
  );
  const frozenRef = useRef<Technique[] | null>(null);
  if (frozenRef.current === null && liveTechniques.length > 0) frozenRef.current = liveTechniques;
  const techniques = frozenRef.current ?? liveTechniques;
  const total = techniques.length;

  const [preset, setPreset] = useState<DrillPreset>(DEFAULT_DRILL_PRESET);
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const totalRef = useRef(total);
  totalRef.current = total;

  const [state, setState] = useState<PracticeState>(() => createPracticeState(DEFAULT_DRILL_PRESET));
  const stateRef = useRef(state);
  const commit = useCallback((next: PracticeState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  /** 달리는 동안의 다음 초 경계(벽시계 ms). 멈추면 null, 남은 몫은 `carryMsRef`에 둔다 */
  const nextTickAtRef = useRef<number | null>(null);
  const carryMsRef = useRef(TICK_MS);

  const resetClock = useCallback((running: boolean) => {
    carryMsRef.current = TICK_MS;
    nextTickAtRef.current = running ? Date.now() + TICK_MS : null;
  }, []);

  // 벽시계 기반 1초 흐름. JS가 잠깐 멈춰도 밀린 초를 한 번에 따라잡고, 내릴 때 interval을 반드시 지운다.
  useEffect(() => {
    if (!state.running) {
      if (nextTickAtRef.current !== null) {
        carryMsRef.current = Math.min(TICK_MS, Math.max(0, nextTickAtRef.current - Date.now()));
        nextTickAtRef.current = null;
      }
      return undefined;
    }
    if (nextTickAtRef.current === null) nextTickAtRef.current = Date.now() + carryMsRef.current;

    const timer = setInterval(() => {
      const now = Date.now();
      let s = stateRef.current;
      let lastEvent: PracticeEvent | undefined;
      while (nextTickAtRef.current !== null && now >= nextTickAtRef.current && s.running) {
        const r = tickPractice(s, totalRef.current, presetRef.current);
        s = r.next;
        if (r.event) lastEvent = r.event;
        nextTickAtRef.current += TICK_MS;
      }
      if (s !== stateRef.current) {
        if (!s.running) resetClock(false);
        commit(s);
      }
      if (lastEvent) fireCue(lastEvent);
    }, POLL_MS);

    return () => clearInterval(timer);
  }, [state.running, commit, resetClock]);

  // 앱이 뒤로 가면 깔끔하게 멈춘다 (매트로 돌아와 이어서 누르면 된다)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && stateRef.current.running) commit(pausePractice(stateRef.current));
    });
    return () => sub.remove();
  }, [commit]);

  // ── 진행 막대: 지금 기술 칸의 채움 (scaleX, 네이티브 드라이버) ──
  const fill = useRef(new Animated.Value(0)).current;
  const progress = phaseProgress(state, preset);
  const lastProgressRef = useRef(0);
  useEffect(() => {
    const target = state.phase === 'work' ? progress : 0;
    const goingBack = target < lastProgressRef.current;
    lastProgressRef.current = target;
    fill.stopAnimation();
    if (reducedMotion || goingBack) {
      fill.setValue(target);
      return;
    }
    Animated.spring(fill, { toValue: target, ...SPRING }).start();
  }, [fill, progress, state.phase, state.index, reducedMotion]);

  // ── 히어로 카드: 기술이 바뀔 때만 짧게 페이드 ──
  const heroOpacity = useRef(new Animated.Value(1)).current;
  const heroKey = state.phase === 'rest' ? state.index + 1 : state.index;
  const heroKeyRef = useRef(heroKey);
  useEffect(() => {
    if (heroKeyRef.current === heroKey) return;
    heroKeyRef.current = heroKey;
    if (reducedMotion) return;
    heroOpacity.setValue(0.35);
    Animated.timing(heroOpacity, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [heroKey, heroOpacity, reducedMotion]);

  // ── 조작 ──
  const handleToggle = () => {
    if (total === 0) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const s = stateRef.current;
    if (s.phase === 'done') {
      resetClock(true);
      commit(startPractice(createPracticeState(preset)));
      return;
    }
    commit(s.running ? pausePractice(s) : startPractice(s));
  };

  const handleNext = () => {
    if (total === 0 || stateRef.current.phase === 'done') return;
    const next = skipPracticeNext(stateRef.current, total, preset);
    resetClock(next.running);
    commit(next);
    if (next.phase === 'done') fireCue('finished');
    else void Haptics.selectionAsync();
  };

  const handlePrev = () => {
    if (stateRef.current.phase === 'ready') return;
    void Haptics.selectionAsync();
    const next = skipPracticePrev(stateRef.current, preset);
    resetClock(next.running);
    commit(next);
  };

  const handlePreset = (p: DrillPreset) => {
    if (p.id === preset.id || stateRef.current.phase !== 'ready') return;
    void Haptics.selectionAsync();
    setPreset(p);
    resetClock(false);
    commit(createPracticeState(p));
  };

  const handleRestart = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    resetClock(false);
    commit(createPracticeState(preset));
  };

  const header = (
    <Stack.Screen
      options={{
        title: playlist?.name ?? '연습 타이머',
      }}
    />
  );

  if (total === 0) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        {header}
        <Text
          style={[styles.missingText, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {playlist ? '세트에 기술을 담으면 연습할 수 있어요.' : '세트를 찾을 수 없어요.'}
        </Text>
      </View>
    );
  }

  const done = state.phase === 'done';
  /** 끝났을 때 보일 실제 연습 시간. 바로 넘겨 0초면 시간 대신 기술 수로 알린다(계획 시간을 보이지 않는다) */
  const practicedSec = state.elapsedSec;
  const doneClockText =
    practicedSec > 0 ? formatClock(practicedSec) : `총 ${total}개 기술 완료`;
  const heroIndex = Math.min(total - 1, heroKey);
  const hero = techniques[heroIndex] as Technique;
  const stepLabel = `${String(heroIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  const phaseColor =
    state.phase === 'work'
      ? colors.accent
      : state.phase === 'rest'
        ? colors.amber
        : state.phase === 'done'
          ? colors.green
          : colors.textSecondary;
  const primaryIcon = done ? 'refresh' : state.running ? 'pause' : 'play';
  const primaryLabel = done ? '다시 시작' : state.running ? '일시정지' : state.phase === 'ready' ? '시작' : '이어서';
  const clockA11y =
    state.phase === 'rest'
      ? `휴식, ${state.remainingSec}초 남음, 다음: ${hero.ko}`
      : `${PHASE_LABEL[state.phase]}, ${Math.floor(state.remainingSec / 60)}분 ${state.remainingSec % 60}초 남음`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: canvas }}
      contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, SPACE.lg) + SPACE.md }]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      {header}

      {/* 기술마다 한 칸인 진행 막대 */}
      <View
        style={styles.segments}
        accessibilityRole="progressbar"
        accessibilityLabel={`${total}개 중 ${done ? total : state.index + (state.phase === 'rest' ? 1 : 0)}개 끝남`}
      >
        {techniques.map((t, i) => {
          const complete = done || i < state.index || (i === state.index && state.phase === 'rest');
          const active = !complete && i === state.index && state.phase === 'work';
          return (
            <View
              key={`${t.id}-${i}`}
              style={[
                styles.segment,
                { backgroundColor: complete ? colors.accent : colors.surfaceSecondary },
              ]}
            >
              {active && (
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: colors.accent,
                      transformOrigin: 'left',
                      transform: [{ scaleX: fill }],
                    },
                  ]}
                />
              )}
            </View>
          );
        })}
      </View>

      {/* 페이스: 시작 전에만 고른다. 자리 높이는 고정해 시작해도 아래가 뛰지 않는다 */}
      <View style={styles.presetSlot}>
        {state.phase === 'ready' ? (
          <View style={styles.presetRow} accessibilityRole="radiogroup">
            {DRILL_PRESETS.map((p) => {
              const selected = p.id === preset.id;
              return (
                <ScalePressable
                  key={p.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${p.label}, 연습 ${p.workSec}초, 휴식 ${p.restSec}초`}
                  scaleTo={0.94}
                  hitSlop={{ top: 4, bottom: 4 }}
                  onPress={() => handlePreset(p)}
                  style={styles.presetFlex}
                  contentStyle={[
                    styles.presetPill,
                    { backgroundColor: selected ? colors.accent : colors.surfaceSecondary },
                  ]}
                >
                  <Text
                    style={[styles.presetText, { color: selected ? colors.onAccent : colors.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    maxFontSizeMultiplier={1.15}
                  >
                    {p.label}{' '}
                    <Text style={{ color: selected ? colors.onAccent : colors.textSecondary, fontWeight: '500' }}>
                      {p.workSec}/{p.restSec}
                    </Text>
                  </Text>
                </ScalePressable>
              );
            })}
          </View>
        ) : (
          <Text
            style={[styles.presetCaption, { color: colors.textTertiary }]}
            maxFontSizeMultiplier={1.15}
          >
            {preset.label} · 연습 {preset.workSec}초 · 휴식 {preset.restSec}초
          </Text>
        )}
      </View>

      {/* 지금(휴식이면 다음) 기술 카드 */}
      <Animated.View
        style={[styles.heroCard, { backgroundColor: colors.surfaceSecondary, opacity: heroOpacity }]}
      >
        {done ? (
          <View style={styles.doneBody} accessibilityLiveRegion="polite">
            <Text style={[styles.heroName, { color: colors.text }]} maxFontSizeMultiplier={1.2}>
              세트 완료!
            </Text>
            <Text
              style={[styles.heroGlance, { color: colors.textSecondary }]}
              maxFontSizeMultiplier={1.2}
              lineBreakStrategyIOS="hangul-word"
            >
              {total}개 기술을 끝까지 연습했어요
            </Text>
          </View>
        ) : (
          <View style={styles.heroRow}>
            <TechniqueThumb technique={hero} width={112} height={70} radius={10} />
            <View style={styles.heroBody}>
              <Text
                style={[styles.heroStep, { color: state.phase === 'rest' ? colors.amber : colors.textSecondary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
              >
                {state.phase === 'rest' ? `다음 기술 · ${stepLabel}` : stepLabel}
              </Text>
              <Text
                style={[styles.heroName, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                maxFontSizeMultiplier={1.2}
              >
                {hero.ko}
              </Text>
            </View>
          </View>
        )}
        {!done && (
          <Text
            style={[styles.heroGlance, { color: colors.textSecondary }]}
            numberOfLines={2}
            maxFontSizeMultiplier={1.2}
            lineBreakStrategyIOS="hangul-word"
          >
            {glanceOf(hero)}
          </Text>
        )}
      </Animated.View>

      {/* 큰 카운트다운 */}
      <View
        style={styles.clockBlock}
        accessible
        accessibilityLabel={
          done
            ? practicedSec > 0
              ? `세트 완료, 연습 시간 ${doneClockText}`
              : `세트 완료, ${doneClockText}`
            : clockA11y
        }
      >
        <Text style={[styles.phaseLabel, { color: phaseColor }]} maxFontSizeMultiplier={1.15}>
          {done && practicedSec > 0 ? '연습 시간' : PHASE_LABEL[state.phase]}
        </Text>
        <Text
          style={[
            styles.clock,
            done && practicedSec === 0 ? styles.clockSummary : null,
            { color: done ? colors.green : colors.text },
          ]}
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
          adjustsFontSizeToFit={done && practicedSec === 0}
          minimumFontScale={0.8}
        >
          {done ? doneClockText : formatClock(state.remainingSec)}
        </Text>
      </View>

      {/* 조작 */}
      {done ? (
        <View style={styles.doneActions}>
          <ScalePressable
            accessibilityRole="button"
            scaleTo={0.94}
            onPress={handleRestart}
            style={styles.presetFlex}
            contentStyle={[styles.wideBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Text style={[styles.wideText, { color: colors.text }]} maxFontSizeMultiplier={1.2}>
              다시 시작
            </Text>
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            scaleTo={0.94}
            onPress={() => router.back()}
            style={styles.presetFlex}
            contentStyle={[styles.wideBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.wideText, { color: colors.onAccent }]} maxFontSizeMultiplier={1.2}>
              완료
            </Text>
          </ScalePressable>
        </View>
      ) : (
        <View style={styles.transport}>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="이전 기술"
            accessibilityState={{ disabled: state.phase === 'ready' }}
            disabled={state.phase === 'ready'}
            scaleTo={0.94}
            hitSlop={8}
            onPress={handlePrev}
            style={{ opacity: state.phase === 'ready' ? 0.4 : 1 }}
            contentStyle={[styles.sideBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <View {...HIDDEN_FROM_A11Y}>
              <Ionicons name="play-skip-back" size={20} color={colors.text} />
            </View>
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={primaryLabel}
            scaleTo={0.94}
            onPress={handleToggle}
            contentStyle={[styles.mainBtn, { backgroundColor: colors.accent }]}
          >
            <View {...HIDDEN_FROM_A11Y} style={primaryIcon === 'play' ? styles.playNudge : undefined}>
              <Ionicons name={primaryIcon} size={30} color={colors.onAccent} />
            </View>
          </ScalePressable>
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel={state.index >= total - 1 ? '세트 끝내기' : '다음 기술'}
            scaleTo={0.94}
            hitSlop={8}
            onPress={handleNext}
            contentStyle={[styles.sideBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <View {...HIDDEN_FROM_A11Y}>
              <Ionicons name="play-skip-forward" size={20} color={colors.text} />
            </View>
          </ScalePressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
  },
  missingText: {
    fontSize: 15,
    textAlign: 'center',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    gap: SPACE.lg,
  },
  segments: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  presetSlot: {
    minHeight: 38,
    justifyContent: 'center',
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetFlex: {
    flex: 1,
  },
  presetPill: {
    minHeight: 38,
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  presetCaption: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  heroCard: {
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: SPACE.md,
    gap: SPACE.sm + 2,
    minHeight: 148,
    justifyContent: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  heroBody: {
    flex: 1,
    gap: 2,
  },
  heroStep: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.2,
  },
  heroName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  heroGlance: {
    fontSize: 14.5,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  doneBody: {
    alignItems: 'center',
    gap: 4,
  },
  clockBlock: {
    alignItems: 'center',
    gap: 2,
    paddingTop: SPACE.sm,
  },
  phaseLabel: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  clock: {
    fontSize: 64,
    fontWeight: '800',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  /** 바로 넘겨 끝났을 때의 「총 N개 기술 완료」. 시계 줄 높이를 비슷하게 지킨다 */
  clockSummary: {
    fontSize: 30,
    letterSpacing: -0.5,
    lineHeight: 76,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xxl,
    paddingTop: SPACE.sm,
  },
  sideBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playNudge: {
    marginLeft: 3,
  },
  doneActions: {
    flexDirection: 'row',
    gap: SPACE.sm,
    paddingTop: SPACE.sm,
  },
  wideBtn: {
    minHeight: 52,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wideText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
