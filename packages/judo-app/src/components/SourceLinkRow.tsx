import React, { useMemo } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatInlineSourceLabel, resolveSources } from '@/lib/source-links';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

interface SourceLinkRowProps {
  sourceIds: readonly string[];
  techniqueId?: string;
  /** 되치기 줄이면 그 되치기 이름. 되치기를 따로 실은 쪽이 확인돼 있으면 부모 기술 쪽 대신 그 쪽을 연다. */
  counterName?: string;
  /** 출처 목록 화면 제목. 예: 「밭다리후리기 · 동작」 */
  contextLabel: string;
  onOpenMultiple?: (sourceIds: string[], contextLabel: string, counterName?: string) => void;
}

/**
 * 항목 바로 아래 조용한 출처 한 줄(quiet language v7: 상자 · 알약 · 밑줄 · 색 없이 t2 글자만).
 * - 출처 1개: 한 번 눌러 원문(확인한 PDF 쪽이면 `#page=N`)을 바로 연다.
 * - 출처 2개 이상: 그 항목이 인용한 출처만 모은 `technique-info` 목록을 연다.
 * 링크 이동이라 진동은 없다. 다른 Pressable 안에 넣지 않는다(겹친 누름 영역은 탭이 어긋난다).
 */
export function SourceLinkRow({
  sourceIds,
  techniqueId,
  counterName,
  contextLabel,
  onOpenMultiple,
}: SourceLinkRowProps) {
  const colors = useThemeColors();
  const resolved = useMemo(
    () => resolveSources(sourceIds, { techniqueId, counterName }),
    [sourceIds, techniqueId, counterName],
  );
  if (resolved.length === 0) return null;

  const label = formatInlineSourceLabel(resolved);
  const single = resolved.length === 1;
  const first = resolved[0];

  const onPress = () => {
    if (single) {
      void Linking.openURL(first.url);
      return;
    }
    const ids = resolved.map((r) => r.id);
    if (onOpenMultiple) {
      onOpenMultiple(ids, contextLabel, counterName);
      return;
    }
    router.push({
      pathname: '/technique-info',
      params: {
        ...(techniqueId ? { id: techniqueId } : {}),
        ...(counterName ? { counter: counterName } : {}),
        sourceIds: ids.join(','),
        context: contextLabel,
      },
    });
  };

  return (
    <Pressable
      accessibilityRole={single ? 'link' : 'button'}
      accessibilityLabel={
        single
          ? `${first.shortName}${first.pageLabel ? ` ${first.pageLabel}` : ''}, ${first.title} 원문 열기`
          : `${label}, 출처 목록 보기`
      }
      hitSlop={10}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text
        style={[styles.text, { color: colors.t2 }]}
        maxFontSizeMultiplier={1.35}
        lineBreakStrategyIOS="hangul-word"
      >
        {label}
      </Text>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name={single ? 'open-outline' : 'chevron-forward'} size={13} color={colors.t2} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 28,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  text: {
    ...TYPE.cap,
    fontWeight: '500',
    flexShrink: 1,
  },
});
