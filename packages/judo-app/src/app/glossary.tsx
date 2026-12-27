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
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';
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
  const canvas = colors.isDark ? colors.bg : colors.surface;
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
        style={({ pressed }) => [
          styles.termRow,
          { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
        ]}
      >
        <View style={styles.termMain}>
          <View style={styles.termTop}>
            <Text
              style={[styles.termName, { color: colors.text }]}
              numberOfLines={2}
              lineBreakStrategyIOS="hangul-word"
            >
              {term.term}
            </Text>
            {(term.japanese || term.romaji) && (
              <Text
                style={[styles.termMeta, { color: colors.textTertiary }]}
                numberOfLines={1}
              >
                {[term.japanese, term.romaji].filter(Boolean).join(' · ')}
              </Text>
            )}
          </View>
          <Text
            style={[styles.termDef, { color: colors.textSecondary }]}
            numberOfLines={1}
            lineBreakStrategyIOS="hangul-word"
          >
            {term.shortDefinition}
          </Text>
          <Text style={[styles.termCat, { color: colors.textTertiary }]}>
            {TERM_CATEGORY_LABEL[term.category]}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
      </Pressable>
    ),
    [colors, canvas],
  );

  const renderSeparator = useCallback(
    () => (
      <View
        style={[
          styles.rule,
          { backgroundColor: colors.border, marginLeft: SPACE.lg },
        ]}
      />
    ),
    [colors.border],
  );

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyBox}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          조건에 맞는 용어가 없어요
        </Text>
      </View>
    ),
    [colors.textSecondary],
  );

  return (
    <View style={[styles.safe, { backgroundColor: canvas }]}>
      <View style={styles.controls}>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceSecondary }]}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Ionicons name="search" size={16} color={colors.textTertiary} />
          </View>
          <TextInput
            value={termQuery}
            onChangeText={setTermQuery}
            placeholder={`${TERMS.length}개 용어 검색`}
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {termQuery.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              onPress={() => {
                void Haptics.selectionAsync();
                setTermQuery('');
              }}
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        {/* 홈과 같은 플랫 채움 필 */}
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillRow}
        >
          {TERM_CAT_FILTER.map((item) => {
            const active = item.value === termCat;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  if (active) return;
                  void Haptics.selectionAsync();
                  setTermCat(item.value);
                }}
                style={({ pressed }) => [
                  styles.pill,
                  {
                    backgroundColor: active ? colors.accent : colors.surfaceSecondary,
                    opacity: pressed ? 0.76 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: active ? colors.onAccent : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredTerms}
        keyExtractor={keyExtractor}
        renderItem={renderTerm}
        ItemSeparatorComponent={renderSeparator}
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
    gap: SPACE.md,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    minHeight: 40,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 0,
  },
  pillRow: {
    paddingHorizontal: SPACE.lg,
    gap: 6,
  },
  pill: {
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scroll: {
    paddingBottom: 40,
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md + 2,
    gap: SPACE.sm,
  },
  termMain: {
    flex: 1,
    gap: 3,
  },
  termTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  termName: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  termMeta: {
    fontSize: 13.5,
    flexShrink: 1,
  },
  termDef: {
    fontSize: 15,
    lineHeight: 21,
  },
  termCat: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 1,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
  emptyBox: {
    padding: SPACE.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
