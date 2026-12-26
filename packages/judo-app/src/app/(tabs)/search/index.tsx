import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import type { SearchBarCommands } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import { CATEGORIES } from '@/data/categories';
import { CONFUSABLES } from '@/data/confusables';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { searchAll } from '@/lib/unified-search';
import { hideHanjaInParens } from '@/lib/glance';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, categoryTint, useThemeColors } from '@/theme/colors';

const SUGGESTED_KEYWORDS = [
  'ㅇㄷㄹ',
  '허벅다리후리기',
  '안뒤축',
  '구즈시',
  '후방낙법',
  '업어치기',
  '누르기',
];

export default function UnifiedSearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const colors = useThemeColors();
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
        .slice(0, 6),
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
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {trimmed.length === 0 ? (
          <>
            {/* 추천 검색어 + 검색 팁 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, styles.px, { color: colors.text }]}>
                추천 검색어
              </Text>
              <View style={[styles.chipWrap, styles.px]}>
                {SUGGESTED_KEYWORDS.map((word) => (
                  <Pressable
                    key={word}
                    onPress={() => applyKeyword(word)}
                    style={({ pressed }) => [
                      styles.keywordChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.72 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="search-outline" size={13} color={colors.textTertiary} />
                    <Text style={[styles.keywordText, { color: colors.text }]}>{word}</Text>
                  </Pressable>
                ))}
              </View>
              <Text
                style={[styles.searchTip, styles.px, { color: colors.textSecondary }]}
                lineBreakStrategyIOS="hangul-word"
              >
                초성(ㅇㄷㄹ), 도장 별칭, 오타, 일본어 발음으로 바로 찾을 수 있어요.
              </Text>
            </View>

            {/* 최근 본 기술 (컴팩트 칩 최대 6개) */}
            {recentTechniques.length > 0 && (
              <View style={styles.section}>
                <View style={[styles.sectionHeader, styles.px]}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>최근 본 기술</Text>
                  <Pressable onPress={clearRecent} hitSlop={8}>
                    <Text style={[styles.sectionAction, { color: colors.textSecondary }]}>
                      지우기
                    </Text>
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRail}
                >
                  {recentTechniques.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => {
                        Keyboard.dismiss();
                        void Haptics.selectionAsync();
                        router.push(`/technique/${t.id}`);
                      }}
                      style={({ pressed }) => [
                        styles.recentChip,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="time-outline" size={13} color={colors.textTertiary} />
                      <Text style={[styles.recentChipText, { color: colors.text }]}>{t.ko}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* 빠른 분류 이동 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, styles.px, { color: colors.text }]}>
                빠른 분류 이동
              </Text>
              <View style={[styles.chipWrap, styles.px]}>
                {CATEGORIES.map((cat) => {
                  const tint = categoryTint(colors, cat.slug);
                  return (
                    <Pressable
                      key={cat.slug}
                      onPress={() => {
                        Keyboard.dismiss();
                        void Haptics.selectionAsync();
                        router.push(`/category/${cat.slug}`);
                      }}
                      style={({ pressed }) => [
                        styles.catChip,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <View style={[styles.catDot, { backgroundColor: tint.fg }]} />
                      <Text style={[styles.catChipLabel, { color: colors.text }]}>{cat.label}</Text>
                      <Text style={[styles.catChipCount, { color: colors.textTertiary }]}>
                        {cat.count}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 자주 헷갈리는 기술 */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, styles.px, { color: colors.text }]}>
                자주 헷갈리는 기술
              </Text>
              <View style={styles.px}>
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {CONFUSABLES.map((group, idx) => {
                    const names = group.ids.map((id) => byId(id)?.ko ?? id).join(' · ');
                    const preview = group.differences[0]?.text
                      ? hideHanjaInParens(group.differences[0].text)
                      : '';
                    return (
                      <Pressable
                        key={group.ids.join('-')}
                        onPress={() => {
                          Keyboard.dismiss();
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          router.push({ pathname: '/compare', params: { ids: group.ids.join(',') } });
                        }}
                        style={({ pressed }) => [
                          styles.confuseRow,
                          {
                            backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                            borderBottomColor: colors.border,
                            borderBottomWidth:
                              idx < CONFUSABLES.length - 1 ? StyleSheet.hairlineWidth : 0,
                          },
                        ]}
                      >
                        <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
                          <Ionicons name="git-compare-outline" size={16} color={colors.accent} />
                        </View>
                        <View style={styles.itemBody}>
                          <Text style={[styles.confuseTitle, { color: colors.text }]} numberOfLines={1}>
                            {names}
                          </Text>
                          {preview.length > 0 && (
                            <Text
                              style={[styles.itemDesc, { color: colors.textSecondary }]}
                              numberOfLines={1}
                            >
                              {preview}
                            </Text>
                          )}
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </>
        ) : (
          <View style={styles.resultsWrap}>
            {/* 기술 결과 */}
            {results.techniques.length > 0 && (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>기술</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.techniques.length}
                  </Text>
                </View>
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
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

            {/* 용어 결과 */}
            {results.terms.length > 0 && (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>용어</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.terms.length}
                  </Text>
                </View>
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {results.terms.map((term, idx) => (
                    <Pressable
                      key={term.id}
                      onPress={() => openTerm(term.id)}
                      style={({ pressed }) => [
                        styles.itemRow,
                        {
                          backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                          borderBottomColor: colors.border,
                          borderBottomWidth:
                            idx < results.terms.length - 1 ? StyleSheet.hairlineWidth : 0,
                        },
                      ]}
                    >
                      <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
                        <Ionicons name="book-outline" size={16} color={colors.accent} />
                      </View>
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
                        >
                          {term.shortDefinition}
                        </Text>
                        <Text style={[styles.itemTag, { color: colors.textTertiary }]}>
                          {TERM_CATEGORY_LABEL[term.category]}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* 기본기 결과 */}
            {results.fundamentals.length > 0 && (
              <View style={styles.resultSection}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>기본기</Text>
                  <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                    {results.fundamentals.length}
                  </Text>
                </View>
                <View
                  style={[
                    styles.listCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {results.fundamentals.map(({ fundamental, matchedSegment }, idx) => (
                    <Pressable
                      key={fundamental.id}
                      onPress={() => openFundamental(fundamental.id)}
                      style={({ pressed }) => [
                        styles.itemRow,
                        {
                          backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                          borderBottomColor: colors.border,
                          borderBottomWidth:
                            idx < results.fundamentals.length - 1 ? StyleSheet.hairlineWidth : 0,
                        },
                      ]}
                    >
                      <View style={[styles.iconBox, { backgroundColor: colors.amberSoft }]}>
                        <Ionicons name="body-outline" size={16} color={colors.amber} />
                      </View>
                      <View style={styles.itemBody}>
                        <View style={styles.itemTitleLine}>
                          <Text style={[styles.itemTitle, { color: colors.text }]}>
                            {fundamental.koreanName}
                          </Text>
                          {matchedSegment && (
                            <View style={[styles.matchPill, { backgroundColor: colors.amberSoft }]}>
                              <Text style={[styles.matchPillText, { color: colors.amber }]}>
                                {matchedSegment}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text
                          style={[styles.itemDesc, { color: colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {fundamental.description}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* 완전 일치 결과가 없을 때 유사어 제안 / 빈 상태 */}
            {!hasAnyExact && (
              <View style={styles.emptyWrap}>
                <Ionicons name="search-outline" size={32} color={colors.textTertiary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  「{trimmed}」 검색 결과가 없어요
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  기술명, 도장 별칭, 일본어, 용어, 기본기, 초성으로 찾아보세요.
                </Text>

                {results.similar.length > 0 && (
                  <View style={styles.similarBlock}>
                    <Text style={[styles.similarLabel, { color: colors.textSecondary }]}>
                      혹시 이 기술인가요?
                    </Text>
                    <View
                      style={[
                        styles.listCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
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
    gap: SPACE.xl,
  },
  px: {
    paddingHorizontal: SPACE.lg,
  },
  section: {
    gap: SPACE.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  keywordChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  keywordText: {
    fontSize: 14,
    fontWeight: '600',
  },
  searchTip: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  chipRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  recentChipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  catChipLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  catChipCount: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  confuseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  confuseTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  resultsWrap: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.xl,
  },
  resultSection: {
    gap: SPACE.sm,
  },
  listCard: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  itemSubInline: {
    fontSize: 12,
  },
  itemDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  itemTag: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  matchPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  matchPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 32,
    gap: SPACE.sm,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
  },
  similarBlock: {
    alignSelf: 'stretch',
    marginTop: SPACE.lg,
    gap: SPACE.sm,
  },
  similarLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
});
