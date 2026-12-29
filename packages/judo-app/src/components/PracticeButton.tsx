import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from '@/components/ScalePressable';
import { EASE_OUT, FADE_MS, FILL_MS, fillCoverScale } from '@/lib/motion';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { RADIUS, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

const PAD_LEFT = 14;
const PAD_RIGHT = 18;
const RING = 20;

/**
 * 수련 버튼 (오늘 배움 · 오늘 기록).
 * - 하기 전: 채움 회색 위 먹색, 빈 고리 아이콘 (고리는 「체크하면 청색이 된다」는 뜻, 더하기와 구분)
 * - 한 뒤: 청색 위 흰 글자, 체크 아이콘. 같은 이름을 유지한다
 *
 * 물듦: 켤 때 고리 자리에서 고리 크기의 청색 원이 알약을 다 덮을 때까지 커진다 (scale만, FILL_MS).
 * 끌 때는 FADE_MS로 흐려진다. 중간에 다시 누르면 지금 값에서 되돌아간다.
 * 동작 줄이기에서는 커지지 않고 FADE_MS 불투명도만 바뀐다.
 */
export function PracticeButton({
  label,
  done,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  animate = true,
  fillToken = 0,
}: {
  label: string;
  done: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** false면 done이 바뀌어도 움직이지 않고 바로 바뀐다 (화면 밖에서 바뀐 경우) */
  animate?: boolean;
  /** 바뀔 때마다 (done일 때) 물듦을 처음부터 한 번 더 보여 준다 */
  fillToken?: number;
}) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const grow = useRef(new Animated.Value(done ? 1 : 0)).current;
  const fade = useRef(new Animated.Value(done ? 1 : 0)).current;
  const [size, setSize] = useState({ w: 132, h: 44 });
  const prevDone = useRef(done);
  const prevToken = useRef(fillToken);
  // 콜백이 오래된 값을 읽지 않도록 (동작 줄이기, 지금 보이는 grow · fade 값)
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const growValueRef = useRef(done ? 1 : 0);
  const fadeValueRef = useRef(done ? 1 : 0);
  useEffect(() => {
    const g = grow.addListener(({ value }) => {
      growValueRef.current = value;
    });
    const f = fade.addListener(({ value }) => {
      fadeValueRef.current = value;
    });
    return () => {
      grow.removeListener(g);
      fade.removeListener(f);
    };
  }, [grow, fade]);

  const setGrow = (v: number) => {
    grow.setValue(v);
    growValueRef.current = v;
  };
  const setFade = (v: number) => {
    fade.setValue(v);
    fadeValueRef.current = v;
  };
  const timing = (value: Animated.Value, toValue: number, duration: number) =>
    Animated.timing(value, { toValue, duration, easing: EASE_OUT, useNativeDriver: true });

  const playFill = (fromStart: boolean) => {
    grow.stopAnimation();
    fade.stopAnimation();
    const g = growValueRef.current;
    const f = fadeValueRef.current;
    if (reducedMotionRef.current) {
      setGrow(1);
      timing(fade, 1, FADE_MS).start();
      return;
    }
    if (fromStart) {
      setGrow(0);
      setFade(1);
      timing(grow, 1, FILL_MS).start();
      return;
    }
    if (g >= 0.99) {
      // 다 덮인 채 흐려지던 중: 크기는 두고 다시 짙어진다
      setGrow(1);
      if (f < 1) timing(fade, 1, FADE_MS).start();
      return;
    }
    // 커지던 중이거나 다 꺼진 뒤(grow 0): 지금 크기에서 남은 만큼만 커진다
    const growAnim = timing(grow, 1, Math.max(100, Math.round((1 - g) * FILL_MS)));
    if (g > 0 && f < 0.99) {
      // 흐려지던 원이 보이고 있었다면 튀지 않게 함께 짙어진다
      Animated.parallel([growAnim, timing(fade, 1, FADE_MS)]).start();
    } else {
      setFade(1);
      growAnim.start();
    }
  };

  const playUnfill = () => {
    // 원이 더 커지지 않게 먼저 멈추고 흐린다
    grow.stopAnimation();
    fade.stopAnimation();
    timing(fade, 0, FADE_MS).start(({ finished }) => {
      if (finished) setGrow(0);
    });
  };

  useEffect(() => {
    if (prevDone.current === done) return;
    prevDone.current = done;
    if (!animate) {
      grow.stopAnimation();
      fade.stopAnimation();
      setGrow(done ? 1 : 0);
      setFade(done ? 1 : 0);
      return;
    }
    if (done) playFill(false);
    else playUnfill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, animate]);

  useEffect(() => {
    if (prevToken.current === fillToken) return;
    prevToken.current = fillToken;
    if (done) playFill(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fillToken]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 0.5 || Math.abs(height - size.h) > 0.5) {
      setSize({ w: width, h: height });
    }
  };

  const cover = fillCoverScale(size.w, size.h, PAD_LEFT + RING / 2, RING);
  // 0이면 원이 보이지 않고, 조금이라도 진행하면 고리 크기에서 시작해 알약을 덮는다
  const discScale = grow.interpolate({ inputRange: [0, 1], outputRange: [1, cover] });
  const discOpacity = Animated.multiply(
    fade,
    grow.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 1, 1] }),
  );
  // 흰 글자 · 체크는 원이 글자 아래를 덮은 뒤에야 나타난다 (회색 위 흰 글자 번쩍임 없음)
  const doneLayerOpacity = Animated.multiply(
    fade,
    grow.interpolate({ inputRange: [0, 0.22, 0.68, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' }),
  );
  const idleLayerOpacity = Animated.subtract(1, doneLayerOpacity);
  // 빈 고리는 원이 커지기 시작하자마자 사라진다 (커지는 청색 원 위에 먹색 고리가 남지 않게).
  // 끌 때는 fade를 따라 다시 나타난다
  const ringOpacity = Animated.subtract(
    1,
    Animated.multiply(
      fade,
      grow.interpolate({ inputRange: [0, 0.16, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
    ),
  );

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: done }}
      onPress={onPress}
      contentStyle={[styles.pill, { backgroundColor: colors.fill }]}
    >
      <View onLayout={onLayout} style={styles.row}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.disc,
            { backgroundColor: colors.blue, opacity: discOpacity, transform: [{ scale: discScale }] },
          ]}
        />
        <Animated.View style={[styles.content, { opacity: idleLayerOpacity }]}>
          <Animated.View style={{ opacity: ringOpacity }}>
            <Ionicons
              name="ellipse-outline"
              size={RING}
              color={colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </Animated.View>
          <Text style={[styles.label, { color: colors.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            {label}
          </Text>
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.content, styles.overlay, { opacity: doneLayerOpacity }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="checkmark" size={RING} color={colors.onBlue} />
          <Text style={[styles.label, { color: colors.onBlue }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            {label}
          </Text>
        </Animated.View>
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  row: {
    minHeight: 44,
    justifyContent: 'center',
  },
  disc: {
    position: 'absolute',
    left: PAD_LEFT,
    top: '50%',
    marginTop: -RING / 2,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: PAD_LEFT,
    paddingRight: PAD_RIGHT,
    paddingVertical: 10,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  label: {
    ...TYPE.body,
    lineHeight: 22,
    fontWeight: '600',
  },
});
