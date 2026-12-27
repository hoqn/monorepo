import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { CATEGORY_LABEL } from '@/data/techniques';
import { relatedTechniquesForTerm } from '@/lib/unified-search';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function TermSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const term = TERMS.find((t) => t.id === id);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissingRef = useRef(false);

  useEffect(() => {
    return () => {
      // 시트 자체가 dismissAndNavigate로 닫힐 때(특히 Reduce Motion 즉시 언마운트)는
      // 예약된 router.push를 취소하지 않고, 비정상 언마운트 시에만 타이머를 정리한다.
      if (!dismissingRef.current && navTimerRef.current) {
        clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }
    };
  }, []);

  const relatedTechs = useMemo(
    () => (term ? relatedTechniquesForTerm(term, 3) : []),
    [term],
  );

  const dismissAndNavigate = (go: () => void) => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;
    void Haptics.selectionAsync();
    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (router.canDismiss()) {
      router.dismiss();
    } else {
      router.back();
    }
    navTimerRef.current = setTimeout(() => {
      navTimerRef.current = null;
      go();
    }, 150);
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
        <Text
          style={[styles.catKicker, { color: colors.textSecondary }]}
          maxFontSizeMultiplier={1.15}
        >
          {TERM_CATEGORY_LABEL[term.category]}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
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

      <View style={[styles.shortRule, { borderLeftColor: colors.accent }]}>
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
          <View style={styles.relatedList}>
            {relatedTechs.map((tech, idx) => (
              <Pressable
                key={tech.id}
                accessibilityRole="button"
                accessibilityLabel={`${tech.ko}, ${CATEGORY_LABEL[tech.category]} 상세 보기`}
                hitSlop={4}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => dismissAndNavigate(() => router.push(`/technique/${tech.id}`))}
                style={({ pressed }) => [
                  styles.relatedRow,
                  idx < relatedTechs.length - 1 && {
                    borderBottomColor: colors.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[styles.relatedTitle, { color: colors.text }]}>{tech.ko}</Text>
                <Text style={[styles.relatedMeta, { color: colors.textTertiary }]}>
                  {CATEGORY_LABEL[tech.category]}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`통합검색에서 ${term.term} 찾기`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() =>
          dismissAndNavigate(() =>
            router.push({ pathname: '/(tabs)/search', params: { q: term.term } }),
          )
        }
        style={({ pressed }) => [
          styles.searchBtn,
          {
            backgroundColor: colors.surfaceSecondary,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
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
  catKicker: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  sub: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: -6,
  },
  shortRule: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md,
    paddingVertical: 2,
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
    marginTop: 2,
  },
  relatedSection: {
    marginTop: SPACE.sm,
    paddingTop: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: SPACE.xs,
  },
  relatedLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  relatedList: {
    gap: 0,
  },
  relatedRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingVertical: SPACE.sm,
  },
  relatedTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  relatedMeta: {
    flex: 1,
    fontSize: 12.5,
  },
  searchBtn: {
    marginTop: SPACE.xs,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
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
