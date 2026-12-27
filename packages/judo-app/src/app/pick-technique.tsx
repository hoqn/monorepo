import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TECHNIQUES, byId, searchTechniques } from '@/data/techniques';
import { similarTechniques } from '@/lib/similar-names';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueRow } from '@/components/TechniqueRow';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function PickTechniqueScreen() {
  const { mode, slot, baseId, excludeId } = useLocalSearchParams<{
    mode?: 'slot' | 'compare';
    slot?: 'a' | 'b';
    baseId?: string;
    excludeId?: string;
  }>();
  const colors = useThemeColors();
  const { recentIds, setCompareSlot } = usePreferences();
  const [query, setQuery] = useState('');

  const excluded = excludeId ?? baseId;
  const trimmed = query.trim();
  const list = useMemo(() => {
    const base = trimmed ? searchTechniques(trimmed) : TECHNIQUES;
    return excluded ? base.filter((t) => t.id !== excluded) : base;
  }, [trimmed, excluded]);

  const similar = useMemo(() => {
    if (!trimmed || list.length > 0) return [];
    const pool = excluded ? TECHNIQUES.filter((t) => t.id !== excluded) : TECHNIQUES;
    return similarTechniques(trimmed, pool, 4);
  }, [trimmed, list.length, excluded]);

  const recentList = useMemo(
    () =>
      recentIds
        .filter((id) => id !== excluded)
        .map(byId)
        .filter((t): t is NonNullable<typeof t> => t !== undefined)
        .slice(0, 5),
    [recentIds, excluded],
  );

  const handleSelect = (id: string) => {
    Keyboard.dismiss();
    void Haptics.selectionAsync();
    if (mode === 'slot' && (slot === 'a' || slot === 'b')) {
      setCompareSlot(slot, id);
      router.back();
      return;
    }
    if (baseId) {
      router.replace({ pathname: '/compare', params: { ids: `${baseId},${id}` } });
      return;
    }
    router.back();
  };

  return (
    <>
      <View
        collapsable={false}
        style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
      >
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.text }]}>
            {mode === 'slot' ? `기술 ${slot === 'b' ? 'B' : 'A'} 고르기` : '비교할 기술 고르기'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={() => {
              void Haptics.selectionAsync();
              router.back();
            }}
            hitSlop={10}
            style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Ionicons name="close" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.bg, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={16} color={colors.textTertiary} />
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
              <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {!trimmed && recentList.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>최근 본 기술</Text>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {recentList.map((t, idx) => (
                <TechniqueRow
                  key={t.id}
                  technique={t}
                  compact
                  onPress={() => handleSelect(t.id)}
                  showDivider={idx < recentList.length - 1}
                />
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {trimmed ? `검색 결과 ${list.length}개` : `전체 기술 ${list.length}개`}
          </Text>
          {list.length > 0 ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {list.map((t, idx) => (
                <TechniqueRow
                  key={t.id}
                  technique={t}
                  compact
                  onPress={() => handleSelect(t.id)}
                  showDivider={idx < list.length - 1}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyWrap}>
              <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={26} color={colors.textTertiary} />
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
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
          )}
        </View>
      </ScrollView>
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
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  scroll: {
    padding: SPACE.lg,
    gap: SPACE.lg,
    paddingBottom: 36,
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
    paddingHorizontal: 4,
    fontVariant: ['tabular-nums'],
  },
  card: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  emptyWrap: {
    gap: SPACE.lg,
  },
  emptyCard: {
    borderRadius: RADIUS.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.xl,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
});
