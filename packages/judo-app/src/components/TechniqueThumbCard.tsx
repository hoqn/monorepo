import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { Technique } from '@/types';
import { CATEGORY_LABEL, groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

interface TechniqueThumbCardProps {
  technique: Technique;
  width?: number;
}

export function TechniqueThumbCard({ technique, width = 168 }: TechniqueThumbCardProps) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [imgErr, setImgErr] = useState(false);
  const thumbHeight = Math.round((width * 9) / 16);

  return (
    <Link href={`/technique/${technique.id}`} asChild>
      <Pressable style={{ width }} onPress={() => void Haptics.selectionAsync()}>
        {({ pressed }) => (
          <Link.AppleZoom>
            <View
              collapsable={false}
              style={StyleSheet.flatten([
                styles.card,
                {
                  width,
                  backgroundColor: colors.surface,
                  opacity: pressed ? 0.88 : 1,
                },
              ])}
            >
              <View
                style={[styles.thumbBox, { width, height: thumbHeight, backgroundColor: tint.bg }]}
              >
                {technique.videoId && !imgErr ? (
                  <Image
                    source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    onError={() => setImgErr(true)}
                  />
                ) : (
                  <Text style={[styles.kanjiFallback, { color: tint.fg }]}>{technique.kanji}</Text>
                )}
                {technique.isCore && (
                  <View style={[styles.corePill, { backgroundColor: 'rgba(17,24,39,0.72)' }]}>
                    <Text style={styles.corePillText}>입문</Text>
                  </View>
                )}
                {technique.videoId && (
                  <View style={styles.playBadge}>
                    <Ionicons name="play" size={11} color="#FFFFFF" />
                  </View>
                )}
              </View>
              <View style={styles.body}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                  {technique.ko}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {CATEGORY_LABEL[technique.category]} · {technique.jp}
                </Text>
              </View>
              <View
                pointerEvents="none"
                style={[styles.cardBorder, { borderColor: colors.border }]}
              />
            </View>
          </Link.AppleZoom>
        )}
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
    left: 6,
    top: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  corePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  playBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1,
  },
  body: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm + 2,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  sub: {
    fontSize: 12,
  },
});
