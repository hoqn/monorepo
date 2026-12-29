import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Technique } from '@/types';
import { CATEGORY_LABEL } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { guideFor } from '@/data/technique-guides';
import { usePreferences } from '@/context/PreferencesContext';
import { glanceFromTechnique, hideHanjaInParens } from '@/lib/glance';
import { learnedCounts } from '@/lib/training-logs';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { HighlightText } from '@/components/HighlightText';
import { PAGE_MARGIN, RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

interface TechniqueRowProps {
  technique: Technique;
  href?: Href;
  onPress?: () => void;
  /** 예전 호출 호환용. 행은 선이 아니라 여백으로 나눈다 (quiet v7) */
  showDivider?: boolean;
  rightElement?: React.ReactNode;
  compact?: boolean;
  hideSummary?: boolean;
  useAppleZoom?: boolean;
  extraMeta?: string;
  noteLine?: string;
  /** 검색 결과에서 이름 중 검색어와 맞는 부분을 굵게 (밑줄 · 바탕색 없음) */
  highlightQuery?: string;
}

/**
 * 기술 한 줄: 사진 · 이름 · 원어와 분류(글자) · 오른쪽에는 배운 횟수(청색) 또는 화살표.
 * 분류는 색 없이 글자로만 쓴다. 시합 금지 기술은 메타 줄 끝에 빨강 글자로 알린다.
 */
export function TechniqueRow({
  technique,
  href,
  onPress,
  rightElement,
  compact = false,
  hideSummary = false,
  useAppleZoom = false,
  extraMeta,
  noteLine,
  highlightQuery,
}: TechniqueRowProps) {
  const colors = useThemeColors();
  const { trainingLogs } = usePreferences();
  const learned = learnedCounts(trainingLogs).get(technique.id) ?? 0;
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [technique.videoId]);

  const summary = useMemo(() => {
    if (compact || hideSummary) return undefined;
    const g = guideFor(technique.id);
    const raw = g?.glance ?? glanceFromTechnique(technique);
    return raw ? hideHanjaInParens(raw) : undefined;
  }, [compact, hideSummary, technique]);

  const thumbW = compact ? 64 : 100;
  const thumbH = compact ? 40 : 64;

  const renderThumbBox = () => {
    const inner = (
      <View
        collapsable={false}
        style={StyleSheet.flatten([
          styles.thumb,
          { width: thumbW, height: thumbH, backgroundColor: colors.fill },
        ])}
      >
        {technique.videoId && !imgErr ? (
          <Image
            source={{ uri: youtubeThumbnailUrl(technique.videoId) }}
            style={[StyleSheet.absoluteFill, styles.thumbCrop]}
            resizeMode="cover"
            onError={() => setImgErr(true)}
          />
        ) : (
          <Text style={[styles.kanjiFallback, { color: colors.t2 }]}>{technique.kanji}</Text>
        )}
      </View>
    );

    if (useAppleZoom && href) {
      return <Link.AppleZoom>{inner}</Link.AppleZoom>;
    }
    return inner;
  };

  const metaParts = [
    technique.jp,
    CATEGORY_LABEL[technique.category],
    !hideSummary && technique.isCore ? '입문' : null,
    extraMeta ?? null,
  ].filter((x): x is string => Boolean(x));

  const right =
    rightElement ??
    (learned > 0 ? (
      <Text style={[styles.learned, { color: colors.blueText }]} maxFontSizeMultiplier={1.4}>
        {`${learned}번 배움`}
      </Text>
    ) : (
      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.t2}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    ));

  const renderContent = (pressed: boolean) => (
    <View style={[styles.row, compact ? styles.rowCompact : null, { opacity: pressed ? 0.6 : 1 }]}>
      {renderThumbBox()}

      <View style={styles.content}>
        <HighlightText
          style={[styles.title, { color: colors.ink }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.4}
          query={highlightQuery}
        >
          {technique.ko}
        </HighlightText>
        <Text style={[styles.meta, { color: colors.t2 }]} numberOfLines={2} maxFontSizeMultiplier={1.4}>
          {metaParts.join(' · ')}
          {technique.isForbidden ? (
            <Text style={{ color: colors.red }}>{' · 시합 금지'}</Text>
          ) : null}
        </Text>
        {(noteLine ?? summary) && (
          <Text style={[styles.meta, { color: colors.t2 }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            {noteLine ?? summary}
          </Text>
        )}
      </View>

      {right}
    </View>
  );

  const a11yLabel = [
    technique.ko,
    technique.jp,
    CATEGORY_LABEL[technique.category],
    technique.isForbidden ? '시합 금지' : null,
    learned > 0 && !rightElement ? `${learned}번 배움` : null,
  ]
    .filter(Boolean)
    .join(', ');

  if (href) {
    return (
      <Link href={href} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={styles.rowPressable}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => onPress?.()}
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
      onPress={() => onPress?.()}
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
    minHeight: 82,
    paddingHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.sm,
    gap: SPACE.lg,
  },
  rowCompact: {
    minHeight: 56,
    gap: SPACE.md,
  },
  thumb: {
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCrop: {
    transform: [{ scale: 1.28 }],
  },
  kanjiFallback: {
    ...TYPE.small,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...TYPE.body,
    fontWeight: '600',
  },
  meta: {
    ...TYPE.small,
  },
  learned: {
    ...TYPE.small,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
