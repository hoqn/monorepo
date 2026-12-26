import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL, type TermCategory } from '@/data/glossary-types';
import { searchTerms } from '@/lib/unified-search';
import { GlossedText } from '@/components/GlossedText';
import { SegmentedControl } from '@/components/SegmentedControl';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

type TabMode = 'fundamentals' | 'glossary';

const TAB_OPTIONS = [
  { value: 'fundamentals' as const, label: '기본기' },
  { value: 'glossary' as const, label: '용어 사전' },
];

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

export default function BasicsScreen() {
  const { fundamentalId } = useLocalSearchParams<{ fundamentalId?: string }>();
  const colors = useThemeColors();
  const [mode, setMode] = useState<TabMode>('fundamentals');
  const [selectedFundamentalId, setSelectedFundamentalId] = useState(
    fundamentalId && FUNDAMENTALS.some((f) => f.id === fundamentalId)
      ? fundamentalId
      : FUNDAMENTALS[0].id,
  );
  const [termQuery, setTermQuery] = useState('');
  const [termCat, setTermCat] = useState<'all' | TermCategory>('all');

  useEffect(() => {
    if (fundamentalId && FUNDAMENTALS.some((f) => f.id === fundamentalId)) {
      setMode('fundamentals');
      setSelectedFundamentalId(fundamentalId);
    }
  }, [fundamentalId]);

  const selectedFundamental = useMemo(
    () => FUNDAMENTALS.find((f) => f.id === selectedFundamentalId) ?? FUNDAMENTALS[0],
    [selectedFundamentalId],
  );

  const filteredTerms = useMemo(() => {
    const categoryTerms = termCat === 'all' ? TERMS : TERMS.filter((t) => t.category === termCat);
    const q = termQuery.trim();
    return q ? searchTerms(q, categoryTerms) : categoryTerms;
  }, [termQuery, termCat]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.largeTitle, { color: colors.text }]}>기초·용어</Text>
        <SegmentedControl options={TAB_OPTIONS} value={mode} onChange={setMode} />
      </View>

      {mode === 'fundamentals' ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {FUNDAMENTALS.map((f) => {
              const active = f.id === selectedFundamental.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedFundamentalId(f.id);
                  }}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      { color: active ? colors.onAccent : colors.text },
                    ]}
                  >
                    {f.koreanName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: SPACE.lg }}>
            <YoutubeVideoPlayer
              videoId={selectedFundamental.videoId}
              horizontalInset={SPACE.lg}
              rounded
            />
          </View>

          <View style={styles.content}>
            <View style={styles.fTitleBlock}>
              <Text style={[styles.fTitle, { color: colors.text }]}>
                {selectedFundamental.koreanName}
              </Text>
              <Text style={[styles.fSub, { color: colors.textSecondary }]}>
                {[selectedFundamental.japaneseName, selectedFundamental.romaji]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <GlossedText
                text={selectedFundamental.description}
                style={[styles.fDesc, { color: colors.textSecondary }]}
              />
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {selectedFundamental.segments.map((seg, idx) => (
                <View
                  key={seg.koreanName}
                  style={[
                    styles.segRow,
                    {
                      borderBottomColor: colors.border,
                      borderBottomWidth:
                        idx < selectedFundamental.segments.length - 1
                          ? StyleSheet.hairlineWidth
                          : 0,
                    },
                  ]}
                >
                  <View style={[styles.segNum, { backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.segNumText, { color: colors.accent }]}>{idx + 1}</Text>
                  </View>
                  <View style={styles.segBody}>
                    <View style={styles.segHead}>
                      <Text style={[styles.segTitle, { color: colors.text }]}>{seg.koreanName}</Text>
                      <Text style={[styles.segRomaji, { color: colors.textTertiary }]}>
                        {seg.romaji}
                      </Text>
                    </View>
                    <GlossedText
                      text={seg.note}
                      style={[styles.segNote, { color: colors.textSecondary }]}
                    />
                  </View>
                </View>
              ))}
            </View>

            {selectedFundamental.tips && selectedFundamental.tips.length > 0 && (
              <View
                style={[
                  styles.tipsCard,
                  { backgroundColor: colors.amberSoft, borderColor: colors.border },
                ]}
              >
                <View style={styles.tipsHeader}>
                  <Ionicons name="bulb-outline" size={16} color={colors.amber} />
                  <Text style={[styles.tipsTitle, { color: colors.amber }]}>기억할 점</Text>
                </View>
                {selectedFundamental.tips.map((tip) => (
                  <Text
                    key={tip}
                    style={[styles.tipItem, { color: colors.text }]}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    • {tip}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.glossaryControls}>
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
                <Pressable onPress={() => setTermQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
                </Pressable>
              )}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {TERM_CAT_FILTER.map((item) => {
                const active = item.value === termCat;
                return (
                  <Pressable
                    key={item.value}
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
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView
            contentContainerStyle={styles.glossaryScroll}
            contentInsetAdjustmentBehavior="automatic"
            keyboardDismissMode="on-drag"
          >
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {filteredTerms.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    조건에 맞는 용어가 없어요
                  </Text>
                </View>
              ) : (
                filteredTerms.map((term, idx) => (
                  <Pressable
                    key={term.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      router.push(`/term/${term.id}`);
                    }}
                    style={({ pressed }) => [
                      styles.termRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
                        borderBottomColor: colors.border,
                        borderBottomWidth:
                          idx < filteredTerms.length - 1 ? StyleSheet.hairlineWidth : 0,
                      },
                    ]}
                  >
                    <View style={styles.termMain}>
                      <View style={styles.termTop}>
                        <Text style={[styles.termName, { color: colors.text }]}>{term.term}</Text>
                        {term.japanese && (
                          <Text style={[styles.termJp, { color: colors.textTertiary }]}>
                            {term.japanese}
                          </Text>
                        )}
                      </View>
                      <Text
                        style={[styles.termDef, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {term.shortDefinition}
                      </Text>
                      <Text style={[styles.termCat, { color: colors.textTertiary }]}>
                        {TERM_CATEGORY_LABEL[term.category]}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                  </Pressable>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      )}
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
    paddingBottom: SPACE.md,
    gap: SPACE.md,
  },
  largeTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  scroll: {
    paddingBottom: 110,
    gap: SPACE.lg,
  },
  chipRow: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.sm,
  },
  catChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.lg,
  },
  fTitleBlock: {
    gap: 4,
  },
  fTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  fSub: {
    fontSize: 13,
    fontWeight: '600',
  },
  fDesc: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 4,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  segRow: {
    flexDirection: 'row',
    padding: SPACE.lg,
    gap: SPACE.md,
    alignItems: 'flex-start',
  },
  segNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  segNumText: {
    fontSize: 12,
    fontWeight: '700',
  },
  segBody: {
    flex: 1,
    gap: 3,
  },
  segHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  segTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  segRomaji: {
    fontSize: 12,
  },
  segNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  tipsCard: {
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: SPACE.xs,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  tipItem: {
    fontSize: 14,
    lineHeight: 20,
  },
  glossaryControls: {
    gap: SPACE.sm,
    paddingBottom: SPACE.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    height: 40,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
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
  glossaryScroll: {
    paddingHorizontal: SPACE.lg,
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
    gap: 6,
  },
  termName: {
    fontSize: 16,
    fontWeight: '700',
  },
  termJp: {
    fontSize: 12,
  },
  termDef: {
    fontSize: 13,
    lineHeight: 18,
  },
  termCat: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyBox: {
    padding: SPACE.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
