import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { GlossedText } from '@/components/GlossedText';
import { SegmentedControl } from '@/components/SegmentedControl';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { SPACE, useThemeColors } from '@/theme/colors';

const FUNDAMENTAL_OPTIONS = [
  { value: 'ukemi', label: '낙법' },
  { value: 'reiho', label: '예법' },
  { value: 'basic-movements', label: '움직임' },
] as const;

export default function BasicsScreen() {
  const { fundamentalId } = useLocalSearchParams<{ fundamentalId?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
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
    <SafeAreaView style={[styles.safe, { backgroundColor: canvas }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.largeTitle, { color: colors.text }]}>기초</Text>
        <SegmentedControl
          options={FUNDAMENTAL_OPTIONS}
          value={selectedFundamental.id as (typeof FUNDAMENTAL_OPTIONS)[number]['value']}
          onChange={(next) => setSelectedId(next)}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.playerWrap}>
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

          {/* 동작 단계 (순수 타이포그래피 01/02/03 + 헤어라인 구분선) */}
          <View style={[styles.segList, { borderTopColor: colors.border }]}>
            {selectedFundamental.segments.map((seg, idx) => (
              <View
                key={seg.koreanName}
                style={[
                  styles.segRow,
                  idx < selectedFundamental.segments.length - 1 && {
                    borderBottomColor: colors.border,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Text style={[styles.segNum, { color: colors.textTertiary }]}>
                  {String(idx + 1).padStart(2, '0')}
                </Text>
                <View style={styles.segBody}>
                  <View style={styles.segHead}>
                    <Text style={[styles.segTitle, { color: colors.text }]}>
                      {seg.koreanName}
                    </Text>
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

          {/* 기억할 점 (에디토리얼 좌측 앰버 액센트 바) */}
          {selectedFundamental.tips && selectedFundamental.tips.length > 0 && (
            <View style={[styles.tipsBlock, { borderLeftColor: colors.amber }]}>
              <Text style={[styles.tipsTitle, { color: colors.amber }]}>기억할 점</Text>
              {selectedFundamental.tips.map((tip) => (
                <Text
                  key={tip}
                  style={[styles.tipItem, { color: colors.text }]}
                  lineBreakStrategyIOS="hangul-word"
                >
                  {tip}
                </Text>
              ))}
            </View>
          )}
        </View>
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
    paddingBottom: SPACE.md,
    gap: SPACE.md,
  },
  largeTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  scroll: {
    paddingBottom: 110,
    gap: SPACE.xl,
  },
  playerWrap: {
    paddingHorizontal: SPACE.lg,
  },
  content: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.xl,
  },
  fTitleBlock: {
    gap: 4,
  },
  fTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  fSub: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  fDesc: {
    fontSize: 15,
    lineHeight: 23,
    marginTop: 6,
  },
  segList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  segRow: {
    flexDirection: 'row',
    paddingVertical: SPACE.md + 2,
    gap: SPACE.md,
    alignItems: 'flex-start',
  },
  segNum: {
    width: 24,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingTop: 2,
  },
  segBody: {
    flex: 1,
    gap: 4,
  },
  segHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  segTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  segRomaji: {
    fontSize: 12.5,
  },
  segNote: {
    fontSize: 14,
    lineHeight: 21,
  },
  tipsBlock: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md + 2,
    paddingVertical: 2,
    gap: SPACE.sm,
  },
  tipsTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  tipItem: {
    fontSize: 14,
    lineHeight: 21,
  },
});
