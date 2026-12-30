import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DynamicColorIOS, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { SearchBarCommands } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import { byId } from '@/data/techniques';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { searchAll } from '@/lib/unified-search';
import { usePreferences } from '@/context/PreferencesContext';
import { useScrollToTopOnReselect, useTabContentBottomPadding } from '@/lib/tab-bar';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { HighlightText } from '@/components/HighlightText';
import { TechniqueRow } from '@/components/TechniqueRow';
import { DARK_COLORS, LIGHT_COLORS, PAGE_MARGIN, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/** 검색 칸 글자·커서 색: iOS는 검색 칸의 밝기를 따라 스스로 바뀌는 동적 색, 그 밖에는 테마 색으로 대신한다 */
const SEARCH_TEXT_COLOR: ColorValue | undefined =
  Platform.OS === 'ios' ? DynamicColorIOS({ light: LIGHT_COLORS.ink, dark: DARK_COLORS.ink }) : undefined;
const SEARCH_HINT_COLOR: ColorValue | undefined =
  Platform.OS === 'ios' ? DynamicColorIOS({ light: LIGHT_COLORS.t2, dark: DARK_COLORS.t2 }) : undefined;

const SUGGESTED_QUERIES = ['ㅇㄷㄹ', '업어치기', '구즈시', '낙법', '안뒤축'] as const;

/** 섹션 이름 (small · t2)과 오른쪽 개수 */
function SectionHeader({ label, count }: { label: string; count?: number }) {
  const colors = useThemeColors();
  return (
    <View style={styles.sectionHeader} accessibilityRole="header">
      <Text style={[styles.sectionLabel, { color: colors.t2 }]}>{label}</Text>
      {count !== undefined && (
        <Text style={[styles.sectionMeta, { color: colors.t2 }]}>{count}</Text>
      )}
    </View>
  );
}

/** 용어 · 기초 한 줄: 상자 없이 이름(검색어는 굵게)과 한두 줄 설명 */
function TextResultRow({
  title,
  query,
  inline,
  desc,
  accessibilityLabel,
  onPress,
}: {
  title: string;
  query: string;
  inline?: string;
  desc: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={onPress}
      style={({ pressed }) => [styles.itemRow, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.itemTitleLine}>
        <HighlightText style={[styles.itemTitle, { color: colors.ink }]} query={query}>
          {title}
        </HighlightText>
        {inline ? <Text style={[styles.itemInline, { color: colors.t2 }]}>{inline}</Text> : null}
      </View>
      <Text
        style={[styles.itemDesc, { color: colors.t2 }]}
        numberOfLines={2}
        lineBreakStrategyIOS="hangul-word"
      >
        {desc}
      </Text>
    </Pressable>
  );
}

/** 검색어가 있을 때의 통합 결과 (기술 · 용어 · 기초 · 비슷한 기술) */
function SearchResults({ query, bottomPadding }: { query: string; bottomPadding: number }) {
  const colors = useThemeColors();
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
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[styles.searchScroll, { paddingBottom: bottomPadding }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {results.techniques.length > 0 && (
        <View style={styles.searchSection}>
          <SectionHeader label="기술" count={results.techniques.length} />
          <View>
            {results.techniques.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                highlightQuery={query}
              />
            ))}
          </View>
        </View>
      )}

      {results.terms.length > 0 && (
        <View style={styles.searchSection}>
          <SectionHeader label="용어" count={results.terms.length} />
          <View style={styles.textRows}>
            {results.terms.map((term) => (
              <TextResultRow
                key={term.id}
                title={term.term}
                query={query}
                inline={term.japanese}
                desc={term.shortDefinition}
                accessibilityLabel={`${term.term}, ${TERM_CATEGORY_LABEL[term.category]}`}
                onPress={() => openTerm(term.id)}
              />
            ))}
          </View>
        </View>
      )}

      {results.fundamentals.length > 0 && (
        <View style={styles.searchSection}>
          <SectionHeader label="기초" count={results.fundamentals.length} />
          <View style={styles.textRows}>
            {results.fundamentals.map(({ fundamental, matchedSegment }) => (
              <TextResultRow
                key={fundamental.id}
                title={fundamental.koreanName}
                query={query}
                inline={matchedSegment}
                desc={fundamental.description}
                accessibilityLabel={`${fundamental.koreanName} 기초 영상 보기`}
                onPress={() => openFundamental(fundamental.id)}
              />
            ))}
          </View>
        </View>
      )}

      {totalExact === 0 && results.similar.length > 0 && (
        <View style={styles.searchSection}>
          <SectionHeader
            label={isChoseong ? '초성 · 비슷한 기술' : '비슷한 기술'}
            count={results.similar.length}
          />
          <View>
            {results.similar.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                highlightQuery={query}
              />
            ))}
          </View>
        </View>
      )}

      {totalExact === 0 && results.similar.length === 0 && (
        <View style={styles.emptyWrap}>
          <Text style={[styles.emptyTitle, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
            「{query}」 검색 결과가 없어요
          </Text>
          <Text style={[styles.emptySub, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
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
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[styles.searchScroll, { paddingBottom: bottomPadding }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      {recent.length > 0 && (
        <View style={styles.searchSection}>
          <SectionHeader label="최근 본" />
          <View>
            {recent.map((t) => (
              <TechniqueRow
                key={t.id}
                technique={t}
                href={`/technique/${t.id}`}
                onPress={() => Keyboard.dismiss()}
                hideSummary
              />
            ))}
          </View>
        </View>
      )}

      <View style={styles.searchSection}>
        <SectionHeader label="이렇게 찾아보세요" />
        <View style={styles.wordRow}>
          {SUGGESTED_QUERIES.map((word) => (
            <Pressable
              key={word}
              accessibilityRole="button"
              accessibilityLabel={`${word} 검색`}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => onPickQuery(word)}
              style={({ pressed }) => [styles.word, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.wordText, { color: colors.t2 }]} numberOfLines={1}>
                {word}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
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
            // 다크 모드로 앱을 처음 열면 네이티브 검색 칸이 정적 색을 늦게 받아 글자가 어두운 칸에 묻혔다.
            // iOS는 검색 칸 자신의 밝기(trait)를 따르는 동적 색을 줘서 처음부터 밝기에 맞는 먹색을 쓰게 한다.
            textColor: SEARCH_TEXT_COLOR ?? colors.ink,
            tintColor: SEARCH_TEXT_COLOR ?? colors.ink,
            hintTextColor: SEARCH_HINT_COLOR ?? colors.t2,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
          headerLargeTitleStyle: { color: colors.ink, fontWeight: '700' },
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
    gap: SPACE.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: PAGE_MARGIN,
    paddingBottom: SPACE.xs,
  },
  sectionLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  sectionMeta: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  textRows: {
    gap: SPACE.xs,
  },
  itemRow: {
    minHeight: TAP_MIN,
    paddingHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.sm,
    gap: 2,
  },
  itemTitleLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: 6,
    flexWrap: 'wrap',
  },
  itemTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  itemInline: {
    ...TYPE.small,
  },
  itemDesc: {
    ...TYPE.small,
  },
  emptyWrap: {
    paddingTop: SPACE.xxl,
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.sm,
  },
  emptyTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  emptySub: {
    ...TYPE.small,
  },
  wordRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACE.xl,
    paddingHorizontal: PAGE_MARGIN,
  },
  word: {
    minHeight: TAP_MIN,
    minWidth: TAP_MIN,
    justifyContent: 'center',
  },
  wordText: {
    ...TYPE.body,
  },
  hint: {
    ...TYPE.small,
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xs,
  },
});
