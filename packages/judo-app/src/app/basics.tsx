import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { GlossedText } from '@/components/GlossedText';
import { SegmentedControl } from '@/components/SegmentedControl';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { SPACE, useThemeColors } from '@/theme/colors';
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
    <ScrollView
      style={[styles.safe, { backgroundColor: canvas }]}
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
            <View style={[styles.tipsBlock, { borderLeftColor: colors.border }]}>
              <Text style={[styles.tipsTitle, { color: colors.textSecondary }]}>기억할 점</Text>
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
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  scroll: {
    paddingBottom: 40,
    gap: SPACE.lg,
  },
  content: {
    paddingHorizontal: SPACE.lg,
    gap: SPACE.xl,
  },
  fTitleBlock: {
    gap: 4,
  },
  fTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  fSub: {
    fontSize: 15,
    fontWeight: '500',
  },
  fDesc: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '500',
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
    width: 32,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  segRomaji: {
    fontSize: 13.5,
  },
  segNote: {
    fontSize: 16,
    lineHeight: 24,
  },
  tipsBlock: {
    borderLeftWidth: 2.5,
    paddingLeft: SPACE.md + 2,
    paddingVertical: 2,
    gap: SPACE.sm,
  },
  tipsTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  tipItem: {
    fontSize: 16,
    lineHeight: 24,
  },
});
