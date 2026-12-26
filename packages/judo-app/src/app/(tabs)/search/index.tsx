import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import type { SearchBarCommands } from 'react-native-screens';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CORE_TECHNIQUES, byId } from '@/data/techniques';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { searchAll } from '@/lib/unified-search';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { TechniqueThumbCard } from '@/components/TechniqueThumbCard';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const SUGGESTED_KEYWORDS = [
  '업어치기',
  '안뒤축',
  '구즈시',
  '쓰리테',
  '낙법',
  '후방낙법',
  '누르기',
];

export default function UnifiedSearchScreen() {
  const colors = useThemeColors();
  const { recentIds, clearRecent } = usePreferences();
  const searchBarRef = useRef<SearchBarCommands | null>(null);
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const results = useMemo(() => searchAll(trimmed), [trimmed]);
  const hasAnyExact =
    results.techniques.length > 0 ||
    results.terms.length > 0 ||
    results.fundamentals.length > 0;

  const recentTechniques = useMemo(
    () => recentIds.map(byId).filter((t): t is NonNullable<typeof t> => t !== undefined),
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
          headerLargeTitle: true,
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
            {/* 추천 검색어 */}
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
            </View>

            {/* 최근 본 기술 */}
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
                  contentContainerStyle={styles.hRail}
                >
                  {recentTechniques.map((t) => (
                    <TechniqueThumbCard key={t.id} technique={t} width={156} />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* 입문 핵심 기술 */}
            <View style={styles.section}>
              <View style={[styles.sectionHeader, styles.px]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>입문 핵심 기술</Text>
                <Text style={[styles.sectionMeta, { color: colors.textTertiary }]}>
                  {CORE_TECHNIQUES.length}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hRail}
              >
                {CORE_TECHNIQUES.map((t) => (
                  <TechniqueThumbCard key={t.id} technique={t} width={160} />
                ))}
              </ScrollView>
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
    gap: SPACE.md,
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
  hRail: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.md,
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
