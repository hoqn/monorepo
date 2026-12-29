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
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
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
          { backgroundColor: colors.bg },
          section.key === 'all' && !trimmed && recentList.length > 0 && styles.sectionSpacer,
        ]}
      >
        <Text style={[styles.sectionLabel, { color: colors.t2 }]}>{section.title}</Text>
      </View>
    ),
    [colors.bg, colors.t2, trimmed, recentList.length],
  );

  const keyExtractor = useCallback((item: Technique, index: number) => `${item.id}-${index}`, []);

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyWrap}>
        <View style={styles.emptyBlock}>
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            「{trimmed}」 검색 결과가 없어요
          </Text>
          <Text
            style={[styles.emptySub, { color: colors.t2 }]}
            lineBreakStrategyIOS="hangul-word"
          >
            다른 이름, 일본어 발음, 초성(ㅇㄷㄹ)으로 찾아보세요.
          </Text>
        </View>
        {similar.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.t2 }]}>
              비슷한 기술을 찾으셨나요?
            </Text>
            <View>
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
    [colors.ink, colors.t2, trimmed, similar, handleSelect],
  );

  return (
    <>
      <View
        collapsable={false}
        style={[styles.header, { backgroundColor: colors.bg }]}
      >
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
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
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="close" size={24} color={colors.ink} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          </Pressable>
        </View>
        <View style={[styles.searchBox, { backgroundColor: colors.fill }]}>
          <Ionicons name="search" size={18} color={colors.t2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="기술명 또는 일본어 검색"
            placeholderTextColor={colors.t2}
            style={[styles.searchInput, { color: colors.ink }]}
            accessibilityLabel="기술 검색"
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              onPress={() => setQuery('')}
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={18} color={colors.t2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
            </Pressable>
          )}
        </View>
      </View>

      <SectionList
        style={{ flex: 1, backgroundColor: colors.bg }}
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
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.sm,
    gap: SPACE.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    marginRight: -SPACE.md,
  },
  title: {
    ...TYPE.head,
    flexShrink: 1,
  },
  closeBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TAP_MIN,
    borderRadius: RADIUS.pill,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xs,
    gap: SPACE.sm,
  },
  searchInput: {
    ...TYPE.body,
    flex: 1,
    paddingVertical: SPACE.sm,
  },
  clearBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingTop: SPACE.md,
    paddingBottom: 36,
  },
  sectionHeaderWrap: {
    paddingBottom: SPACE.xs,
  },
  sectionSpacer: {
    paddingTop: SPACE.xl,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabel: {
    ...TYPE.small,
    fontWeight: '600',
    paddingHorizontal: PAGE_MARGIN,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    gap: SPACE.xl,
  },
  emptyBlock: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xl,
    gap: SPACE.xs,
  },
  emptyTitle: {
    ...TYPE.body,
    fontWeight: '600',
  },
  emptySub: {
    ...TYPE.small,
  },
});
