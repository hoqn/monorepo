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
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import type { Technique } from '@/types';

/**
 * `judoapp://import-set?name=...&ids=a,b,c` 공유 링크로 받은 연결 세트를 미리 보고 1탭으로 저장한다.
 * 도감에 없는 기술 id는 버린다 (`parseComboImportParams`).
 */
export default function ImportSetScreen() {
  const { name, ids } = useLocalSearchParams<{ name?: string; ids?: string }>();
  const colors = useThemeColors();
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
      <View style={[styles.empty, { backgroundColor: colors.bg }]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="link-outline" size={30} color={colors.t2} />
        </View>
        <Text
          style={[styles.emptyText, { color: colors.t2 }]}
          lineBreakStrategyIOS="hangul-word"
        >
          공유 링크에서 기술을 찾지 못했어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={goHome}
          style={({ pressed }) => [styles.emptyBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.emptyBtnText, { color: colors.ink }]}>도감으로</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = () => {
    if (playlists.length >= MAX_PLAYLISTS) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        '세트를 더 만들 수 없어요',
        `세트는 최대 ${MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 받아 보세요.`,
      );
      return;
    }
    const created = createPlaylist(parsed.name, [...parsed.techniqueIds]);
    if (!created) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('세트를 더 만들 수 없어요', `세트는 최대 ${MAX_PLAYLISTS}개까지 만들 수 있어요.`);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/playlist/${created.id}`);
  };

  const flow = techs.map((t) => t.ko).join(' → ');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.hero}>
        <Text style={[styles.overline, { color: colors.t2 }]}>공유받은 연결 세트</Text>
        <Text
          style={[styles.title, { color: colors.ink }]}
          lineBreakStrategyIOS="hangul-word"
          accessibilityRole="header"
        >
          {parsed.name}
        </Text>
        <Text
          style={[styles.flow, { color: colors.t2 }]}
          lineBreakStrategyIOS="hangul-word"
        >
          {flow}
        </Text>
        <Text style={[styles.count, { color: colors.t2 }]}>{techs.length}개 기술</Text>
      </View>

      <View style={styles.trackList}>
        {techs.map((t, i) => (
          <View
            key={t.id}
            accessible
            accessibilityLabel={`${i + 1}번째, ${t.ko}, ${CATEGORY_LABEL[t.category]}`}
            style={styles.trackRow}
          >
            <Text style={[styles.trackNum, { color: colors.t2 }]}>{i + 1}</Text>
            <TechniqueThumb technique={t} width={104} height={66} />
            <View style={styles.trackBody}>
              <Text
                style={[styles.trackTitle, { color: colors.ink }]}
                numberOfLines={1}
              >
                {t.ko}
              </Text>
              <Text
                style={[styles.trackMeta, { color: colors.t2 }]}
                numberOfLines={1}
              >
                {CATEGORY_LABEL[t.category]}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={`${parsed.name}, 내 세트로 저장`}
        onPress={handleSave}
        contentStyle={[styles.primaryBtn, { backgroundColor: colors.ink }]}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Ionicons name="download-outline" size={18} color={colors.bg} />
        </View>
        <Text
          style={[styles.primaryText, { color: colors.bg }]}
          numberOfLines={1}
        >
          내 세트로 저장
        </Text>
      </ScalePressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACE.lg,
    paddingBottom: 48,
    gap: SPACE.xxl,
  },
  hero: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.xs,
  },
  overline: {
    ...TYPE.small,
    fontWeight: '600',
  },
  title: {
    ...TYPE.title,
  },
  flow: {
    ...TYPE.body,
    marginTop: SPACE.xs,
  },
  count: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  trackList: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.xs,
  },
  trackRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACE.sm,
    gap: SPACE.lg,
  },
  trackNum: {
    ...TYPE.body,
    fontVariant: ['tabular-nums'],
    minWidth: 16,
  },
  trackBody: {
    flex: 1,
    gap: 2,
  },
  trackTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  trackMeta: {
    ...TYPE.small,
  },
  primaryBtn: {
    minHeight: TAP_MIN + 4,
    marginHorizontal: PAGE_MARGIN,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.sm,
    gap: SPACE.sm,
  },
  primaryText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.sm,
  },
  emptyText: {
    ...TYPE.body,
    textAlign: 'center',
  },
  emptyBtn: {
    minHeight: TAP_MIN,
    justifyContent: 'center',
  },
  emptyBtnText: {
    ...TYPE.body,
    fontWeight: '600',
  },
});
