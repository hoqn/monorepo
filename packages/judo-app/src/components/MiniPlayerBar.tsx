import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Keyboard,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from '@/components/ScalePressable';
import { byId, groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { useNowPlaying, usePreferences, type NowPlayingSession } from '@/context/PreferencesContext';
import { formatResumeTime, playlistNeighbors } from '@/lib/playlists';
import { EASE_OUT } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { SPACE, groupTint, useThemeColors } from '@/theme/colors';

export const MINI_PLAYER_HEIGHT = 60;
/**
 * iOS 26 떠 있는 Liquid Glass 탭 막대는 iPhone SE(insets.bottom 0)와 iPhone 16(34) 모두에서
 * 화면 아래 83pt에 위쪽 끝이 걸린다 (시뮬레이터 실측). 60pt 바를 그 위 정확히 12pt에 띄우려면
 * 세 탭 화면에서는 `max(insets.bottom + 61, 95)`를 쓴다.
 */
const HOME_GLASS_OFFSET = 61;
const HOME_MIN_BOTTOM = 95;
const SUB_SCREEN_BOTTOM_CLEARANCE = 12;

/** 아래로 이만큼 끌거나 이 속도(pt/ms) 이상으로 튕기면 닫는다 */
const DISMISS_DISTANCE = 28;
const DISMISS_VELOCITY = 0.3;
const EXIT_MS = 160;
const EXIT_EASING = EASE_OUT;
/** 임계 감쇠(ζ ≈ 0.97): 오버슈트 없이 붙고 중간에 다시 잡아도 끊기지 않는다 */
const SPRING = { stiffness: 380, damping: 38, mass: 1, useNativeDriver: true } as const;

/** 떠 있는 iOS 26 네이티브 탭 막대가 보이는 세 탭 (도감 · 기록 · 검색) */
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

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  return visible;
}

interface Session {
  nowPlaying: NowPlayingSession;
  technique: NonNullable<ReturnType<typeof byId>>;
}

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/**
 * 「지금 보던 기술」 미니 플레이어.
 * YouTube RMF: 여기에는 WebView를 두지 않는다. 정지 썸네일과 저장된 재생 위치만 보여 주고,
 * 누르면 기술 상세로 돌아가 그 위치부터 이어서 재생한다.
 *
 * 모션: 들어올 때는 임계 감쇠 스프링, 나갈 때는 더 빠른 160ms ease-out. 나가는 동안에는
 * 마지막 세션을 그대로 그려 두었다가 끝난 뒤 언마운트한다. 아래로 끌어 닫기는 손가락을 1:1로 따른다.
 */
export function MiniPlayerBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const keyboardVisible = useKeyboardVisible();
  const { playlistById } = usePreferences();
  const { nowPlaying, dismissNowPlaying } = useNowPlaying();

  const liveTechnique = nowPlaying ? byId(nowPlaying.techniqueId) : undefined;
  const visible = Boolean(liveTechnique) && isBrowsePath(pathname) && !keyboardVisible;

  // 나가는 애니메이션 동안 그릴 마지막 세션 (닫기 직후 nowPlaying은 이미 null)
  const lastSessionRef = useRef<Session | null>(null);
  if (visible && nowPlaying && liveTechnique) {
    lastSessionRef.current = { nowPlaying, technique: liveTechnique };
  }
  const [rendered, setRendered] = useState(visible);
  const renderedSession = rendered ? lastSessionRef.current : null;

  /** 0 = 숨김, 1 = 표시 */
  const presence = useRef(new Animated.Value(0)).current;
  /** 끌기 오프셋 (아래 +) */
  const dragY = useRef(new Animated.Value(0)).current;
  /** 끌어 닫을 때만 쓰는 페이드 */
  const swipeFade = useRef(new Animated.Value(1)).current;
  const dragStartRef = useRef(0);
  const swipedOutRef = useRef(false);

  const [thumbFailed, setThumbFailed] = useState(false);
  const thumbVideoId = renderedSession?.technique.videoId;
  useEffect(() => {
    setThumbFailed(false);
  }, [thumbVideoId]);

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
    // 끌어서 이미 화면 밖으로 내보냈으면 바로 내린다.
    if (swipedOutRef.current) {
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
  const gestureRef = useRef({ reducedMotion, dismissNowPlaying });
  gestureRef.current = { reducedMotion, dismissNowPlaying };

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
        if (total >= DISMISS_DISTANCE || g.vy > DISMISS_VELOCITY) {
          swipedOutRef.current = true;
          void Haptics.selectionAsync();
          const { reducedMotion: rm, dismissNowPlaying: dismiss } = gestureRef.current;
          const timing = { duration: EXIT_MS, easing: EXIT_EASING, useNativeDriver: true };
          // 손가락이 끌고 간 방향 그대로 계속 내려간다. 48pt보다 더 끌었어도 위로 되돌아오지 않는다.
          const exitY = Math.max(MINI_PLAYER_HEIGHT, total + 36);
          Animated.parallel([
            ...(rm ? [] : [Animated.timing(dragY, { toValue: exitY, ...timing })]),
            Animated.timing(swipeFade, { toValue: 0, ...timing }),
          ]).start(() => dismiss());
          return;
        }
        Animated.spring(dragY, { toValue: 0, velocity: g.vy, ...SPRING }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragY, { toValue: 0, ...SPRING }).start();
      },
    }),
  ).current;

  if (!renderedSession) return null;
  const { nowPlaying: session, technique } = renderedSession;

  const playlist = session.playlistId ? playlistById(session.playlistId) : undefined;
  const queue = playlistNeighbors(playlist, technique.id);
  const inPlaylist = playlist !== undefined && queue.index >= 0;
  const nextTechnique = inPlaylist && queue.nextId ? byId(queue.nextId) : undefined;
  const tint = groupTint(colors, groupOf(technique.category));

  const time = session.positionSec >= 1 ? formatResumeTime(session.positionSec) : null;
  const subtitle = inPlaylist
    ? `${playlist.name} · ${queue.index + 1}/${playlist.techniqueIds.length}${time ? ` · ${time}` : ''}`
    : time
      ? `이어보기 · ${time}`
      : '이어보기';

  const bottom =
    TAB_PATHS.has(pathname)
      ? Math.max(insets.bottom + HOME_GLASS_OFFSET, HOME_MIN_BOTTOM)
      : insets.bottom + SUB_SCREEN_BOTTOM_CLEARANCE;

  const openNowPlaying = () => {
    if (!visible) return;
    router.push({
      pathname: '/player/[id]',
      params: {
        id: technique.id,
        resumeSec: String(Math.floor(session.positionSec)),
        ...(inPlaylist ? { playlistId: playlist.id } : {}),
      },
    });
  };

  const openNext = () => {
    if (!visible || !nextTechnique || !inPlaylist) return;
    void Haptics.selectionAsync();
    router.push({
      pathname: '/player/[id]',
      params: { id: nextTechnique.id, playlistId: playlist.id },
    });
  };

  const handleDismiss = () => {
    if (!visible) return;
    void Haptics.selectionAsync();
    dismissNowPlaying();
  };

  const presenceTranslate = presence.interpolate({
    inputRange: [0, 1],
    outputRange: reducedMotion ? [0, 0] : [16, 0],
  });
  const presenceScale = presence.interpolate({
    inputRange: [0, 1],
    outputRange: reducedMotion ? [1, 1] : [0.96, 1],
  });

  return (
    <Animated.View
      {...panResponder.panHandlers}
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.container,
        {
          bottom,
          // 떠 있는 재질: 밝은 면 + 가는 테두리 + 토큰 색 그림자 (스크롤되는 회색 카드와 섞이지 않게)
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.text,
          shadowOpacity: colors.isDark ? 0.42 : 0.1,
          opacity: Animated.multiply(presence, swipeFade),
          transform: [
            { translateY: Animated.add(presenceTranslate, dragY) },
            { scale: presenceScale },
          ],
        },
      ]}
    >
      <ScalePressable
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${technique.ko} 이어서 보기, ${subtitle}`}
        accessibilityHint="아래로 밀면 닫혀요"
        onPress={openNowPlaying}
        style={styles.main}
        contentStyle={styles.mainContent}
      >
        <View style={[styles.thumb, { backgroundColor: tint.bg }]}>
          {technique.videoId && !thumbFailed ? (
            <Image
              source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
              style={[StyleSheet.absoluteFill, styles.thumbCrop]}
              resizeMode="cover"
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <Text style={[styles.thumbKanji, { color: tint.fg }]} numberOfLines={1}>
              {technique.kanji}
            </Text>
          )}
        </View>
        <View style={styles.textCol}>
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {technique.ko}
          </Text>
          <Text
            style={[styles.subtitle, { color: colors.textSecondary }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {subtitle}
          </Text>
        </View>
      </ScalePressable>

      <View style={styles.controls}>
        <ScalePressable
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel={`${technique.ko} 이어서 재생`}
          hitSlop={6}
          onPress={openNowPlaying}
          style={styles.iconBtn}
        >
          <Ionicons name="play" size={22} color={colors.accent} {...HIDDEN_FROM_A11Y} />
        </ScalePressable>
        {nextTechnique && (
          <ScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="다음 연결 기술"
            accessibilityHint={nextTechnique.ko}
            hitSlop={6}
            onPress={openNext}
            style={styles.iconBtn}
          >
            <Ionicons
              name="play-skip-forward"
              size={19}
              color={colors.accent}
              {...HIDDEN_FROM_A11Y}
            />
          </ScalePressable>
        )}
        <ScalePressable
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel="미니 플레이어 닫기"
          hitSlop={6}
          onPress={handleDismiss}
          style={styles.iconBtn}
        >
          <Ionicons name="close" size={20} color={colors.textTertiary} {...HIDDEN_FROM_A11Y} />
        </ScalePressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    height: MINI_PLAYER_HEIGHT,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    paddingRight: 4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  main: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
  },
  mainContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCrop: {
    transform: [{ scale: 1.45 }],
  },
  thumbKanji: {
    fontSize: 12,
    fontWeight: '700',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    minWidth: 36,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
