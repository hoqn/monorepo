import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL, type TermCategory } from '@/data/glossary-types';
import { searchTerms } from '@/lib/unified-search';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GroupedCard, GroupedDivider } from '@/components/GroupedList';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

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
  const [termQuery, setTermQuery] = useState('');
  const [termCat, setTermCat] = useState<'all' | TermCategory>('all');

  const filteredTerms = useMemo(() => {
    const categoryTerms = termCat === 'all' ? TERMS : TERMS.filter((t) => t.category === termCat);
    const q = termQuery.trim();
    return q ? searchTerms(q, categoryTerms) : categoryTerms;
  }, [termQuery, termCat]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.largeTitle, { color: colors.text }]}>용어</Text>
        <Text style={[styles.countMeta, { color: colors.textSecondary }]}>
          {TERMS.length}개 용어
        </Text>
      </View>

      <View style={styles.controls}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={16} color={colors.textTertiary} />
          <TextInput
            value={termQuery}
            onChangeText={setTermQuery}
            placeholder="용어 검색 (예: 구즈시, 누르기, 한판)"
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.text }]}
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

        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {TERM_CAT_FILTER.map((item) => {
            const active = item.value === termCat;
            return (
              <Pressable
                key={item.value}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTermCat(item.value);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.onAccent : colors.textSecondary },
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <GroupedCard>
          {filteredTerms.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                조건에 맞는 용어가 없어요
              </Text>
            </View>
          ) : (
            filteredTerms.map((term, idx) => (
              <React.Fragment key={term.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${term.term}, ${TERM_CATEGORY_LABEL[term.category]}`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => {
                    Keyboard.dismiss();
                    void Haptics.selectionAsync();
                    router.push(`/term/${term.id}`);
                  }}
                  style={({ pressed }) => [
                    styles.termRow,
                    {
                      backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                    },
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
                  <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                </Pressable>
                {idx < filteredTerms.length - 1 && <GroupedDivider insetLeft={SPACE.lg} />}
              </React.Fragment>
            ))
          )}
        </GroupedCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.sm,
    gap: 2,
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  countMeta: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  controls: {
    gap: SPACE.sm,
    paddingBottom: SPACE.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    height: 40,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  chipRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  filterChip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scroll: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xs,
    paddingBottom: 110,
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.sm,
  },
  termMain: {
    flex: 1,
    gap: 2,
  },
  termTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  termName: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  termMeta: {
    fontSize: 12,
    flexShrink: 1,
  },
  termDef: {
    fontSize: 13,
    lineHeight: 18,
  },
  termCat: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  emptyBox: {
    padding: SPACE.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
