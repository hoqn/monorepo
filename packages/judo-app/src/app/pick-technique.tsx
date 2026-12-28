import React, { useCallback, useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TECHNIQUES, byId, searchTechniques } from '@/data/techniques';
import { similarTechniques } from '@/lib/similar-names';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

interface PickerSection {
  key: string;
  title: string;
  data: Technique[];
}

export default function PickTechniqueScreen() {
  const { mode, slot, baseId, excludeId, playlistId } = useLocalSearchParams<{
    mode?: 'slot' | 'compare' | 'playlist';
    slot?: 'a' | 'b';
    baseId?: string;
    excludeId?: string;
    playlistId?: string;
  }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { recentIds, setCompareSlot, playlistById, addTechniqueToPlaylist } = usePreferences();
  const [query, setQuery] = useState('');

  const targetPlaylist =
    mode === 'playlist' && playlistId ? playlistById(playlistId) : undefined;
  // 세트에 담을 때는 이미 담긴 기술을 목록에서 뺀다.
  const excludedIds = useMemo(() => {
    const out = new Set<string>(targetPlaylist?.techniqueIds ?? []);
    const single = excludeId ?? baseId;
    if (single) out.add(single);
    return out;
  }, [targetPlaylist, excludeId, baseId]);

  const trimmed = query.trim();
  const list = useMemo(() => {
    const base = trimmed ? searchTechniques(trimmed) : TECHNIQUES;
    return excludedIds.size > 0 ? base.filter((t) => !excludedIds.has(t.id)) : base;
  }, [trimmed, excludedIds]);

  const similar = useMemo(() => {
    if (!trimmed || list.length > 0) return [];
    const pool =
      excludedIds.size > 0 ? TECHNIQUES.filter((t) => !excludedIds.has(t.id)) : TECHNIQUES;
    return similarTechniques(trimmed, pool, 4);
  }, [trimmed, list.length, excludedIds]);

  const recentList = useMemo(
    () =>
      recentIds
        .filter((id) => !excludedIds.has(id))
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined)
        .slice(0, 5),
    [recentIds, excludedIds],
  );

  const sections = useMemo<PickerSection[]>(() => {
    const out: PickerSection[] = [];
    if (!trimmed && recentList.length > 0) {
      out.push({ key: 'recent', title: '최근 본 기술', data: recentList });
    }
    if (list.length > 0) {
      out.push({
        key: 'all',
        title: trimmed ? `검색 결과 ${list.length}` : `전체 기술 ${list.length}`,
        data: list,
      });
    }
    return out;
  }, [trimmed, recentList, list]);

  const handleSelect = useCallback(
    (id: string) => {
      Keyboard.dismiss();
      if (mode === 'playlist') {
        if (targetPlaylist) {
          void Haptics.selectionAsync();
          addTechniqueToPlaylist(targetPlaylist.id, id);
        }
        router.back();
        return;
      }
      if (mode === 'slot' && (slot === 'a' || slot === 'b')) {
        void Haptics.selectionAsync();
        setCompareSlot(slot, id);
        router.back();
        return;
      }
      if (baseId) {
        router.replace({ pathname: '/compare', params: { ids: `${baseId},${id}` } });
        return;
      }
      router.back();
    },
    [mode, slot, baseId, setCompareSlot, targetPlaylist, addTechniqueToPlaylist],
  );

  const renderItem = useCallback(
    ({ item, index, section }: SectionListRenderItemInfo<Technique, PickerSection>) => (
      <TechniqueRow
        technique={item}
        compact
        onPress={() => handleSelect(item.id)}
        showDivider={index < section.data.length - 1}
      />
    ),
    [handleSelect],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<Technique, PickerSection> }) => (
      <View
        style={[
          styles.sectionHeaderWrap,
          { backgroundColor: canvas },
          section.key === 'all' && !trimmed && recentList.length > 0 && styles.sectionSpacer,
        ]}
      >
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{section.title}</Text>
        <View style={[styles.hairlineTop, { borderTopColor: colors.border }]} />
      </View>
    ),
    [canvas, colors.textSecondary, colors.border, trimmed, recentList.length],
  );

  const keyExtractor = useCallback((item: Technique, index: number) => `${item.id}-${index}`, []);

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyBlock}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            「{trimmed}」 검색 결과가 없어요
          </Text>
          <Text
            style={[styles.emptySub, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            다른 이름, 일본어 발음, 초성(ㅇㄷㄹ)으로 찾아보세요.
          </Text>
        </View>
        {similar.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              비슷한 기술을 찾으셨나요?
            </Text>
            <View style={[styles.hairlineTop, { borderTopColor: colors.border }]}>
              {similar.map((t, idx) => (
                <TechniqueRow
                  key={t.id}
                  technique={t}
                  compact
                  onPress={() => handleSelect(t.id)}
                  showDivider={idx < similar.length - 1}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    ),
    [colors.text, colors.textSecondary, colors.border, trimmed, similar, handleSelect],
  );

  return (
    <>
      <View
        collapsable={false}
        style={[styles.header, { backgroundColor: canvas, borderBottomColor: colors.border }]}
      >
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {mode === 'playlist'
              ? `${targetPlaylist?.name ?? '연결 세트'}에 추가`
              : mode === 'slot'
                ? `기술 ${slot === 'b' ? 'B' : 'A'} 고르기`
                : '비교할 기술 고르기'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={() => router.back()}
            hitSlop={10}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Ionicons name="close" size={18} color={colors.textSecondary} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          </Pressable>
        </View>
        <View style={[styles.searchBox, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name="search" size={16} color={colors.textTertiary} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="기술명 또는 일본어 검색"
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              onPress={() => {
                void Haptics.selectionAsync();
                setQuery('');
              }}
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={16} color={colors.textTertiary} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
            </Pressable>
          )}
        </View>
      </View>

      <SectionList
        style={{ flex: 1, backgroundColor: canvas }}
        sections={sections}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        automaticallyAdjustKeyboardInsets
        ListEmptyComponent={renderEmpty}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        windowSize={5}
        showsVerticalScrollIndicator={false}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xl,
    paddingBottom: SPACE.md,
    gap: SPACE.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  title: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  scroll: {
    paddingTop: SPACE.lg,
    paddingBottom: 36,
  },
  sectionHeaderWrap: {
    gap: SPACE.sm,
  },
  sectionSpacer: {
    paddingTop: SPACE.xl,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: SPACE.lg,
    fontVariant: ['tabular-nums'],
  },
  hairlineTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  emptyWrap: {
    gap: SPACE.xl,
  },
  emptyBlock: {
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.xl,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
  },
});
