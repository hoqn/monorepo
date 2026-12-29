import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL, type Term, type TermCategory } from '@/data/glossary-types';
import { searchTerms } from '@/lib/unified-search';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import { usePreferences } from '@/context/PreferencesContext';

const TERM_CAT_FILTER: Array<{ value: 'all' | TermCategory; label: string }> = [
  { value: 'all', label: '전체' },
  { value: 'basic', label: '기본' },
  { value: 'etiquette', label: '예절' },
  { value: 'stance-grip', label: '자세·잡기' },
  { value: 'ukemi', label: '낙법' },
  { value: 'technique-family', label: '기술 분류' },
  { value: 'scoring', label: '점수' },
  { value: 'referee-call', label: '심판' },
  { value: 'rank', label: '급·단' },
];

export default function GlossaryScreen() {
  const colors = useThemeColors();
  const { hasNowPlaying } = usePreferences();
  const [termQuery, setTermQuery] = useState('');
  const [termCat, setTermCat] = useState<'all' | TermCategory>('all');

  const filteredTerms = useMemo(() => {
    const categoryTerms = termCat === 'all' ? TERMS : TERMS.filter((t) => t.category === termCat);
    const q = termQuery.trim();
    return q ? searchTerms(q, categoryTerms) : categoryTerms;
  }, [termQuery, termCat]);

  const keyExtractor = useCallback((item: Term) => item.id, []);

  const renderTerm = useCallback(
    ({ item: term }: ListRenderItemInfo<Term>) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${term.term}, ${TERM_CATEGORY_LABEL[term.category]}`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() => {
          Keyboard.dismiss();
          router.push(`/term/${term.id}`);
        }}
        style={({ pressed }) => [styles.termRow, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={styles.termTop} lineBreakStrategyIOS="hangul-word">
          <Text style={[styles.termName, { color: colors.ink }]}>{term.term}</Text>
          {term.japanese || term.romaji ? (
            <Text style={[styles.termMeta, { color: colors.t2 }]}>
              {`  ${[term.japanese, term.romaji].filter(Boolean).join(' · ')}`}
            </Text>
          ) : null}
        </Text>
        <Text
          style={[styles.termDef, { color: colors.t2 }]}
          numberOfLines={2}
          lineBreakStrategyIOS="hangul-word"
        >
          {term.shortDefinition}
        </Text>
      </Pressable>
    ),
    [colors],
  );

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyBox}>
        <Text style={[styles.emptyText, { color: colors.t2 }]}>조건에 맞는 용어가 없어요</Text>
      </View>
    ),
    [colors.t2],
  );

  return (
    <View style={[styles.safe, { backgroundColor: colors.bg }]}>
      <View style={styles.controls}>
        {/* 분류는 글자 탭: 켜진 것은 먹색 700, 나머지는 t2 500 (상자 없음) */}
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.wordTabs}
          accessibilityRole="tablist"
        >
          {TERM_CAT_FILTER.map((item) => {
            const active = item.value === termCat;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  if (active) return;
                  void Haptics.selectionAsync();
                  setTermCat(item.value);
                }}
                style={({ pressed }) => [styles.wordTab, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text
                  style={[
                    styles.wordTabText,
                    active
                      ? { color: colors.ink, fontWeight: '700' }
                      : { color: colors.t2, fontWeight: '500' },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.searchBox, { backgroundColor: colors.fill }]}>
          <Ionicons
            name="search"
            size={18}
            color={colors.t2}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
          <TextInput
            value={termQuery}
            onChangeText={setTermQuery}
            placeholder={`${TERMS.length}개 용어 검색`}
            placeholderTextColor={colors.t2}
            style={[styles.searchInput, { color: colors.ink }]}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel="용어 검색"
          />
          {termQuery.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              onPress={() => setTermQuery('')}
              style={styles.clearBtn}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.t2}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={filteredTerms}
        keyExtractor={keyExtractor}
        renderItem={renderTerm}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={[styles.scroll, { paddingBottom: hasNowPlaying ? 104 : 40 }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={12}
        windowSize={5}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  controls: {
    gap: SPACE.sm,
    paddingBottom: SPACE.md,
  },
  wordTabs: {
    paddingHorizontal: PAGE_MARGIN - SPACE.sm,
  },
  wordTab: {
    minHeight: TAP_MIN,
    minWidth: TAP_MIN,
    paddingHorizontal: SPACE.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordTabText: {
    ...TYPE.body,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: PAGE_MARGIN,
    minHeight: TAP_MIN,
    borderRadius: RADIUS.pill,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xs,
    gap: SPACE.sm,
  },
  searchInput: {
    ...TYPE.body,
    flex: 1,
    paddingVertical: SPACE.sm,
  },
  clearBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingTop: SPACE.xs,
  },
  termRow: {
    paddingHorizontal: PAGE_MARGIN,
    paddingVertical: SPACE.md,
    gap: 2,
  },
  termTop: {
    flexShrink: 1,
  },
  termName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  termMeta: {
    ...TYPE.small,
  },
  termDef: {
    ...TYPE.small,
  },
  emptyBox: {
    padding: SPACE.xxl,
    alignItems: 'center',
  },
  emptyText: {
    ...TYPE.small,
  },
});
