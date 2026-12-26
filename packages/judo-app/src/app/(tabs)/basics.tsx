import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { GlossedText } from '@/components/GlossedText';
import { SegmentedControl } from '@/components/SegmentedControl';
import { YoutubeVideoPlayer } from '@/components/YoutubeVideoPlayer';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const FUNDAMENTAL_OPTIONS = [
  { value: 'ukemi', label: '낙법' },
  { value: 'reiho', label: '예법' },
  { value: 'basic-movements', label: '움직임' },
] as const;

export default function BasicsScreen() {
  const { fundamentalId } = useLocalSearchParams<{ fundamentalId?: string }>();
  const colors = useThemeColors();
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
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
  playerWrap: {
    paddingHorizontal: SPACE.lg,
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
    letterSpacing: -0.3,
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
    borderCurve: 'continuous',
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
    fontVariant: ['tabular-nums'],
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
    borderCurve: 'continuous',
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
});
