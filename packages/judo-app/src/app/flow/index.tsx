import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId, groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import { featuredChains, flowHubs } from '@/lib/flow-graph';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { FlowFilmstripList } from '@/components/FlowFilmstrip';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

const HUB_THUMB_W = 72;
const HUB_THUMB_H = Math.round((HUB_THUMB_W * 9) / 16);
const HUB_DIVIDER_INSET = SPACE.lg + HUB_THUMB_W + SPACE.md;

function HubThumbRow({
  techniqueId,
  totalEdges,
  showDivider,
  onPress,
}: {
  techniqueId: string;
  totalEdges: number;
  showDivider: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const [imgErr, setImgErr] = useState(false);
  const tech = byId(techniqueId);
  if (!tech) return null;

  const tint = groupTint(colors, groupOf(tech.category));

  return (
    <View style={{ backgroundColor: canvas }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tech.ko}, 연결 및 되치기 ${totalEdges}개`}
        pressRetentionOffset={PRESS_RETENTION_OFFSET}
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => [
          styles.hubRow,
          { backgroundColor: pressed ? colors.surfaceSecondary : canvas },
        ]}
      >
        <View style={[styles.hubThumb, { backgroundColor: tint.bg }]}>
          {tech.videoId && !imgErr ? (
            <Image
              source={{ uri: youtubeThumbnailUrl(tech.videoId) }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setImgErr(true)}
            />
          ) : (
            <Text style={[styles.hubKanji, { color: tint.fg }]}>{tech.kanji}</Text>
          )}
          <View
            pointerEvents="none"
            style={[styles.hubThumbBorder, { borderColor: colors.border }]}
          />
        </View>
        <View style={styles.hubBody}>
          <Text style={[styles.hubTitle, { color: colors.text }]} numberOfLines={1}>
            {tech.ko}
          </Text>
          <Text style={[styles.hubSub, { color: colors.textSecondary }]} numberOfLines={1}>
            {tech.jp} · {CATEGORY_LABEL[tech.category]}
          </Text>
        </View>
        <Text style={[styles.hubCount, { color: colors.textTertiary }]}>{totalEdges}</Text>
        <Ionicons name="chevron-forward" size={15} color={colors.textTertiary} />
      </Pressable>
      {showDivider && (
        <View
          style={[
            styles.rule,
            { backgroundColor: colors.border, marginLeft: HUB_DIVIDER_INSET },
          ]}
        />
      )}
    </View>
  );
}

export default function FlowOverviewScreen() {
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const chains = useMemo(() => featuredChains(), []);
  const hubs = useMemo(() => flowHubs(), []);

  const openFlow = (techniqueId: string) => {
    router.push(`/flow/${techniqueId}`);
  };

  return (
    <>
      <Stack.Screen options={{ title: '연결·되치기 흐름' }} />
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 대표 연속 흐름 (16:9 썸네일 필름스트립) */}
        {chains.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.overline, { color: colors.textSecondary }]}>
              대표 연속 흐름
            </Text>
            <FlowFilmstripList chains={chains} onSelectTechnique={openFlow} />
          </View>
        )}

        {/* 연결 허브 (72pt 16:9 썸네일 리스트) */}
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.textSecondary }]}>
            연결 허브 ({hubs.length})
          </Text>
          <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
            {hubs.map((hub, idx) => (
              <HubThumbRow
                key={hub.techniqueId}
                techniqueId={hub.techniqueId}
                totalEdges={hub.totalEdges}
                showDivider={idx < hubs.length - 1}
                onPress={() => openFlow(hub.techniqueId)}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.md,
    paddingBottom: 48,
    gap: SPACE.xxl,
  },
  section: {
    gap: SPACE.sm,
  },
  overline: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
    fontVariant: ['tabular-nums'],
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  hubThumb: {
    width: HUB_THUMB_W,
    height: HUB_THUMB_H,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubThumbBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  hubKanji: {
    fontSize: 13,
    fontWeight: '700',
  },
  hubBody: {
    flex: 1,
    gap: 2,
  },
  hubTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  hubSub: {
    fontSize: 12.5,
  },
  hubCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
