import React, { useEffect, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { Technique } from '@/types';
import { CATEGORY_LABEL, groupOf } from '@/data/techniques';
import { youtubeHqThumbnailUrl, youtubeThumbnailUrl } from '@/data/video-scenes';
import { usePressScale, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { OVERLAY_PILL, RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

interface TechniqueThumbCardProps {
  technique: Technique;
  width?: number;
  showCoreBadge?: boolean;
}

export function TechniqueThumbCard({
  technique,
  width = 168,
  showCoreBadge = true,
}: TechniqueThumbCardProps) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [thumbStage, setThumbStage] = useState<'hd' | 'mq' | 'failed'>('hd');
  const { scale, reducedMotion, onPressIn, onPressOut } = usePressScale(0.965);
  const thumbHeight = Math.round((width * 9) / 16);

  useEffect(() => {
    setThumbStage('hd');
  }, [technique.videoId]);

  const thumbUri =
    technique.videoId && thumbStage !== 'failed'
      ? thumbStage === 'hd'
        ? youtubeHqThumbnailUrl(technique.videoId)
        : youtubeThumbnailUrl(technique.videoId)
      : null;

  return (
    <Link href={`/technique/${technique.id}`} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${technique.ko}, ${CATEGORY_LABEL[technique.category]}`}
        style={({ pressed }) => [
          { width },
          reducedMotion && pressed ? { opacity: 0.76 } : null,
        ]}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => void Haptics.selectionAsync()}
      >
        <Animated.View style={{ transform: [{ scale }] }}>
          <Link.AppleZoom>
            <View
              collapsable={false}
              style={StyleSheet.flatten([
                styles.card,
                {
                  width,
                  backgroundColor: colors.surface,
                },
              ])}
            >
              <View
                style={[styles.thumbBox, { width, height: thumbHeight, backgroundColor: tint.bg }]}
              >
                {thumbUri ? (
                  <Image
                    source={{ uri: thumbUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    onError={() => setThumbStage((prev) => (prev === 'hd' ? 'mq' : 'failed'))}
                  />
                ) : (
                  <Text style={[styles.kanjiFallback, { color: tint.fg }]}>{technique.kanji}</Text>
                )}
                {showCoreBadge && technique.isCore && (
                  <View style={styles.corePill}>
                    <Text style={styles.corePillText} maxFontSizeMultiplier={1.15}>
                      입문
                    </Text>
                  </View>
                )}
                {technique.videoId && (
                  <View style={styles.playBadge}>
                    <Ionicons name="play" size={12} color={OVERLAY_PILL.fg} />
                  </View>
                )}
              </View>
              <View style={styles.body}>
                <Text style={[styles.catLabel, { color: tint.fg }]} numberOfLines={1}>
                  {CATEGORY_LABEL[technique.category]}
                </Text>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {technique.ko}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {technique.jp} · {technique.kanji}
                </Text>
              </View>
              <View
                pointerEvents="none"
                style={[styles.cardBorder, { borderColor: colors.border }]}
              />
            </View>
          </Link.AppleZoom>
        </Animated.View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cardBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  thumbBox: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  kanjiFallback: {
    fontSize: 22,
    fontWeight: '700',
    opacity: 0.85,
  },
  corePill: {
    position: 'absolute',
    left: 8,
    top: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: OVERLAY_PILL.badgeBg,
  },
  corePillText: {
    color: OVERLAY_PILL.fg,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  playBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: OVERLAY_PILL.playBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1.5,
  },
  body: {
    paddingHorizontal: SPACE.md,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 3,
  },
  catLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  sub: {
    fontSize: 12,
  },
});
