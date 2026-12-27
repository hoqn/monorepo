import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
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
  const canvas = colors.isDark ? colors.bg : colors.surface;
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
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          분류를 찾을 수 없어요.
        </Text>
      </View>
    );
  }

  const headerTitle = isCoreView
    ? '입문 핵심'
    : isBookmarksView
      ? '즐겨찾기'
      : meta!.label;

  const tint = meta ? categoryTint(colors, meta.slug) : null;

  return (
    <>
      <Stack.Screen options={{ title: headerTitle }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {meta && tint && (
          <View style={styles.metaRow}>
            <Text style={[styles.metaKanji, { color: tint.fg }]}>{meta.kanji}</Text>
            <Text
              style={[styles.metaSub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              {meta.subtitle}
            </Text>
          </View>
        )}

        {isCoreView && (
          <View style={[styles.tabBarWrap, { borderBottomColor: colors.border }]}>
            <View style={styles.tabRow}>
              {[
                { label: `전체 ${items.length}`, active: coreGroup === 'all', value: 'all' as const },
                { label: `메치기 ${throwCount}`, active: coreGroup === 'throw', value: 'throw' as const },
                { label: `굳히기 ${grappleCount}`, active: coreGroup === 'grapple', value: 'grapple' as const },
              ].map((tab) => (
                <Pressable
                  key={tab.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab.active }}
                  hitSlop={6}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setCoreGroup(tab.value);
                  }}
                  style={styles.tabItem}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: tab.active ? colors.text : colors.textTertiary,
                        fontWeight: tab.active ? '700' : '500',
                      },
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.tabIndicator,
                      { backgroundColor: tab.active ? colors.accent : 'transparent' },
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {hasCore && (
          <View style={[styles.tabBarWrap, { borderBottomColor: colors.border }]}>
            <View style={styles.tabRow}>
              {[
                { label: `전체 ${items.length}`, active: !coreOnly, onPress: () => setCoreOnly(false) },
                { label: `입문 핵심 ${coreCount}`, active: coreOnly, onPress: () => setCoreOnly(true) },
              ].map((tab) => (
                <Pressable
                  key={tab.label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab.active }}
                  hitSlop={6}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    tab.onPress();
                  }}
                  style={styles.tabItem}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: tab.active ? colors.text : colors.textTertiary,
                        fontWeight: tab.active ? '700' : '500',
                      },
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.tabIndicator,
                      { backgroundColor: tab.active ? colors.accent : 'transparent' },
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {isBookmarksView && visible.length === 0 ? (
          <View style={styles.emptyBlock}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              저장한 기술이 없어요
            </Text>
            <Text
              style={[styles.emptySub, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              기술 상세 우측 상단 북마크를 눌러 자주 볼 기술을 모아 둘 수 있어요.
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
            style={
              !isCoreView && !hasCore
                ? [styles.hairlineTop, { borderTopColor: colors.border }]
                : undefined
            }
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
    paddingTop: SPACE.xs,
    paddingBottom: 40,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.md,
  },
  metaKanji: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  metaSub: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  tabBarWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.lg,
  },
  tabItem: {
    paddingTop: SPACE.xs + 2,
    paddingBottom: SPACE.sm + 2,
    position: 'relative',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    borderRadius: 1,
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  emptyBlock: {
    paddingHorizontal: SPACE.xl,
    paddingTop: 64,
    alignItems: 'center',
    gap: SPACE.sm,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },
  emptyCta: {
    marginTop: SPACE.md,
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
