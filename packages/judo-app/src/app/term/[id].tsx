import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { CATEGORY_LABEL } from '@/data/techniques';
import { relatedTechniquesForTerm } from '@/lib/unified-search';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function TermSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const term = TERMS.find((t) => t.id === id);

  const relatedTechs = useMemo(
    () => (term ? relatedTechniquesForTerm(term, 3) : []),
    [term],
  );

  const dismissAndNavigate = (go: () => void) => {
    void Haptics.selectionAsync();
    if (router.canDismiss()) {
      router.dismiss();
    } else {
      router.back();
    }
    setTimeout(go, 150);
  };

  if (!term) {
    return (
      <View style={[styles.container, { backgroundColor: colors.surface }]}>
        <Text style={[styles.missing, { color: colors.textSecondary }]}>용어를 찾지 못했어요.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.surface }}
      contentContainerStyle={styles.container}
    >
      <View style={styles.topRow}>
        <View style={[styles.catBadge, { backgroundColor: colors.accentSoft }]}>
          <Text style={[styles.catText, { color: colors.accent }]}>
            {TERM_CATEGORY_LABEL[term.category]}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
        >
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      <Text style={[styles.title, { color: colors.text }]}>{term.term}</Text>
      {(term.japanese || term.romaji) && (
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          {[term.japanese, term.romaji].filter(Boolean).join(' · ')}
        </Text>
      )}

      <View style={[styles.shortBox, { backgroundColor: colors.bg }]}>
        <Text
          style={[styles.shortText, { color: colors.text }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {term.shortDefinition}
        </Text>
      </View>

      <Text
        style={[styles.longText, { color: colors.textSecondary }]}
        lineBreakStrategyIOS="hangul-word"
      >
        {term.longDefinition}
      </Text>

      {term.aliases && term.aliases.length > 0 && (
        <Text style={[styles.aliasText, { color: colors.textTertiary }]}>
          다른 말: {term.aliases.join(', ')}
        </Text>
      )}

      {relatedTechs.length > 0 && (
        <View style={[styles.relatedSection, { borderTopColor: colors.border }]}>
          <Text style={[styles.relatedLabel, { color: colors.textSecondary }]}>
            이 용어가 쓰인 기술
          </Text>
          <View style={styles.relatedChips}>
            {relatedTechs.map((tech) => (
              <Pressable
                key={tech.id}
                onPress={() => dismissAndNavigate(() => router.push(`/technique/${tech.id}`))}
                style={({ pressed }) => [
                  styles.relatedChip,
                  {
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Text style={[styles.relatedChipText, { color: colors.text }]}>{tech.ko}</Text>
                <Text style={[styles.relatedChipMeta, { color: colors.textTertiary }]}>
                  {CATEGORY_LABEL[tech.category]}
                </Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <Pressable
        onPress={() =>
          dismissAndNavigate(() =>
            router.push({ pathname: '/(tabs)/search', params: { q: term.term } }),
          )
        }
        style={({ pressed }) => [
          styles.searchBtn,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <Ionicons name="search-outline" size={16} color={colors.accent} />
        <Text style={[styles.searchBtnText, { color: colors.accent }]}>
          통합검색에서 「{term.term}」 찾기
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACE.xl,
    gap: SPACE.md,
    paddingBottom: 36,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: -6,
  },
  shortBox: {
    borderRadius: RADIUS.md,
    padding: SPACE.lg,
    marginTop: 4,
  },
  shortText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 23,
  },
  longText: {
    fontSize: 15,
    lineHeight: 23,
  },
  aliasText: {
    fontSize: 13,
    marginTop: 4,
  },
  relatedSection: {
    marginTop: SPACE.xs,
    paddingTop: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: SPACE.sm,
  },
  relatedLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  relatedChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  relatedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  relatedChipText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  relatedChipMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  searchBtn: {
    marginTop: 4,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  searchBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  missing: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 40,
  },
});
