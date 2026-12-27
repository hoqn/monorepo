import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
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
});
