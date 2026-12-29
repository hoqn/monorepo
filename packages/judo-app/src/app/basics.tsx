import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { GlossedText } from '@/components/GlossedText';
import { SegmentedControl } from '@/components/SegmentedControl';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { PAGE_MARGIN, SPACE, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import { usePreferences } from '@/context/PreferencesContext';

const FUNDAMENTAL_OPTIONS = [
  { value: 'ukemi', label: '낙법' },
  { value: 'reiho', label: '예법' },
  { value: 'basic-movements', label: '움직임' },
] as const;

export default function BasicsScreen() {
  const { fundamentalId, from } = useLocalSearchParams<{ fundamentalId?: string; from?: string }>();
  const colors = useThemeColors();
  const { hasNowPlaying } = usePreferences();
  const [selectedId, setSelectedId] = useState(
    fundamentalId && FUNDAMENTALS.some((f) => f.id === fundamentalId)
      ? fundamentalId
      : FUNDAMENTALS[0].id,
  );

  useEffect(() => {
    if (fundamentalId && FUNDAMENTALS.some((f) => f.id === fundamentalId)) {
      setSelectedId(fundamentalId);
    }
  }, [fundamentalId]);

  const selectedFundamental = useMemo(
    () => FUNDAMENTALS.find((f) => f.id === selectedId) ?? FUNDAMENTALS[0],
    [selectedId],
  );

  return (
    <ScrollView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      contentContainerStyle={[styles.scroll, { paddingBottom: hasNowPlaying ? 104 : 40 }]}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ headerBackTitle: from === 'log' ? '기록' : '도감' }} />
      <View style={styles.header}>
        <SegmentedControl
          options={FUNDAMENTAL_OPTIONS}
          value={selectedFundamental.id as (typeof FUNDAMENTAL_OPTIONS)[number]['value']}
          onChange={(next) => setSelectedId(next)}
        />
      </View>

      {/* 기술 상세와 같은 풀블리드 플레이어 */}
      <YoutubeVideoPlayer videoId={selectedFundamental.videoId} />

      <View style={styles.content}>
        <View style={styles.fTitleBlock}>
          <Text style={[styles.fTitle, { color: colors.ink }]} accessibilityRole="header">
            {selectedFundamental.koreanName}
          </Text>
          <Text style={[styles.fSub, { color: colors.t2 }]}>
            {[selectedFundamental.japaneseName, selectedFundamental.romaji].filter(Boolean).join(' · ')}
          </Text>
          <GlossedText
            text={selectedFundamental.description}
            style={[styles.fDesc, { color: colors.ink }]}
          />
        </View>

        {/* 동작 단계: 상자 없이 번호(1, 2, 3)와 여백으로 나눈다 */}
        <View style={styles.segList}>
          {selectedFundamental.segments.map((seg, idx) => (
            <View key={seg.koreanName} style={styles.segRow}>
              <Text style={[styles.segNum, { color: colors.t2 }]}>{idx + 1}</Text>
              <View style={styles.segBody}>
                <Text style={styles.segHead}>
                  <Text style={[styles.segTitle, { color: colors.ink }]}>{seg.koreanName}</Text>
                  {seg.romaji ? (
                    <Text style={[styles.segRomaji, { color: colors.t2 }]}>{`  ${seg.romaji}`}</Text>
                  ) : null}
                </Text>
                <GlossedText text={seg.note} style={[styles.segNote, { color: colors.t2 }]} />
              </View>
            </View>
          ))}
        </View>

        {/* 기억할 점: 막대 없이 구역 제목과 글자만 */}
        {selectedFundamental.tips && selectedFundamental.tips.length > 0 && (
          <View style={styles.tipsBlock}>
            <Text style={[styles.tipsTitle, { color: colors.ink }]} accessibilityRole="header">
              기억할 점
            </Text>
            {selectedFundamental.tips.map((tip) => (
              <View key={tip} style={styles.tipRow}>
                <Text style={[styles.tipDot, { color: colors.t2 }]}>·</Text>
                <Text style={[styles.tipItem, { color: colors.ink }]} lineBreakStrategyIOS="hangul-word">
                  {tip}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.sm,
  },
  scroll: {
    gap: SPACE.lg,
  },
  content: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.xxl,
  },
  fTitleBlock: {
    gap: SPACE.xs,
  },
  fTitle: {
    ...TYPE.title,
  },
  fSub: {
    ...TYPE.small,
  },
  fDesc: {
    ...TYPE.body,
    marginTop: SPACE.sm,
  },
  segList: {
    gap: SPACE.xl,
  },
  segRow: {
    flexDirection: 'row',
    gap: SPACE.md,
    alignItems: 'flex-start',
  },
  segNum: {
    ...TYPE.body,
    width: 24,
    fontVariant: ['tabular-nums'],
  },
  segBody: {
    flex: 1,
    gap: 2,
  },
  segHead: {
    flexShrink: 1,
  },
  segTitle: {
    ...TYPE.body,
    fontWeight: '700',
  },
  segRomaji: {
    ...TYPE.small,
  },
  segNote: {
    ...TYPE.body,
  },
  tipsBlock: {
    gap: SPACE.sm,
  },
  tipsTitle: {
    ...TYPE.head,
    marginBottom: SPACE.xs,
  },
  tipRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  tipDot: {
    ...TYPE.body,
    fontWeight: '700',
  },
  tipItem: {
    ...TYPE.body,
    flex: 1,
  },
});
