import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet } from 'react-native';
import { usePathname } from 'expo-router';
import { GlassView } from 'expo-glass-effect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MiniPlayerRow } from '@/components/MiniPlayerRow';
import { byId } from '@/data/techniques';
import { useNowPlaying, type NowPlayingSession } from '@/context/PreferencesContext';
import { GLASS_INK, LIQUID_GLASS, useReduceTransparency } from '@/lib/liquid-glass';
import { useMiniPlayer } from '@/lib/use-mini-player';
import { BOTTOM_BAR_SIDE, MINI_PLAYER_HEIGHT, miniPlayerTabBottom } from '@/lib/tab-bar';
import { useKeyboardVisible } from '@/lib/use-keyboard-visible';
import { EASE_OUT, EXIT_MS, SETTLE, releaseVelocity } from '@/lib/motion';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { useThemeColors } from '@/theme/colors';

/** 탭 밖 둘러보기 화면에서는 화면 아래 안전 영역 위 12pt에 띄운다 */
const SUB_SCREEN_BOTTOM_CLEARANCE = 12;

/** 아래로 이만큼 끌거나 이 속도(pt/ms) 이상으로 튕기면 닫는다 */
const DISMISS_DISTANCE = 28;
const DISMISS_VELOCITY = 0.3;
const EXIT_EASING = EASE_OUT;
/** 임계 감쇠 SETTLE: 오버슈트 없이 붙고 중간에 다시 잡아도 끊기지 않는다 */
const SPRING = { ...SETTLE, useNativeDriver: true } as const;

/** 하단 탭 막대(GlassTabBar)가 보이는 세 탭 (도감 · 기록 · 검색) */
const TAB_PATHS = new Set(['/', '/log', '/search']);

function isBrowsePath(pathname: string): boolean {
  return (
    TAB_PATHS.has(pathname) ||
    pathname === '/basics' ||
    pathname === '/confusables' ||
    pathname === '/glossary' ||
    pathname.startsWith('/playlist/')
  );
}

/** iOS 스크롤 끝 고무줄 저항: 끌수록 점점 덜 따라오지만 멈추지는 않는다. */
function rubberband(offset: number, dimension: number, constant: number): number {
  const magnitude = Math.abs(offset);
  const resisted = (1 - 1 / ((magnitude * constant) / dimension + 1)) * dimension;
  return Math.sign(offset) * resisted;
}

const MISSING_SESSION: NowPlayingSession | null = null;

/**
 * 「지금 보던 기술」 떠 있는 미니 플레이어. 세 탭과 둘러보기 화면(기초 · 헷갈리는 기술 · 용어 · 연결 세트)에서 뜬다.
 * 세 탭에서는 하단 탭 막대(GlassTabBar) 바로 위에 같은 여백 · 같은 알약 모양으로 붙어 한 묶음으로 보인다.
 * 아래 막대는 도감 · 기록 알약과 검색 원 두 조각이지만, 미니 플레이어는 두 조각을 합친 폭을 그대로 다 쓴다.
 * - iOS 26 Liquid Glass: 배경은 GlassView.
 * - 그 밖의 환경(iOS 26 미만 · Android · 투명도 줄이기): 같은 모양의 불투명 막대.
 *
 * 모션: 들어올 때는 임계 감쇠 스프링, 나갈 때는 더 빠른 160ms ease-out. 나가는 동안에는
 * 마지막 세션을 그대로 그려 두었다가 끝난 뒤 언마운트한다. 아래로 끌어 닫기는 손가락을 1:1로 따른다.
 * 유리는 opacity가 1보다 작으면 깨지므로, 유리 경로에서는 위치 · 크기만 움직이고
 * 유리 자체는 glassEffectStyle 전환으로, 안의 내용만 페이드한다.
 */
export function MiniPlayerBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const reduceTransparency = useReduceTransparency();
  const keyboardVisible = useKeyboardVisible();
  const { nowPlaying, dismissNowPlaying } = useNowPlaying();

  // 투명도 줄이기에서는 유리 대신 불투명 막대를 쓴다 (탭 막대와 같은 규칙).
  const glass = LIQUID_GLASS && !reduceTransparency;
  const onTab = TAB_PATHS.has(pathname);

  const liveTechnique = nowPlaying ? byId(nowPlaying.techniqueId) : undefined;
  const visible = Boolean(liveTechnique) && isBrowsePath(pathname) && !keyboardVisible;

  // 나가는 애니메이션 동안 그릴 마지막 세션 (닫기 직후 nowPlaying은 이미 null)
  const lastSessionRef = useRef<NowPlayingSession | null>(null);
  if (visible && nowPlaying && liveTechnique) {
    lastSessionRef.current = nowPlaying;
  }
  const [rendered, setRendered] = useState(visible);
  const model = useMiniPlayer(rendered ? lastSessionRef.current : MISSING_SESSION);

  /** 0 = 숨김, 1 = 표시 */
  const presence = useRef(new Animated.Value(0)).current;
  /** 끌기 오프셋 (아래 +) */
  const dragY = useRef(new Animated.Value(0)).current;
  /** 끌어 닫을 때만 쓰는 페이드 (유리 경로에서는 내용에만 건다) */
  const swipeFade = useRef(new Animated.Value(1)).current;
  const dragStartRef = useRef(0);
  const swipedOutRef = useRef(false);
  /** 유리 재질을 켤지 (glassEffectStyle 'regular' ↔ 'none' 전환으로 나타나고 사라진다) */
  const [glassOn, setGlassOn] = useState(false);
  /** 1 = 탭 막대 위 자리, 0 = 둘러보기 화면 아래 자리. 화면이 바뀔 때 튀지 않고 미끄러져 옮겨 간다. */
  const tabSeat = useRef(new Animated.Value(onTab ? 1 : 0)).current;
  useEffect(() => {
    if (reducedMotion) tabSeat.setValue(onTab ? 1 : 0);
    else Animated.spring(tabSeat, { toValue: onTab ? 1 : 0, ...SPRING }).start();
  }, [onTab, reducedMotion, tabSeat]);

  useEffect(() => {
    if (visible) setRendered(true);
  }, [visible]);

  useEffect(() => {
    if (!rendered) return;
    if (visible) {
      swipedOutRef.current = false;
      presence.stopAnimation();
      dragY.stopAnimation();
      dragY.setValue(0);
      swipeFade.setValue(1);
      setGlassOn(true);
      if (reducedMotion) {
        Animated.timing(presence, {
          toValue: 1,
          duration: EXIT_MS,
          easing: EXIT_EASING,
          useNativeDriver: true,
        }).start();
      } else {
        Animated.spring(presence, { toValue: 1, ...SPRING }).start();
      }
      return;
    }
    setGlassOn(false);
    // 끌어서 이미 화면 밖으로 내보냈으면 바로 내린다.
    if (swipedOutRef.current) {
      presence.stopAnimation();
      presence.setValue(0);
      setRendered(false);
      return;
    }
    presence.stopAnimation();
    Animated.timing(presence, {
      toValue: 0,
      duration: EXIT_MS,
      easing: EXIT_EASING,
      useNativeDriver: true,
    }).start(({ finished }) => {
      // 도중에 다시 보이게 되면(finished=false) 내리지 않는다.
      if (finished) setRendered(false);
    });
  }, [visible, rendered, reducedMotion, presence, dragY, swipeFade]);

  // PanResponder는 한 번만 만들고, 최신 값은 ref로 읽는다.
  const gestureRef = useRef({ reducedMotion, dismissNowPlaying, setGlassOn });
  gestureRef.current = { reducedMotion, dismissNowPlaying, setGlassOn };

  const panResponder = useRef(
    PanResponder.create({
      // 세로로 6pt 넘게, 가로보다 크게 움직일 때만 가져온다. 탭과 가로 스와이프는 그대로 둔다.
      // 두 번째 손가락이 닿은 상태(핀치 등)에서는 가져오지 않는다.
      onMoveShouldSetPanResponderCapture: (e, g) =>
        (e.nativeEvent.touches?.length ?? 1) <= 1 &&
        Math.abs(g.dy) > 6 &&
        Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        // 스프링 복귀 도중에 다시 잡으면 그 자리에서 이어 끈다.
        dragY.stopAnimation((value) => {
          dragStartRef.current = value;
        });
      },
      onPanResponderMove: (e, g) => {
        // 두 번째 손가락이 닿으면 제스처 중심이 튀므로 그 이동은 무시한다.
        if ((e.nativeEvent.touches?.length ?? 1) > 1) return;
        const raw = dragStartRef.current + g.dy;
        dragY.setValue(raw >= 0 ? raw : rubberband(raw, 60, 0.45));
      },
      onPanResponderRelease: (_e, g) => {
        const total = dragStartRef.current + g.dy;
        // 위로 당겼다가 아래로 튕겨 돌려놓는 것은 닫기가 아니다: 아래로 조금이라도 내려와 있어야 한다
        if (total >= DISMISS_DISTANCE || (total > 4 && g.vy > DISMISS_VELOCITY)) {
          swipedOutRef.current = true;
          const { reducedMotion: rm, dismissNowPlaying: dismiss, setGlassOn: setGlass } =
            gestureRef.current;
          setGlass(false);
          // 손가락이 끌고 간 방향 그대로 계속 내려간다. 48pt보다 더 끌었어도 위로 되돌아오지 않는다.
          const exitY = Math.max(MINI_PLAYER_HEIGHT, total + 36);
          // 빠르게 튕겼으면 손가락 속도 그대로 빠져나간다 (갑자기 느려지지 않게)
          const speed = Math.max(0, releaseVelocity(g.vy));
          const dist = Math.max(1, exitY - total);
          const exitDuration =
            !rm && speed > 250 ? Math.max(75, Math.min(EXIT_MS, Math.round((dist / speed) * 1000))) : EXIT_MS;
          const timing = { duration: exitDuration, easing: EXIT_EASING, useNativeDriver: true };
          Animated.parallel([
            ...(rm ? [] : [Animated.timing(dragY, { toValue: exitY, ...timing })]),
            Animated.timing(swipeFade, { toValue: 0, ...timing }),
          ]).start(() => dismiss());
          return;
        }
        if (gestureRef.current.reducedMotion) {
          dragY.stopAnimation();
          dragY.setValue(0);
          return;
        }
        // PanResponder vy는 pt/ms, spring velocity는 pt/s
        Animated.spring(dragY, { toValue: 0, velocity: releaseVelocity(g.vy), ...SPRING }).start();
      },
      onPanResponderTerminate: () => {
        if (gestureRef.current.reducedMotion) {
          dragY.stopAnimation();
          dragY.setValue(0);
          return;
        }
        Animated.spring(dragY, { toValue: 0, ...SPRING }).start();
      },
    }),
  ).current;

  if (!rendered || !model) return null;

  // 아래 자리에 두고, 탭에서는 탭 막대 위까지 transform으로 올린다 (레이아웃은 그대로).
  const bottom = insets.bottom + SUB_SCREEN_BOTTOM_CLEARANCE;
  const seatLift = miniPlayerTabBottom(insets.bottom) - bottom;
  const seatTranslate = tabSeat.interpolate({ inputRange: [0, 1], outputRange: [0, -seatLift] });

  const presenceTranslate = presence.interpolate({
    inputRange: [0, 1],
    outputRange: reducedMotion ? [0, 0] : [16, 0],
  });
  const presenceScale = presence.interpolate({
    inputRange: [0, 1],
    outputRange: reducedMotion ? [1, 1] : [0.96, 1],
  });
  const transform = [
    { translateY: Animated.add(Animated.add(presenceTranslate, dragY), seatTranslate) },
    { scale: presenceScale },
  ];
  const fade = Animated.multiply(presence, swipeFade);

  const row = (
    <MiniPlayerRow
      model={model}
      ink={glass && GLASS_INK ? GLASS_INK : colors}
      swipeToDismiss
      interactive={visible}
    />
  );

  if (glass) {
    return (
      <Animated.View
        {...panResponder.panHandlers}
        pointerEvents={visible ? 'auto' : 'none'}
        style={[styles.container, { bottom, transform }]}
      >
        <GlassView
          style={styles.glass}
          glassEffectStyle={{
            style: glassOn ? 'regular' : 'none',
            animate: true,
            animationDuration: glassOn ? 0.24 : EXIT_MS / 1000,
          }}
        >
          {/* 유리 안쪽에 두어야 유리가 밝기를 뒤집을 때 글자색(DynamicColorIOS)도 함께 뒤집힌다 */}
          <Animated.View style={[styles.glassContent, { opacity: fade }]}>{row}</Animated.View>
        </GlassView>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.container,
        styles.solidContainer,
        {
          bottom,
          // 떠 있는 재질: 밝은 면 + 가는 테두리 + 토큰 색 그림자 (스크롤되는 회색 카드와 섞이지 않게)
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.text,
          shadowOpacity: colors.isDark ? 0.42 : 0.1,
          opacity: fade,
          transform,
        },
      ]}
    >
      {row}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // 탭 막대와 같은 좌우 여백 · 같은 알약 모서리
  container: {
    position: 'absolute',
    left: BOTTOM_BAR_SIDE,
    right: BOTTOM_BAR_SIDE,
    height: MINI_PLAYER_HEIGHT,
  },
  solidContainer: {
    borderRadius: MINI_PLAYER_HEIGHT / 2,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  // overflow: 'hidden'을 두지 않는다: 유리의 가장자리 하이라이트와 그림자가 잘려 밝은 화면에 녹아든다.
  // 안의 줄은 3pt 안쪽 여백 안에 있고 썸네일은 스스로 잘라서 알약 밖으로 나가지 않는다.
  glass: {
    flex: 1,
    borderRadius: MINI_PLAYER_HEIGHT / 2,
    borderCurve: 'continuous',
  },
  glassContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
});
