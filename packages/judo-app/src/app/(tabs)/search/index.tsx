import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { SearchBarCommands } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { searchAll } from '@/lib/unified-search';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const SUGGESTED_KEYWORDS = [
  'ㅇㄷㄹ',
  '업어치기',
  '구즈시',
  '낙법',
  '안뒤축',
];

export default function UnifiedSearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { recentIds, clearRecent } = usePreferences();
  const searchBarRef = useRef<SearchBarCommands | null>(null);
  const [query, setQuery] = useState(typeof q === 'string' ? q : '');

  useEffect(() => {
    if (typeof q === 'string' && q.length > 0) {
      setQuery(q);
      searchBarRef.current?.setText(q);
    }
  }, [q]);

  const trimmed = query.trim();
  const results = useMemo(() => searchAll(trimmed), [trimmed]);
  const hasAnyExact =
    results.techniques.length > 0 ||
    results.terms.length > 0 ||
    results.fundamentals.length > 0;

  const recentTechniques = useMemo(
    () =>
      recentIds
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined)
        .slice(0, 5),
    [recentIds],
  );

  const applyKeyword = (word: string) => {
    void Haptics.selectionAsync();
    setQuery(word);
    searchBarRef.current?.setText(word);
  };

  const openTerm = (id: string) => {
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    router.push(`/term/${id}`);
  };

  const openFundamental = (id: string) => {
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    router.push({ pathname: '/(tabs)/basics', params: { fundamentalId: id } });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: '검색',
          headerLargeTitleEnabled: true,
          headerSearchBarOptions: {
            ref: searchBarRef,
            placeholder: '기술, 용어, 기본기, 초성(ㅇㄷㄹ)',
            autoCapitalize: 'none',
            hideWhenScrolling: false,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
        }}
      />

      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {trimmed.length === 0 ? (
          <View style={styles.idleWrap}>
            {/* 최근 본 기술 (최대 5개, canvas 위 헤어라인 리스트) */}
            {recentTechniques.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.overline, { color: colors.textSecondary }]}>
                    최근 본 기술
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="최근 본 기술 지우기"
                    onPress={() => {
                      void Haptics.selectionAsync();
                      clearRecent();
                    }}
                    hitSlop={8}
                  >
                    <Text style={[styles.sectionAction, { color: colors.textTertiary }]}>
                      지우기
                    </Text>
                  </Pressable>
                </View>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {recentTechniques.map((t, idx) => (
                    <TechniqueRow
                      key={t.id}
                      technique={t}
                      compact
                      href={`/technique/${t.id}`}
                      onPress={() => Keyboard.dismiss()}
                      showDivider={idx < recentTechniques.length - 1}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* 추천 검색어 5개 (아이콘·테두리 없는 미니멀 타이포그래피) */}
            <View style={styles.section}>
              <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
                추천 검색어
              </Text>
              <View style={styles.chipWrap}>
                {SUGGESTED_KEYWORDS.map((word) => (
                  <Pressable
                    key={word}
                    accessibilityRole="button"
                    accessibilityLabel={`${word} 검색`}
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => applyKeyword(word)}
                    style={({ pressed }) => [
                      styles.keywordChip,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.keywordText, { color: colors.text }]}
                      maxFontSizeMultiplier={1.25}
                    >
                      {word}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.resultsWrap}>
            {/* 기술 결과 */}
            {results.techniques.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.overline, { color: colors.textSecondary }]}>기술</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.techniques.length}
                  </Text>
                </View>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {results.techniques.map((t, idx) => (
                    <TechniqueRow
                      key={t.id}
                      technique={t}
                      href={`/technique/${t.id}`}
                      onPress={() => Keyboard.dismiss()}
                      showDivider={idx < results.techniques.length - 1}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* 용어 결과 (iconBox 없이 순수 타이포그래피) */}
            {results.terms.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.overline, { color: colors.textSecondary }]}>용어</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.terms.length}
                  </Text>
                </View>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {results.terms.map((term, idx) => (
                    <View key={term.id}>
                      <Pressable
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
                            <Text style={[styles.itemTitle, { color: colors.text }]}>
                              {term.term}
                            </Text>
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
                          <Text style={[styles.itemTag, { color: colors.textTertiary }]}>
                            {TERM_CATEGORY_LABEL[term.category]}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                      </Pressable>
                      {idx < results.terms.length - 1 && (
                        <View
                          style={[
                            styles.rule,
                            { backgroundColor: colors.border, marginLeft: SPACE.lg },
                          ]}
                        />
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 기본기 결과 (iconBox 없이 순수 타이포그래피) */}
            {results.fundamentals.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.overline, { color: colors.textSecondary }]}>기본기</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.fundamentals.length}
                  </Text>
                </View>
                <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                  {results.fundamentals.map(({ fundamental, matchedSegment }, idx) => (
                    <View key={fundamental.id}>
                      <Pressable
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
                              <Text style={[styles.matchLabel, { color: colors.amber }]}>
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
                        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
                      </Pressable>
                      {idx < results.fundamentals.length - 1 && (
                        <View
                          style={[
                            styles.rule,
                            { backgroundColor: colors.border, marginLeft: SPACE.lg },
                          ]}
                        />
                      )}
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 완전 일치 결과가 없을 때 유사어 제안 / 빈 상태 */}
            {!hasAnyExact && (
              <View style={styles.emptyWrap}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  「{trimmed}」 검색 결과가 없어요
                </Text>
                <Text
                  style={[styles.emptySub, { color: colors.textSecondary }]}
                  lineBreakStrategyIOS="hangul-word"
                >
                  기술명, 도장 별칭, 일본어, 용어, 초성으로 찾아보세요.
                </Text>

                {results.similar.length > 0 && (
                  <View style={styles.similarBlock}>
                    <Text style={[styles.overlinePx, { color: colors.textSecondary }]}>
                      혹시 이 기술인가요?
                    </Text>
                    <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
                      {results.similar.map((t, idx) => (
                        <TechniqueRow
                          key={t.id}
                          technique={t}
                          href={`/technique/${t.id}`}
                          onPress={() => Keyboard.dismiss()}
                          showDivider={idx < results.similar.length - 1}
                        />
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.md,
    paddingBottom: 110,
  },
  idleWrap: {
    gap: SPACE.xxl,
  },
  resultsWrap: {
    gap: SPACE.xxl,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionHeader: {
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
  overlinePx: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
  },
  sectionMeta: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  keywordChip: {
    minHeight: 34,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keywordText: {
    fontSize: 14,
    fontWeight: '600',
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
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  itemSubInline: {
    fontSize: 12.5,
  },
  matchLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  itemDesc: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  itemTag: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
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
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: SPACE.xl,
  },
  similarBlock: {
    alignSelf: 'stretch',
    marginTop: SPACE.xl,
    gap: SPACE.sm,
  },
});
