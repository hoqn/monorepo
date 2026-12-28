import React, { useMemo } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import { ScalePressable } from '@/components/ScalePressable';
import { parseComboImportParams } from '@/lib/playlist-share';
import { MAX_PLAYLISTS } from '@/lib/storage';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

/**
 * `judoapp://import-set?name=...&ids=a,b,c` 공유 링크로 받은 연결 세트를 미리 보고 1탭으로 저장한다.
 * 도감에 없는 기술 id는 버린다 (`parseComboImportParams`).
 */
export default function ImportSetScreen() {
  const { name, ids } = useLocalSearchParams<{ name?: string; ids?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { playlists, createPlaylist } = usePreferences();

  const parsed = useMemo(() => parseComboImportParams(name, ids), [name, ids]);
  const techs = useMemo(
    () =>
      (parsed?.techniqueIds ?? [])
        .map((tid) => byId(tid))
        .filter((t): t is Technique => t !== undefined),
    [parsed],
  );

  const goHome = () => {
    if (router.canGoBack()) router.dismissTo('/');
    else router.replace('/');
  };

  if (!parsed || techs.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: canvas }]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="link-outline" size={30} color={colors.textTertiary} />
        </View>
        <Text
          style={[styles.emptyText, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          공유 링크에서 기술을 찾지 못했어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={goHome}
          style={({ pressed }) => [styles.emptyBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.emptyBtnText, { color: colors.accent }]}>도감으로</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = () => {
    if (playlists.length >= MAX_PLAYLISTS) {
      Alert.alert(
        '세트를 더 만들 수 없어요',
        `세트는 최대 ${MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 받아 보세요.`,
      );
      return;
    }
    const created = createPlaylist(parsed.name, [...parsed.techniqueIds]);
    if (!created) {
      Alert.alert('세트를 더 만들 수 없어요', `세트는 최대 ${MAX_PLAYLISTS}개까지 만들 수 있어요.`);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/playlist/${created.id}`);
  };

  const flow = techs.map((t) => t.ko).join(' → ');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: canvas }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.hero}>
        <Text style={[styles.overline, { color: colors.textTertiary }]}>공유받은 연결 세트</Text>
        <Text
          style={[styles.title, { color: colors.text }]}
          lineBreakStrategyIOS="hangul-word"
          accessibilityRole="header"
        >
          {parsed.name}
        </Text>
        <Text
          style={[styles.flow, { color: colors.textSecondary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {flow}
        </Text>
        <Text style={[styles.count, { color: colors.textTertiary }]}>{techs.length}개 기술</Text>
      </View>

      <View style={styles.trackList}>
        {techs.map((t, i) => (
          <View
            key={t.id}
            accessible
            accessibilityLabel={`${i + 1}번째, ${t.ko}, ${CATEGORY_LABEL[t.category]}`}
            style={[styles.trackRow, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Text style={[styles.trackNum, { color: colors.text }]} maxFontSizeMultiplier={1.2}>
              {String(i + 1).padStart(2, '0')}
            </Text>
            <TechniqueThumb technique={t} width={72} height={45} />
            <View style={styles.trackBody}>
              <Text
                style={[styles.trackTitle, { color: colors.text }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.25}
              >
                {t.ko}
              </Text>
              <Text
                style={[styles.trackMeta, { color: colors.textSecondary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {CATEGORY_LABEL[t.category]}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <ScalePressable
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={`${parsed.name}, 내 세트로 저장`}
        onPress={handleSave}
        contentStyle={[styles.primaryBtn, { backgroundColor: colors.accent }]}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="download-outline" size={18} color={colors.onAccent} />
        </View>
        <Text
          style={[styles.primaryText, { color: colors.onAccent }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
        >
          내 세트로 저장
        </Text>
      </ScalePressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: 48,
    gap: SPACE.xl,
  },
  hero: {
    gap: 6,
  },
  overline: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  flow: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '500',
    marginTop: 2,
  },
  count: {
    fontSize: 13,
    fontWeight: '500',
  },
  trackList: {
    gap: SPACE.sm,
  },
  trackRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm + 2,
    borderRadius: 14,
    borderCurve: 'continuous',
    gap: SPACE.md,
  },
  trackNum: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 24,
  },
  trackBody: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  trackMeta: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    gap: 6,
  },
  primaryText: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    gap: SPACE.sm,
  },
  emptyText: {
    fontSize: 15.5,
    textAlign: 'center',
  },
  emptyBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
