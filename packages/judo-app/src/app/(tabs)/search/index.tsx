import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { SearchBarCommands } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { searchAll } from '@/lib/unified-search';
import { usePreferences } from '@/context/PreferencesContext';
import { useScrollToTopOnReselect, useTabContentBottomPadding } from '@/lib/tab-bar';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const SUGGESTED_QUERIES = ['ㅇㄷㄹ', '업어치기', '구즈시', '낙법', '안뒤축'] as const;

/** 검색어가 있을 때의 통합 결과 (기술 · 용어 · 기초 · 비슷한 기술) */
function SearchResults({ query, bottomPadding }: { query: string; bottomPadding: number }) {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const results = useMemo(() => searchAll(query), [query]);
  const totalExact =
    results.techniques.length + results.terms.length + results.fundamentals.length;
  const isChoseong = /^[ㄱ-ㅎ\s]+$/.test(query);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollToTop = useScrollToTopOnReselect('search', scrollRef);

  const openTerm = (id: string) => {
    Keyboard.dismiss();
    router.push(`/term/${id}`);
  };

  const openFundamental = (id: string) => {
    Keyboard.dismiss();
    router.push({ pathname: '/basics', params: { fundamentalId: id } });
  };

  return (
    <ScrollView
      ref={scrollRef}
      {...scrollToTop}
      style={{ flex: 1, backgroundColor: canvas }}
      contentContainerStyle={[styles.searchScroll, { paddingBottom: bottomPadding }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {results.techniques.length > 0 && (
        <View style={styles.searchSection}>
          <View style={styles.searchSectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>기술</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              {results.techniques.length}
            </Text>
          </View>
          <View>
            {results.techniques.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                showDivider={false}
              />
            ))}
          </View>
        </View>
      )}

      {results.terms.length > 0 && (
        <View style={styles.searchSection}>
          <View style={styles.searchSectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>용어</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              {results.terms.length}
            </Text>
          </View>
          <View>
            {results.terms.map((term) => (
              <Pressable
                key={term.id}
                accessibilityRole="button"
                accessibilityLabel={`${term.term}, ${TERM_CATEGORY_LABEL[term.category]}`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openTerm(term.id)}
                style={({ pressed }) => [
                  styles.itemRow,
                  { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                ]}
              >
                <View style={styles.itemBody}>
                  <View style={styles.itemTitleLine}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>{term.term}</Text>
                    {term.japanese && (
                      <Text style={[styles.itemSubInline, { color: colors.textTertiary }]}>
                        {term.japanese}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[styles.itemDesc, { color: colors.textSecondary }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {term.shortDefinition}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={colors.textTertiary}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {results.fundamentals.length > 0 && (
        <View style={styles.searchSection}>
          <View style={styles.searchSectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>기초</Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              {results.fundamentals.length}
            </Text>
          </View>
          <View>
            {results.fundamentals.map(({ fundamental, matchedSegment }) => (
              <Pressable
                key={fundamental.id}
                accessibilityRole="button"
                accessibilityLabel={`${fundamental.koreanName} 기초 영상 보기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => openFundamental(fundamental.id)}
                style={({ pressed }) => [
                  styles.itemRow,
                  { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
                ]}
              >
                <View style={styles.itemBody}>
                  <View style={styles.itemTitleLine}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>
                      {fundamental.koreanName}
                    </Text>
                    {matchedSegment && (
                      <Text style={[styles.matchLabel, { color: colors.textSecondary }]}>
                        {matchedSegment}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={[styles.itemDesc, { color: colors.textSecondary }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {fundamental.description}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={colors.textTertiary}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {totalExact === 0 && results.similar.length > 0 && (
        <View style={styles.searchSection}>
          <View style={styles.searchSectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>
              {isChoseong ? '초성 · 비슷한 기술' : '비슷한 기술'}
            </Text>
            <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
              {results.similar.length}
            </Text>
          </View>
          <View>
            {results.similar.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                showDivider={false}
              />
            ))}
          </View>
        </View>
      )}

      {totalExact === 0 && results.similar.length === 0 && (
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            「{query}」 검색 결과가 없어요
          </Text>
          <Text
            style={[styles.emptySub, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            기술명, 도장 별칭, 일본어, 용어, 초성으로 찾아보세요.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

/** 검색어가 없을 때: 최근 본 기술 몇 개 + 추천 검색어 */
function SearchIdle({
  bottomPadding,
  onPickQuery,
}: {
  bottomPadding: number;
  onPickQuery: (q: string) => void;
}) {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { recentIds } = usePreferences();
  const recent = useMemo(
    () =>
      recentIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined)
        .slice(0, 4),
    [recentIds],
  );
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollToTop = useScrollToTopOnReselect('search', scrollRef);

  return (
    <ScrollView
      ref={scrollRef}
      {...scrollToTop}
      style={{ flex: 1, backgroundColor: canvas }}
      contentContainerStyle={[styles.searchScroll, { paddingBottom: bottomPadding }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {recent.length > 0 && (
        <View style={styles.searchSection}>
          <View style={styles.searchSectionHeader}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>최근 본</Text>
          </View>
          <View>
            {recent.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                compact
                hideSummary
                showDivider={false}
              />
            ))}
          </View>
        </View>
      )}

      <View style={styles.searchSection}>
        <View style={styles.searchSectionHeader}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>이렇게 찾아보세요</Text>
        </View>
        <View style={styles.chipRow}>
          {SUGGESTED_QUERIES.map((word) => (
            <ScalePressable
              key={word}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel={`${word} 검색`}
              hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
              onPress={() => onPickQuery(word)}
              contentStyle={[styles.chip, { backgroundColor: colors.surfaceSecondary }]}
            >
              <Text
                style={[styles.chipText, { color: colors.text }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {word}
              </Text>
            </ScalePressable>
          ))}
        </View>
        <Text
          style={[styles.hint, { color: colors.textTertiary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          기술명, 도장 별칭, 일본어, 용어, 초성으로 찾을 수 있어요.
        </Text>
      </View>
    </ScrollView>
  );
}

export default function SearchScreen() {
  const { q, qt } = useLocalSearchParams<{ q?: string; qt?: string }>();
  const colors = useThemeColors();
  // 하단 탭 막대(와 미니 플레이어) 위로 마지막 항목이 올라오도록
  const bottomPadding = useTabContentBottomPadding();
  const searchBarRef = useRef<SearchBarCommands | null>(null);
  const [query, setQuery] = useState(typeof q === 'string' ? q : '');

  // 용어 시트의 「검색」이 `?q=...`로 넘어오면 검색창에 그대로 채운다.
  useEffect(() => {
    if (typeof q === 'string' && q.length > 0) {
      setQuery(q);
      searchBarRef.current?.setText(q);
    }
  }, [q, qt]);

  const pickQuery = (word: string) => {
    void Haptics.selectionAsync();
    setQuery(word);
    searchBarRef.current?.setText(word);
  };

  const trimmed = query.trim();

  return (
    <>
      <Stack.Screen
        options={{
          title: '검색',
          headerLargeTitle: true,
          headerSearchBarOptions: {
            ref: searchBarRef,
            placeholder: '기술, 용어, 기초, 초성(ㅇㄷㄹ)',
            cancelButtonText: '취소',
            autoCapitalize: 'none',
            hideWhenScrolling: false,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
          headerLargeTitleStyle: { color: colors.text, fontWeight: '800' },
        }}
      />
      {trimmed.length > 0 ? (
        <SearchResults query={trimmed} bottomPadding={bottomPadding} />
      ) : (
        <SearchIdle bottomPadding={bottomPadding} onPickQuery={pickQuery} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  searchScroll: {
    paddingTop: SPACE.md,
    gap: SPACE.xxl,
  },
  searchSection: {
    gap: SPACE.sm,
  },
  searchSectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  sectionMeta: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
  },
  itemBody: {
    flex: 1,
    gap: 3,
  },
  itemTitleLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  itemSubInline: {
    fontSize: 13,
  },
  matchLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  itemDesc: {
    fontSize: 15,
    lineHeight: 21,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 40,
    gap: SPACE.sm,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    paddingHorizontal: SPACE.lg,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 15,
    textAlign: 'center',
    paddingHorizontal: SPACE.xl,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: SPACE.lg,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: SPACE.lg,
  },
});
