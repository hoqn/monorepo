import React, { useEffect, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import type { Technique } from '@/types';
import { CATEGORY_LABEL, groupOf } from '@/data/techniques';
import { youtubeHqThumbnailUrl, youtubeThumbnailUrl } from '@/data/video-scenes';
import { usePressScale, PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import {
  RADIUS,
  SERIF_FONT,
  SPACE,
  cardElevation,
  groupTint,
  useThemeColors,
} from '@/theme/colors';

interface TechniqueThumbCardProps {
  technique: Technique;
  width?: number;
  href?: Href;
  compact?: boolean;
}

export function TechniqueThumbCard({
  technique,
  width = 168,
  href,
  compact = false,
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

  const targetHref: Href = href ?? `/technique/${technique.id}`;

  return (
    <Link href={targetHref} asChild>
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
      >
        <Animated.View
          style={[
            styles.card,
            { backgroundColor: colors.surface },
            cardElevation(colors.isDark),
            { transform: [{ scale }] },
          ]}
        >
          <Link.AppleZoom>
            <View
              collapsable={false}
              style={StyleSheet.flatten([
                styles.thumbFrame,
                {
                  width,
                  height: thumbHeight,
                  backgroundColor: tint.bg,
                },
              ])}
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
              <View
                pointerEvents="none"
                style={[styles.cardBorder, { borderColor: colors.border }]}
              />
            </View>
          </Link.AppleZoom>

          <View style={compact ? styles.metaCompact : styles.meta}>
            <View style={styles.titleRow}>
              <Text
                style={[compact ? styles.titleCompact : styles.title, { color: colors.text }]}
                numberOfLines={1}
              >
                {technique.ko}
              </Text>
              {technique.isForbidden && (
                <View style={[styles.dangerPill, { backgroundColor: colors.dangerSoft }]}>
                  <Text
                    style={[styles.dangerPillText, { color: colors.danger }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    금지
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
              {technique.jp} · {CATEGORY_LABEL[technique.category]}
            </Text>
          </View>

          <View
            pointerEvents="none"
            style={[styles.cardOutline, { borderColor: colors.border }]}
          />
        </Animated.View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
  },
  thumbFrame: {
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBorder: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    borderCurve: 'continuous',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cardOutline: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  kanjiFallback: {
    fontFamily: SERIF_FONT,
    fontSize: 22,
    fontWeight: '700',
    opacity: 0.85,
  },
  meta: {
    gap: 2,
    paddingHorizontal: SPACE.sm + 2,
    paddingVertical: SPACE.sm + 1,
  },
  metaCompact: {
    gap: 1,
    paddingHorizontal: SPACE.sm + 1,
    paddingVertical: SPACE.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  titleCompact: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  dangerPill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderCurve: 'continuous',
  },
  dangerPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sub: {
    fontSize: 12,
    lineHeight: 16,
  },
});
