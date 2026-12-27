import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CORE_TECHNIQUES, TECHNIQUES, byId, groupOf } from '@/data/techniques';
import { categoryMetaOf } from '@/data/categories';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

type CoreFilter = 'all' | 'throw' | 'grapple';

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const colors = useThemeColors();
  const { bookmarkIds } = usePreferences();
  const isCoreView = slug === 'core';
  const isBookmarksView = slug === 'bookmarks';
  const meta = !isCoreView && !isBookmarksView && slug ? categoryMetaOf(slug) : undefined;
  const [coreOnly, setCoreOnly] = useState(false);
  const [coreGroup, setCoreGroup] = useState<CoreFilter>('all');

  useEffect(() => {
    setCoreOnly(false);
    setCoreGroup('all');
  }, [slug]);

  const items = useMemo(() => {
    if (isCoreView) return CORE_TECHNIQUES;
    if (isBookmarksView) {
      return bookmarkIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined);
    }
    return TECHNIQUES.filter((t) => t.category === slug);
  }, [isCoreView, isBookmarksView, bookmarkIds, slug]);

  const coreCount = useMemo(() => items.filter((t) => t.isCore).length, [items]);
  const hasCore = !isCoreView && !isBookmarksView && coreCount > 0;
  const throwCount = useMemo(
    () => items.filter((t) => groupOf(t.category) === '메치기').length,
    [items],
  );
  const grappleCount = useMemo(
    () => items.filter((t) => groupOf(t.category) === '굳히기').length,
    [items],
  );

  const visible = useMemo(() => {
    if (isCoreView) {
      if (coreGroup === 'throw') return items.filter((t) => groupOf(t.category) === '메치기');
      if (coreGroup === 'grapple') return items.filter((t) => groupOf(t.category) === '굳히기');
      return items;
    }
    return coreOnly ? items.filter((t) => t.isCore) : items;
  }, [isCoreView, coreGroup, coreOnly, items]);

  if (!isCoreView && !isBookmarksView && !meta) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          분류를 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const headerTitle = isCoreView
    ? '입문 핵심 기술'
    : isBookmarksView
      ? '즐겨찾기'
      : meta!.label;

  const tint = meta ? categoryTint(colors, meta.slug) : null;

  return (
    <>
      <Stack.Screen options={{ title: headerTitle }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
      >
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {isCoreView ? (
            <View style={[styles.kanjiChip, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.kanjiText, { color: colors.accent }]}>핵심</Text>
            </View>
          ) : isBookmarksView ? (
            <View style={[styles.kanjiChip, { backgroundColor: colors.amberSoft }]}>
              <Ionicons name="bookmark" size={16} color={colors.amber} />
            </View>
          ) : (
            <View style={[styles.kanjiChip, { backgroundColor: tint!.bg }]}>
              <Text style={[styles.kanjiText, { color: tint!.fg }]}>{meta!.kanji}</Text>
            </View>
          )}
          <View style={styles.bannerBody}>
            <Text style={[styles.bannerTitle, { color: colors.text }]}>
              {isCoreView
                ? `입문 핵심 · ${items.length}개`
                : isBookmarksView
                  ? `즐겨찾기 · ${items.length}개`
                  : `${meta!.group} · ${meta!.count}개`}
            </Text>
            <Text
              style={[styles.bannerSub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              {isCoreView
                ? '유도를 시작할 때 가장 먼저 익히면 좋은 기술'
                : isBookmarksView
                  ? '저장해 둔 기술을 한 번에 꺼내 봐요'
                  : meta!.subtitle}
            </Text>
          </View>
        </View>

        {isCoreView && (
          <View style={styles.filterRow}>
            {[
              { label: `전체 ${items.length}`, active: coreGroup === 'all', value: 'all' as const },
              { label: `메치기 ${throwCount}`, active: coreGroup === 'throw', value: 'throw' as const },
              { label: `굳히기 ${grappleCount}`, active: coreGroup === 'grapple', value: 'grapple' as const },
            ].map((chip) => (
              <Pressable
                key={chip.value}
                accessibilityRole="button"
                accessibilityState={{ selected: chip.active }}
                hitSlop={6}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setCoreGroup(chip.value);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: chip.active ? colors.accent : colors.surface,
                    borderColor: chip.active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: chip.active ? colors.onAccent : colors.textSecondary },
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  {chip.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {hasCore && (
          <View style={styles.filterRow}>
            {[
              { label: `전체 ${items.length}`, active: !coreOnly, onPress: () => setCoreOnly(false) },
              {
                label: `입문 핵심 ${coreCount}`,
                active: coreOnly,
                onPress: () => setCoreOnly(true),
              },
            ].map((chip) => (
              <Pressable
                key={chip.label}
                accessibilityRole="button"
                accessibilityState={{ selected: chip.active }}
                hitSlop={6}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  void Haptics.selectionAsync();
                  chip.onPress();
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: chip.active ? colors.accent : colors.surface,
                    borderColor: chip.active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: chip.active ? colors.onAccent : colors.textSecondary },
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  {chip.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {isBookmarksView && visible.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIcon, { backgroundColor: colors.amberSoft }]}>
              <Ionicons name="bookmark-outline" size={24} color={colors.amber} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              아직 즐겨찾기한 기술이 없어요
            </Text>
            <Text
              style={[styles.emptySub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              기술 상세 우측 상단 북마크를 눌러 저장해 보세요.
            </Text>
            <ScalePressable
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="입문 핵심 보러 가기"
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/category/core');
              }}
              contentStyle={[styles.emptyCta, { backgroundColor: colors.accent }]}
            >
              <Text
                style={[styles.emptyCtaText, { color: colors.onAccent }]}
                maxFontSizeMultiplier={1.25}
              >
                입문 핵심 보러 가기
              </Text>
            </ScalePressable>
          </View>
        ) : (
          <View
            style={[
              styles.listCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {visible.map((tech, idx) => (
              <TechniqueRow
                key={tech.id}
                technique={tech}
                href={`/technique/${tech.id}`}
                showDivider={idx < visible.length - 1}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: SPACE.lg,
    gap: SPACE.md,
    paddingBottom: 32,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    padding: SPACE.lg,
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  kanjiChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kanjiText: {
    fontSize: 15,
    fontWeight: '800',
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 13,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  filterChip: {
    minHeight: 34,
    paddingVertical: 6,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  listCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.xxl,
    alignItems: 'center',
    gap: SPACE.sm,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyCta: {
    marginTop: SPACE.sm,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: SPACE.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '700',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    fontSize: 15,
  },
});
