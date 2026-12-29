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
import { PAGE_MARGIN, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/** 기술 상세의 「안전 · 참고 출처」 한 줄에서 여는 모달. 본문을 가볍게 두려고 여기로 모았다. */
export default function TechniqueInfoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useThemeColors();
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
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.body, { color: colors.t2 }]}>기술을 찾을 수 없어요.</Text>
      </View>
    );
  }

  const forUke = guide?.safety.forUke ?? [];
  const forTori = guide?.safety.forTori ?? [];
  const keyPoints = guide?.entry.keyPoints ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.techName, { color: colors.ink }]} accessibilityRole="header">
        {technique.ko}
      </Text>

      {forUke.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.safetyHead, { color: colors.red }]} accessibilityRole="header">
            받는 쪽 안전
          </Text>
          {forUke.map((line, i) => (
            <GlossedText key={`u-${i}`} text={`• ${line}`} style={[styles.body, { color: colors.ink }]} />
          ))}
        </View>
      )}

      {forTori.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.safetyHead, { color: colors.red }]} accessibilityRole="header">
            거는 쪽 안전
          </Text>
          {forTori.map((line, i) => (
            <GlossedText key={`t-${i}`} text={`• ${line}`} style={[styles.body, { color: colors.ink }]} />
          ))}
        </View>
      )}

      {keyPoints.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.t2 }]}>핵심 포인트</Text>
          {keyPoints.map((kp, i) => (
            <GlossedText key={`k-${i}`} text={`• ${kp}`} style={[styles.body, { color: colors.ink }]} />
          ))}
        </View>
      )}

      {sources.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.t2 }]}>참고 자료</Text>
          <View>
            {sources.map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="link"
                accessibilityLabel={`${sourceShortName(s)}, ${s.title} 열기`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() => void Linking.openURL(s.url)}
                style={({ pressed }) => [styles.sourceRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={styles.sourceBody}>
                  <Text style={[styles.sourceTitle, { color: colors.ink }]} numberOfLines={1}>
                    {sourceShortName(s)}
                  </Text>
                  <Text
                    style={[styles.sourceSub, { color: colors.t2 }]}
                    numberOfLines={2}
                    lineBreakStrategyIOS="hangul-word"
                  >
                    {s.title}
                  </Text>
                </View>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Ionicons name="open-outline" size={18} color={colors.t2} />
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {forUke.length === 0 && forTori.length === 0 && keyPoints.length === 0 && sources.length === 0 && (
        <Text style={[styles.body, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
          아직 정리된 안전 안내와 출처가 없어요. 도장에서 사범님께 확인해 보세요.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.md,
    paddingBottom: 40,
    gap: SPACE.xxl,
  },
  techName: {
    ...TYPE.title,
  },
  section: {
    gap: SPACE.sm,
  },
  safetyHead: {
    ...TYPE.head,
  },
  label: {
    ...TYPE.small,
    fontWeight: '600',
  },
  body: {
    ...TYPE.body,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: TAP_MIN,
    paddingVertical: SPACE.sm,
  },
  sourceBody: {
    flex: 1,
    gap: 2,
  },
  sourceTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  sourceSub: {
    ...TYPE.small,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PAGE_MARGIN,
  },
});
