import React, { useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import {
  collectSources,
  guideFor,
  guideSourceIds,
  sourceShortName,
} from '@/data/technique-guides';
import { defenseFor, defenseSources } from '@/data/defense-guides';
import type { PublicSource } from '@/data/guide-types';
import { GlossedText } from '@/components/GlossedText';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { SPACE, useThemeColors } from '@/theme/colors';

/** 기술 상세의 「안전 · 참고 출처」 한 줄에서 여는 모달. 본문을 가볍게 두려고 여기로 모았다. */
export default function TechniqueInfoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const defense = id ? defenseFor(id) : undefined;

  const sources = useMemo<PublicSource[]>(() => {
    const fromGuide = guide ? collectSources(guideSourceIds(guide)) : [];
    const fromDefense = defense
      ? defenseSources([
          ...defense.signals.flatMap((x) => x.sourceIds),
          ...defense.defenses.flatMap((x) => x.sourceIds),
          ...(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
        ])
      : [];
    const seen = new Set<string>();
    const out: PublicSource[] = [];
    for (const s of [...fromGuide, ...fromDefense]) {
      if (s.kind === 'instructor' || seen.has(s.id)) continue;
      seen.add(s.id);
      out.push(s);
    }
    return out;
  }, [guide, defense]);

  if (!technique) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        <Text style={[styles.body, { color: colors.textSecondary }]}>기술을 찾을 수 없어요.</Text>
      </View>
    );
  }

  const forUke = guide?.safety.forUke ?? [];
  const forTori = guide?.safety.forTori ?? [];
  const keyPoints = guide?.entry.keyPoints ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: canvas }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.techName, { color: colors.text }]}>{technique.ko}</Text>

      {forUke.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>받는 쪽 안전</Text>
          {forUke.map((line, i) => (
            <GlossedText key={`u-${i}`} text={`• ${line}`} style={[styles.body, { color: colors.text }]} />
          ))}
        </View>
      )}

      {forTori.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>거는 쪽 안전</Text>
          {forTori.map((line, i) => (
            <GlossedText key={`t-${i}`} text={`• ${line}`} style={[styles.body, { color: colors.text }]} />
          ))}
        </View>
      )}

      {keyPoints.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>핵심 포인트</Text>
          {keyPoints.map((kp, i) => (
            <GlossedText key={`k-${i}`} text={`• ${kp}`} style={[styles.body, { color: colors.text }]} />
          ))}
        </View>
      )}

      {sources.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>참고 자료</Text>
          <View>
            {sources.map((s, idx) => (
              <Pressable
                key={s.id}
                accessibilityRole="link"
                accessibilityLabel={`${sourceShortName(s)}, ${s.title} 열기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => void Linking.openURL(s.url)}
                style={({ pressed }) => [
                  styles.sourceRow,
                  idx < sources.length - 1 && {
                    borderBottomColor: colors.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <View style={styles.sourceBody}>
                  <Text style={[styles.sourceTitle, { color: colors.accent }]} numberOfLines={1}>
                    {sourceShortName(s)}
                  </Text>
                  <Text
                    style={[styles.sourceSub, { color: colors.textSecondary }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {s.title}
                  </Text>
                </View>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Ionicons name="open-outline" size={16} color={colors.textTertiary} />
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {forUke.length === 0 && forTori.length === 0 && keyPoints.length === 0 && sources.length === 0 && (
        <Text style={[styles.body, { color: colors.textSecondary }]} lineBreakStrategyIOS="hangul-word">
          아직 정리된 안전 안내와 출처가 없어요. 도장에서 사범님께 확인해 보세요.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    paddingBottom: 40,
    gap: SPACE.xxl,
  },
  techName: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  section: {
    gap: SPACE.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  body: {
    fontSize: 15.5,
    lineHeight: 23,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 52,
    paddingVertical: SPACE.md,
  },
  sourceBody: {
    flex: 1,
    gap: 2,
  },
  sourceTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  sourceSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
