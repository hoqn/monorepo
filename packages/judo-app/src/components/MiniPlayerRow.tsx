import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from '@/components/ScalePressable';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import type { MiniPlayerInk } from '@/lib/liquid-glass';
import type { MiniPlayerModel } from '@/lib/use-mini-player';

interface MiniPlayerRowProps {
  model: MiniPlayerModel;
  ink: MiniPlayerInk;
  /** 아래로 밀어 닫기가 실제로 되는 곳에서만 VoiceOver에 알려 준다 */
  swipeToDismiss?: boolean;
  /** 나가는 중에는 눌러도 아무 일도 없게 */
  interactive?: boolean;
}

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/**
 * 「지금 보던 기술」 한 줄 (썸네일 · 제목 · 부제 · 재생 · 다음 · 닫기). YouTube RMF: 여기에는 WebView를 두지 않는다.
 * 정지 썸네일과 저장된 재생 위치만 보여 주고, 누르면 그 위치부터 이어서 재생한다.
 * 배경 · 테두리 · 그림자는 그리지 않는다 (바깥 재질이 맡는다).
 */
export function MiniPlayerRow({
  model,
  ink,
  swipeToDismiss = false,
  interactive = true,
}: MiniPlayerRowProps) {
  const { technique, nextTechnique, subtitle, tint } = model;
  const [thumbFailed, setThumbFailed] = useState(false);
  useEffect(() => {
    setThumbFailed(false);
  }, [technique.videoId]);

  const guard = (fn: () => void) => () => {
    if (interactive) fn();
  };

  return (
    <View style={styles.row}>
      <ScalePressable
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${technique.ko} 이어서 보기, ${subtitle}`}
        accessibilityHint={swipeToDismiss ? '아래로 밀면 닫혀요' : undefined}
        onPress={guard(model.open)}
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
            style={[styles.title, { color: ink.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {technique.ko}
          </Text>
          <Text
            style={[styles.subtitle, { color: ink.textSecondary }]}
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
          onPress={guard(model.open)}
          style={styles.iconBtn}
        >
          <Ionicons name="play" size={22} color={ink.accent} {...HIDDEN_FROM_A11Y} />
        </ScalePressable>
        {nextTechnique && (
          <ScalePressable
            scaleTo={0.88}
            accessibilityRole="button"
            accessibilityLabel="다음 연결 기술"
            accessibilityHint={nextTechnique.ko}
            hitSlop={6}
            onPress={guard(model.openNext)}
            style={styles.iconBtn}
          >
            <Ionicons
              name="play-skip-forward"
              size={19}
              color={ink.accent}
              {...HIDDEN_FROM_A11Y}
            />
          </ScalePressable>
        )}
        <ScalePressable
          scaleTo={0.88}
          accessibilityRole="button"
          accessibilityLabel="미니 플레이어 닫기"
          hitSlop={6}
          onPress={guard(model.dismiss)}
          style={styles.iconBtn}
        >
          <Ionicons name="close" size={20} color={ink.textTertiary} {...HIDDEN_FROM_A11Y} />
        </ScalePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 4,
    paddingRight: 2,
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
    width: 42,
    height: 42,
    borderRadius: 12,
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
    gap: 1,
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
    minWidth: 38,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
