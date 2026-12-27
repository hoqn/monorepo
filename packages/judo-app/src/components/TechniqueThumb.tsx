import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { groupTint, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

/**
 * 정지 썸네일 (활성 플레이어가 아니므로 강도관 로고·글자 상자를 가리도록 가운데 확대 크롭).
 * 영상이 없거나 이미지를 못 불러오면 분류 색 위에 한자를 보여 준다.
 */
export function TechniqueThumb({
  technique,
  width,
  height,
  radius = 8,
  scale = 1.28,
}: {
  technique: Technique;
  width: number;
  height: number;
  radius?: number;
  scale?: number;
}) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [technique.videoId]);

  return (
    <View
      style={[
        styles.box,
        { width, height, borderRadius: radius, backgroundColor: tint.bg },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {technique.videoId && !failed ? (
        <Image
          source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
          style={[StyleSheet.absoluteFill, { transform: [{ scale }] }]}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text
          style={[styles.kanji, { color: tint.fg, fontSize: Math.max(9, Math.round(height / 3.4)) }]}
          numberOfLines={1}
        >
          {technique.kanji}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: 'hidden',
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanji: {
    fontWeight: '700',
  },
});
