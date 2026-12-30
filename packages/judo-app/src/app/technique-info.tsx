import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { byId } from '@/data/techniques';
import { guideFor, guideSourceIds } from '@/data/technique-guides';
import { defenseFor } from '@/data/defense-guides';
import { GlossedText } from '@/components/GlossedText';
import { SourceLinkRow } from '@/components/SourceLinkRow';
import { resolveSources, sourceUsagesForTechnique, type ResolvedSource } from '@/lib/source-links';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { PAGE_MARGIN, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/**
 * 기술 상세의 「안전 · 참고 출처」 모달.
 * - 전체: 안전 안내 · 핵심 포인트 · 이 기술의 모든 참고 자료(어느 구역에서 쓰였는지와 확인한 PDF 쪽).
 * - 모아 보기: 항목 아래 출처 줄(출처 2개 이상)에서 열면 그 항목이 인용한 출처만 보인다.
 *   아래 조용한 줄로 전체로 넘어갈 수 있다.
 */
export default function TechniqueInfoScreen() {
  const { id, sourceIds, context, counter } = useLocalSearchParams<{
    id?: string;
    sourceIds?: string;
    context?: string;
    /** 되치기 줄에서 열었으면 그 되치기 이름(되치기를 따로 실은 쪽을 쓴다) */
    counter?: string;
  }>();
  const colors = useThemeColors();
  const [showAll, setShowAll] = useState(false);
  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const defense = id ? defenseFor(id) : undefined;

  const focused = useMemo<ResolvedSource[]>(() => {
    const ids = (sourceIds ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    return ids.length > 0 ? resolveSources(ids, { techniqueId: id, counterName: counter }) : [];
  }, [sourceIds, id, counter]);

  const sources = useMemo<ResolvedSource[]>(() => {
    const ids = [
      ...(guide ? guideSourceIds(guide) : []),
      ...(defense
        ? [
            ...defense.signals.flatMap((x) => x.sourceIds),
            ...defense.defenses.flatMap((x) => x.sourceIds),
            ...(defense.safety.ukemiWhen.length > 0 ? defense.safety.sourceIds : []),
          ]
        : []),
    ];
    return resolveSources(ids, { techniqueId: id });
  }, [guide, defense, id]);

  const usages = useMemo(() => sourceUsagesForTechnique(guide, defense), [guide, defense]);

  const isFocused = !showAll && focused.length > 0;

  if (!technique && !isFocused) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.body, { color: colors.t2 }]}>기술을 찾을 수 없어요.</Text>
      </View>
    );
  }

  if (isFocused) {
    return (
      <>
        <Stack.Screen options={{ title: '참고 출처' }} />
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.bg }}
          contentContainerStyle={styles.scroll}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <Text
            style={[styles.focusHead, { color: colors.ink }]}
            accessibilityRole="header"
            lineBreakStrategyIOS="hangul-word"
          >
            {context ?? (technique ? `${technique.ko} 참고 출처` : '참고 출처')}
          </Text>
          <View>
            {focused.map((s) => (
              <SourceRow key={s.id} source={s} />
            ))}
          </View>
          {technique && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="이 기술의 전체 안전·출처 보기"
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => setShowAll(true)}
              style={({ pressed }) => [styles.showAll, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.showAllText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                이 기술의 전체 안전·출처 보기
              </Text>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="chevron-forward" size={18} color={colors.t2} />
              </View>
            </Pressable>
          )}
        </ScrollView>
      </>
    );
  }

  if (!technique) return null;

  const forUke = guide?.safety.forUke ?? [];
  const forTori = guide?.safety.forTori ?? [];
  const keyPoints = guide?.entry.keyPoints ?? [];
  const hasSafety = forUke.length > 0 || forTori.length > 0;

  return (
    <>
      <Stack.Screen options={{ title: '안전 · 참고 출처' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.techName, { color: colors.ink }]} accessibilityRole="header">
          {technique.ko}
        </Text>

        {hasSafety && (
          <View style={styles.safetyBlock}>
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

            {guide && (
              <SourceLinkRow
                sourceIds={guide.safety.sourceIds}
                techniqueId={technique.id}
                contextLabel={`${technique.ko} · 안전 안내`}
              />
            )}
          </View>
        )}

        {keyPoints.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.t2 }]}>핵심 포인트</Text>
            {keyPoints.map((kp, i) => (
              <GlossedText key={`k-${i}`} text={`• ${kp}`} style={[styles.body, { color: colors.ink }]} />
            ))}
            {guide && (
              <SourceLinkRow
                sourceIds={guide.entry.sourceIds}
                techniqueId={technique.id}
                contextLabel={`${technique.ko} · 동작`}
              />
            )}
          </View>
        )}

        {sources.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.t2 }]}>참고 자료</Text>
            <View>
              {sources.map((s) => (
                <SourceRow key={s.id} source={s} usage={usages.get(s.id)} />
              ))}
            </View>
          </View>
        )}

        {!hasSafety && keyPoints.length === 0 && sources.length === 0 && (
          <Text style={[styles.body, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
            아직 정리된 안전 안내와 출처가 없어요. 도장에서 사범님께 확인해 보세요.
          </Text>
        )}
      </ScrollView>
    </>
  );
}

/** 출처 한 줄: 짧은 이름(+확인한 쪽), 쓰인 구역, 전체 제목. 눌러 원문을 연다. */
function SourceRow({ source, usage }: { source: ResolvedSource; usage?: readonly string[] }) {
  const colors = useThemeColors();
  const usageText = usage && usage.length > 0 ? usage.join(' · ') : null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${source.shortName}${source.pageLabel ? ` ${source.pageLabel}` : ''}, ${source.title} 원문 열기`}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => void Linking.openURL(source.url)}
      style={({ pressed }) => [styles.sourceRow, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.sourceBody}>
        <Text style={styles.sourceTitleLine} numberOfLines={1}>
          <Text style={[styles.sourceTitle, { color: colors.ink }]}>{source.shortName}</Text>
          {source.pageLabel ? (
            <Text style={[styles.sourcePage, { color: colors.t2 }]}>{` · ${source.pageLabel}`}</Text>
          ) : null}
        </Text>
        {usageText && (
          <Text style={[styles.sourceUsage, { color: colors.t2 }]} maxFontSizeMultiplier={1.35}>
            {usageText}
          </Text>
        )}
        <Text style={[styles.sourceSub, { color: colors.t2 }]} numberOfLines={2} lineBreakStrategyIOS="hangul-word">
          {source.title}
        </Text>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name="open-outline" size={18} color={colors.t2} />
      </View>
    </Pressable>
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
  focusHead: {
    ...TYPE.head,
  },
  safetyBlock: {
    gap: SPACE.xxl,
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
  sourceTitleLine: {
    ...TYPE.body,
  },
  sourceTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  sourcePage: {
    ...TYPE.small,
  },
  sourceUsage: {
    ...TYPE.cap,
  },
  sourceSub: {
    ...TYPE.small,
  },
  showAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    minHeight: TAP_MIN,
  },
  showAllText: {
    ...TYPE.body,
    fontWeight: '600',
    flexShrink: 1,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PAGE_MARGIN,
  },
});
