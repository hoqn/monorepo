import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { byId, groupOf } from '@/data/techniques';
import { youtubeThumbnailUrl } from '@/data/video-scenes';
import type { FlowChain } from '@/lib/flow-graph';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, groupTint, useThemeColors } from '@/theme/colors';

const FRAME_W = 112;
const FRAME_H = Math.round((FRAME_W * 9) / 16);

function FilmstripFrame({
  techniqueId,
  onPress,
}: {
  techniqueId: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const [imgErr, setImgErr] = useState(false);
  const tech = byId(techniqueId);
  if (!tech) return null;

  const tint = groupTint(colors, groupOf(tech.category));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tech.ko} 연결 흐름 보기`}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.frameWrap, { opacity: pressed ? 0.72 : 1 }]}
    >
      <View style={[styles.thumbBox, { backgroundColor: tint.bg }]}>
        {tech.videoId && !imgErr ? (
          <Image
            source={{ uri: youtubeThumbnailUrl(tech.videoId) }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setImgErr(true)}
          />
        ) : (
          <Text style={[styles.kanjiFallback, { color: tint.fg }]}>{tech.kanji}</Text>
        )}
        <View
          pointerEvents="none"
          style={[styles.frameBorder, { borderColor: colors.border }]}
        />
      </View>
      <Text style={[styles.frameLabel, { color: colors.text }]} numberOfLines={1}>
        {tech.ko}
      </Text>
    </Pressable>
  );
}

interface FlowFilmstripListProps {
  chains: readonly FlowChain[];
  onSelectTechnique: (techniqueId: string) => void;
}

/**
 * 검증된 연속 공격 체인을 16:9 썸네일 필름스트립으로 렌더링한다.
 * 홈 `흐름` 필터와 `/flow` 전체 화면에서 공용으로 사용한다.
 */
export function FlowFilmstripList({ chains, onSelectTechnique }: FlowFilmstripListProps) {
  const colors = useThemeColors();

  return (
    <View style={[styles.list, { borderTopColor: colors.border }]}>
      {chains.map((chain, idx) => (
        <View key={chain.id}>
          <View style={styles.chainBlock}>
            <Text
              style={[styles.chainTitle, { color: colors.text }]}
              lineBreakStrategyIOS="hangul-word"
            >
              {chain.title}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.strip}
            >
              {chain.techniqueIds.map((techId, hopIdx) => (
                <React.Fragment key={`${chain.id}-${techId}-${hopIdx}`}>
                  {hopIdx > 0 && (
                    <View style={styles.arrowWrap}>
                      <View style={[styles.arrowStem, { backgroundColor: colors.border }]} />
                      <Ionicons name="chevron-forward" size={12} color={colors.textTertiary} />
                    </View>
                  )}
                  <FilmstripFrame
                    techniqueId={techId}
                    onPress={() => onSelectTechnique(techId)}
                  />
                </React.Fragment>
              ))}
            </ScrollView>
          </View>
          {idx < chains.length - 1 && (
            <View
              style={[styles.rule, { backgroundColor: colors.border, marginLeft: SPACE.lg }]}
            />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chainBlock: {
    paddingVertical: SPACE.md + 4,
    gap: SPACE.sm + 2,
  },
  chainTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    paddingHorizontal: SPACE.lg,
  },
  strip: {
    paddingHorizontal: SPACE.lg,
    alignItems: 'flex-start',
    gap: 6,
  },
  frameWrap: {
    width: FRAME_W,
    gap: 5,
  },
  thumbBox: {
    width: FRAME_W,
    height: FRAME_H,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameBorder: {
    ...StyleSheet.absoluteFill,
    borderRadius: RADIUS.sm,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  kanjiFallback: {
    fontSize: 16,
    fontWeight: '700',
    opacity: 0.85,
  },
  frameLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  arrowWrap: {
    height: FRAME_H,
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrowStem: {
    width: 8,
    height: 1.5,
    marginRight: -4,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
});
