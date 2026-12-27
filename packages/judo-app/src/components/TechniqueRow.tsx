import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import type { Technique } from '@/types';
import { CATEGORY_LABEL, groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { guideFor } from '@/data/technique-guides';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

interface TechniqueRowProps {
  technique: Technique;
  href?: Href;
  onPress?: () => void;
  showDivider?: boolean;
  rightElement?: React.ReactNode;
  compact?: boolean;
}

export function TechniqueRow({
  technique,
  href,
  onPress,
  showDivider = true,
  rightElement,
  compact = false,
}: TechniqueRowProps) {
  const colors = useThemeColors();
  const tint = groupTint(colors, groupOf(technique.category));
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [technique.videoId]);

  const summary = useMemo(() => {
    if (compact) return undefined;
    const g = guideFor(technique.id);
    const raw = g?.glance ?? glanceFromTechnique(technique);
    return raw ? hideHanjaInParens(raw) : undefined;
  }, [compact, technique]);

  const thumbW = compact ? 64 : 84;
  const thumbH = Math.round((thumbW * 9) / 16);
  const dividerInset = SPACE.lg + thumbW + SPACE.md;

  const renderContent = (pressed: boolean) => (
    <View style={{ backgroundColor: colors.surface }}>
      <View
        style={StyleSheet.flatten([
          styles.row,
          {
            backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
          },
        ])}
      >
        <View style={[styles.thumb, { width: thumbW, height: thumbH, backgroundColor: tint.bg }]}>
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
        </View>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {technique.ko}
            </Text>
            {technique.isCore && (
              <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
                <Text
                  style={[styles.badgeText, { color: colors.accent }]}
                  maxFontSizeMultiplier={1.15}
                >
                  입문
                </Text>
              </View>
            )}
            {technique.isForbidden && (
              <View style={[styles.badge, { backgroundColor: colors.dangerSoft }]}>
                <Text
                  style={[styles.badgeText, { color: colors.danger }]}
                  maxFontSizeMultiplier={1.15}
                >
                  금지
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
            {technique.jp} · {CATEGORY_LABEL[technique.category]}
          </Text>
          {summary && (
            <Text style={[styles.summary, { color: colors.textTertiary }]} numberOfLines={1}>
              {summary}
            </Text>
          )}
        </View>

        {rightElement ?? <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />}
      </View>
      {showDivider && (
        <View
          style={[
            styles.divider,
            { backgroundColor: colors.border, marginLeft: dividerInset },
          ]}
        />
      )}
    </View>
  );

  const handlePress = () => {
    void Haptics.selectionAsync();
    onPress?.();
  };

  const a11yLabel = `${technique.ko}, ${technique.jp}, ${CATEGORY_LABEL[technique.category]}`;

  if (href) {
    return (
      <Link href={href} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={styles.rowPressable}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={handlePress}
        >
          {({ pressed }) => renderContent(pressed)}
        </Pressable>
      </Link>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={styles.rowPressable}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={handlePress}
    >
      {({ pressed }) => renderContent(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowPressable: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  thumb: {
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  kanjiFallback: {
    fontSize: 13,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  meta: {
    fontSize: 13,
  },
  summary: {
    fontSize: 12,
    marginTop: 1,
  },
});
