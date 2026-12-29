import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TERMS } from '@/data/terms';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';
import { CATEGORY_LABEL } from '@/data/techniques';
import { relatedTechniquesForTerm } from '@/lib/unified-search';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { ScalePressable } from '@/components/ScalePressable';
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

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
      <View style={[styles.container, { flex: 1, backgroundColor: colors.bg }]}>
        <Text style={[styles.missing, { color: colors.t2 }]}>용어를 찾지 못했어요.</Text>
      </View>
    );
  }

  const subParts = [term.japanese, term.romaji].filter(Boolean).join(' · ');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.container}
    >
      <View style={styles.topRow}>
        <Text style={[styles.catKicker, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
          {TERM_CATEGORY_LABEL[term.category]}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons
            name="close"
            size={24}
            color={colors.ink}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </Pressable>
      </View>

      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: colors.ink }]} accessibilityRole="header">
          {term.term}
        </Text>
        {subParts ? <Text style={[styles.sub, { color: colors.t2 }]}>{subParts}</Text> : null}
      </View>

      <Text style={[styles.shortText, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
        {term.shortDefinition}
      </Text>

      <Text style={[styles.longText, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
        {term.longDefinition}
      </Text>

      {term.aliases && term.aliases.length > 0 && (
        <Text style={[styles.aliasText, { color: colors.t2 }]}>다른 말: {term.aliases.join(', ')}</Text>
      )}

      {relatedTechs.length > 0 && (
        <View style={styles.relatedSection}>
          <Text style={[styles.relatedLabel, { color: colors.t2 }]} accessibilityRole="header">
            이 용어가 쓰인 기술
          </Text>
          <View>
            {relatedTechs.map((tech) => (
              <Pressable
                key={tech.id}
                accessibilityRole="button"
                accessibilityLabel={`${tech.ko}, ${CATEGORY_LABEL[tech.category]} 상세 보기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => dismissAndNavigate(() => router.push(`/technique/${tech.id}`))}
                style={({ pressed }) => [styles.relatedRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.relatedTitle, { color: colors.ink }]}>{tech.ko}</Text>
                <Text style={[styles.relatedMeta, { color: colors.t2 }]}>
                  {CATEGORY_LABEL[tech.category]}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.t2}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`통합검색에서 ${term.term} 찾기`}
        onPress={() =>
          dismissAndNavigate(() =>
            router.dismissTo({ pathname: '/(tabs)/search', params: { q: term.term, qt: String(Date.now()) } }),
          )
        }
        style={styles.searchBtnWrap}
        contentStyle={[styles.searchBtn, { backgroundColor: colors.fill }]}
      >
        <Ionicons
          name="search"
          size={18}
          color={colors.ink}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <Text style={[styles.searchBtnText, { color: colors.ink }]} numberOfLines={2}>
          통합검색에서 「{term.term}」 찾기
        </Text>
      </ScalePressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xxl + SPACE.sm,
    gap: SPACE.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginRight: -SPACE.md,
  },
  catKicker: {
    ...TYPE.small,
    fontWeight: '600',
  },
  closeBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: SPACE.xs,
  },
  title: {
    ...TYPE.title,
  },
  sub: {
    ...TYPE.small,
  },
  shortText: {
    ...TYPE.body,
    fontWeight: '600',
    marginTop: SPACE.xs,
  },
  longText: {
    ...TYPE.body,
  },
  aliasText: {
    ...TYPE.small,
  },
  relatedSection: {
    marginTop: SPACE.md,
    gap: SPACE.xs,
  },
  relatedLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  relatedRow: {
    minHeight: TAP_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingVertical: SPACE.xs,
  },
  relatedTitle: {
    ...TYPE.body,
    fontWeight: '600',
    flexShrink: 1,
  },
  relatedMeta: {
    ...TYPE.small,
    flex: 1,
  },
  searchBtnWrap: {
    marginTop: SPACE.md,
  },
  searchBtn: {
    minHeight: TAP_MIN + 4,
    paddingVertical: SPACE.sm,
    paddingHorizontal: SPACE.xl,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  searchBtnText: {
    ...TYPE.body,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'center',
  },
  missing: {
    ...TYPE.body,
    textAlign: 'center',
    marginTop: 40,
  },
});
