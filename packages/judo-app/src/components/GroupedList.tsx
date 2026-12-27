import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

interface GroupedSectionProps {
  title?: string;
  trailing?: React.ReactNode;
  footer?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Apple Settings / Apple Music 스타일의 섹션 래퍼.
 * 광학 자간이 적용된 섹션 오버라인과 선택적 우측 액션, 하단 푸터 캡션을 통일한다.
 */
export function GroupedSection({
  title,
  trailing,
  footer,
  style,
  children,
}: GroupedSectionProps) {
  const colors = useThemeColors();

  return (
    <View style={[styles.section, style]}>
      {(title || trailing) && (
        <View style={styles.sectionHeader}>
          {title ? (
            <Text
              style={[styles.sectionTitle, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {title}
            </Text>
          ) : (
            <View />
          )}
          {trailing}
        </View>
      )}
      {children}
      {footer ? (
        <Text
          style={[styles.sectionFooter, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

interface GroupedCardProps {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * 연속 곡률(squircle)과 헤어라인 외곽선을 갖춘 iOS Grouped Inset 카드.
 */
export function GroupedCard({ style, children }: GroupedCardProps) {
  const colors = useThemeColors();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface GroupedDividerProps {
  /** 좌측 선행 아이콘·한자 필 너비를 건너뛰어 텍스트 열에 맞추는 들여쓰기(pt) */
  insetLeft?: number;
}

/**
 * iOS 네이티브 리스트 규격에 맞춰 좌측 들여쓰기가 적용된 헤어라인 구분선.
 */
export function GroupedDivider({ insetLeft = SPACE.lg }: GroupedDividerProps) {
  const colors = useThemeColors();

  return (
    <View style={[styles.dividerWrap, { backgroundColor: colors.surface }]}>
      <View
        style={[
          styles.dividerLine,
          { backgroundColor: colors.border, marginLeft: insetLeft },
        ]}
      />
    </View>
  );
}

interface GroupedRowProps {
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  count?: number | string;
  chevron?: boolean;
  onPress?: () => void;
  haptic?: boolean;
  disabled?: boolean;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  titleNumberOfLines?: number;
  subtitleNumberOfLines?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * 즉각 포인터 다운 하이라이트와 일관된 광학 리듬을 제공하는 Grouped Inset 행.
 */
export function GroupedRow({
  leading,
  title,
  subtitle,
  trailing,
  count,
  chevron,
  onPress,
  haptic = true,
  disabled = false,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  titleNumberOfLines = 1,
  subtitleNumberOfLines = 1,
  style,
}: GroupedRowProps) {
  const colors = useThemeColors();
  const showChevron = chevron ?? Boolean(onPress);

  const content = (
    <>
      {leading}
      <View style={styles.rowBody}>
        <Text
          style={[styles.rowTitle, { color: colors.text }]}
          numberOfLines={titleNumberOfLines}
          lineBreakStrategyIOS="hangul-word"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.rowSub, { color: colors.textSecondary }]}
            numberOfLines={subtitleNumberOfLines}
            lineBreakStrategyIOS="hangul-word"
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {(typeof count === 'number' || typeof count === 'string') && (
        <Text style={[styles.rowCount, { color: colors.textTertiary }]}>{count}</Text>
      )}
      {showChevron && (
        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
      )}
    </>
  );

  if (!onPress) {
    return (
      <View style={[styles.row, { backgroundColor: colors.surface }, style]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      disabled={disabled}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={accessibilityState ?? (disabled ? { disabled: true } : undefined)}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={() => {
        if (haptic) void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed && !disabled ? colors.surfaceSecondary : colors.surface },
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: SPACE.sm,
    gap: SPACE.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  sectionFooter: {
    fontSize: 12.5,
    lineHeight: 18,
    paddingHorizontal: 4,
    marginTop: 7,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  dividerWrap: {
    width: '100%',
  },
  dividerLine: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  rowCount: {
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.1,
  },
});
