import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '@/theme/colors';

interface KuzushiCompassProps {
  /** 표준 방위각(0=앞/위, 45=오른앞, 90=오른쪽, 135=오른뒤, 180=뒤/아래, 225=왼뒤, 270=왼쪽, 315=왼앞) */
  angleDeg: number;
  /** 선택적 짧은 한글 방향 라벨 (예: '앞', '오른뒤') */
  label?: string;
  size?: number;
}

/**
 * 8방향 무너뜨리기(구즈시) 미니 컴퍼스.
 * 외부 SVG/Canvas 의존성 없이 순수 RN 기하 레이어로 라이트·다크 모드 모두 선명하게 렌더링한다.
 */
export function KuzushiCompass({ angleDeg, label, size = 34 }: KuzushiCompassProps) {
  const colors = useThemeColors();
  const radius = size / 2;
  const shaftLen = Math.round(size * 0.34);
  const headSize = Math.max(5, Math.round(size * 0.17));

  return (
    <View
      accessible
      accessibilityLabel={label ? `무너뜨리기 방향 ${label}` : `무너뜨리기 방향 ${angleDeg}도`}
      style={styles.wrap}
    >
      <View
        style={[
          styles.dial,
          {
            width: size,
            height: size,
            borderRadius: radius,
            borderColor: colors.border,
          },
        ]}
      >
        {/* 4방위 미세 기준 눈금 */}
        <View
          style={[
            styles.tickTop,
            { backgroundColor: colors.border },
          ]}
        />
        <View
          style={[
            styles.tickBottom,
            { backgroundColor: colors.border },
          ]}
        />
        <View
          style={[
            styles.tickLeft,
            { backgroundColor: colors.border },
          ]}
        />
        <View
          style={[
            styles.tickRight,
            { backgroundColor: colors.border },
          ]}
        />

        {/* 회전하는 방향 벡터 (0deg = 12시/앞쪽) */}
        <View
          style={[
            styles.needleContainer,
            {
              width: size,
              height: size,
              transform: [{ rotate: `${angleDeg}deg` }],
            },
          ]}
        >
          <View
            style={[
              styles.arrowHead,
              {
                width: headSize,
                height: headSize,
                borderTopColor: colors.amber,
                borderRightColor: colors.amber,
                marginTop: Math.max(3, Math.round(size * 0.12)),
              },
            ]}
          />
          <View
            style={[
              styles.shaft,
              {
                height: shaftLen,
                backgroundColor: colors.amber,
                marginTop: -Math.round(headSize * 0.55),
              },
            ]}
          />
        </View>

        {/* 중심점 */}
        <View style={[styles.centerDot, { backgroundColor: colors.textTertiary }]} />
      </View>

      {label ? (
        <Text
          style={[styles.label, { color: colors.amber }]}
          maxFontSizeMultiplier={1.15}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dial: {
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tickTop: {
    position: 'absolute',
    top: 2,
    width: 1,
    height: 2.5,
  },
  tickBottom: {
    position: 'absolute',
    bottom: 2,
    width: 1,
    height: 2.5,
  },
  tickLeft: {
    position: 'absolute',
    left: 2,
    width: 2.5,
    height: 1,
  },
  tickRight: {
    position: 'absolute',
    right: 2,
    width: 2.5,
    height: 1,
  },
  needleContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  arrowHead: {
    borderTopWidth: 1.75,
    borderRightWidth: 1.75,
    transform: [{ rotate: '-45deg' }],
  },
  shaft: {
    width: 1.75,
    borderRadius: 1,
  },
  centerDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
