import React, { useMemo, useRef, useState } from 'react';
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
import { byId } from '@/data/techniques';
import { STARTER_COMBO_SETS, type StarterComboSet } from '@/data/starter-sets';
import { ScalePressable } from '@/components/ScalePressable';
import { usePreferences } from '@/context/PreferencesContext';
import { PLAYLIST_NAME_PRESETS } from '@/lib/playlists';
import {
  MAX_PLAYLISTS,
  MAX_PLAYLIST_ITEMS,
  MAX_PLAYLIST_NAME_LENGTH,
} from '@/lib/storage';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { DISABLED_OPACITY, PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/**
 * 연결 세트 시트 (formSheet, 그래버, 네이티브 헤더 없음).
 * - 기본: `?techniqueId=` 기술을 세트에 1탭으로 담고 빼기 + 새 세트 만들고 담기
 * - `?mode=create`: 새 세트만 만들고 세트 화면으로 이동
 */
export default function AddToPlaylistScreen() {
  const { techniqueId, mode } = useLocalSearchParams<{ techniqueId?: string; mode?: string }>();
  const colors = useThemeColors();
  const { playlists, createPlaylist, toggleTechniqueInPlaylist } = usePreferences();

  const technique = techniqueId ? byId(techniqueId) : undefined;
  const createOnly = mode === 'create' || !technique;

  const [name, setName] = useState('');
  /** 시트가 열려 있는 동안 뺀 세트의 원래 위치 (playlistId -> index). 다시 담으면 같은 자리로 복원 */
  const removedIndexRef = useRef(new Map<string, number>());
  const atLimit = playlists.length >= MAX_PLAYLISTS;
  const finalName = name.trim();
  const canCreate = !atLimit && finalName.length > 0;

  // 이미 같은 이름(앞뒤 공백 제거, 대소문자 무시)의 세트가 있으면 프리셋 칩을 내놓지 않는다.
  const availablePresets = useMemo(() => {
    const taken = new Set(playlists.map((p) => p.name.trim().toLowerCase()));
    return PLAYLIST_NAME_PRESETS.filter((preset) => !taken.has(preset.trim().toLowerCase()));
  }, [playlists]);

  // 추천 세트: 같은 이름 세트가 이미 있으면 숨긴다. 흐름 글은 도감에 있는 기술만 잇는다.
  const availableStarters = useMemo(() => {
    const taken = new Set(playlists.map((p) => p.name.trim().toLowerCase()));
    return STARTER_COMBO_SETS.filter((set) => !taken.has(set.name.trim().toLowerCase())).map(
      (set) => ({
        set,
        flow: set.techniqueIds
          .map((tid) => byId(tid)?.ko)
          .filter((ko): ko is string => ko !== undefined)
          .join(' → '),
      }),
    );
  }, [playlists]);

  const handleStarter = (set: StarterComboSet) => {
    if (atLimit) return;
    Keyboard.dismiss();
    const created = createPlaylist(set.name, [...set.techniqueIds]);
    if (!created) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace(`/playlist/${created.id}`);
  };

  // 칩은 입력란에 실제 텍스트(일반 colors.ink)로 채운다. 같은 칩을 다시 누르면 비운다.
  const handlePickPreset = (preset: string) => {
    void Haptics.selectionAsync();
    setName((prev) => (prev.trim() === preset ? '' : preset));
  };

  const handleToggle = (playlistId: string) => {
    if (!technique) return;
    const target = playlists.find((p) => p.id === playlistId);
    if (
      target &&
      !target.techniqueIds.includes(technique.id) &&
      target.techniqueIds.length >= MAX_PLAYLIST_ITEMS
    ) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    void Haptics.selectionAsync();
    const removedMap = removedIndexRef.current;
    if (target && target.techniqueIds.includes(technique.id)) {
      removedMap.set(playlistId, target.techniqueIds.indexOf(technique.id));
      toggleTechniqueInPlaylist(playlistId, technique.id);
      return;
    }
    const insertAt = removedMap.get(playlistId);
    if (toggleTechniqueInPlaylist(playlistId, technique.id, insertAt)) {
      removedMap.delete(playlistId);
    }
  };

  const handleCreate = () => {
    if (!canCreate) return;
    Keyboard.dismiss();
    const created = createPlaylist(finalName, technique && !createOnly ? [technique.id] : []);
    if (!created) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setName('');
    if (createOnly) {
      router.replace(`/playlist/${created.id}`);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.titleRow}>
        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: colors.ink }]} accessibilityRole="header">
            {createOnly ? '새 연결 세트' : '연결 세트에 담기'}
          </Text>
          <Text
            style={[styles.subtitle, { color: colors.t2 }]}
            numberOfLines={2}
            lineBreakStrategyIOS="hangul-word"
          >
            {createOnly
              ? '이어서 걸 기술들을 순서대로 묶어 두세요.'
              : technique?.ko}
          </Text>
        </View>
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => router.back()}
          contentStyle={styles.closeBtn}
        >
          <Ionicons
            name="close"
            size={24}
            color={colors.ink}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </ScalePressable>
      </View>

      {!createOnly && technique && playlists.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.t2 }]}>내 세트</Text>
          <View style={styles.rowList}>
            {playlists.map((p) => {
              const included = p.techniqueIds.includes(technique.id);
              const full = !included && p.techniqueIds.length >= MAX_PLAYLIST_ITEMS;
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: included, disabled: full }}
                  accessibilityLabel={`${p.name}, ${p.techniqueIds.length}개${full ? ', 가득 참' : ''}`}
                  pressRetentionOffset={PRESS_RETENTION_OFFSET}
                  onPress={() => handleToggle(p.id)}
                  style={({ pressed }) => [
                    styles.playlistRow,
                    { opacity: full ? DISABLED_OPACITY : pressed ? 0.6 : 1 },
                  ]}
                >
                  <View style={styles.playlistBody}>
                    <Text
                      style={[styles.playlistName, { color: colors.ink }]}
                      numberOfLines={1}
                    >
                      {p.name}
                    </Text>
                    <Text style={[styles.playlistMeta, { color: colors.t2 }]}>
                      {full ? `${p.techniqueIds.length}개 · 가득 참` : `${p.techniqueIds.length}개`}
                    </Text>
                  </View>
                  <Ionicons
                    name={included ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={included ? colors.ink : colors.t2}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.t2 }]}>
          {createOnly ? '이름 고르기' : '+ 새 세트 만들기'}
        </Text>
        {atLimit ? (
          <Text
            style={[styles.limitNote, { color: colors.t2 }]}
            lineBreakStrategyIOS="hangul-word"
          >
            세트는 최대 {MAX_PLAYLISTS}개까지 만들 수 있어요. 안 쓰는 세트를 지우고 다시 만들어 보세요.
          </Text>
        ) : (
          <>
            {availablePresets.length > 0 && (
            <View style={styles.presetRow}>
              {availablePresets.map((preset) => {
                const active = name.trim() === preset;
                return (
                  <ScalePressable
                    key={preset}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={preset}
                    onPress={() => handlePickPreset(preset)}
                    contentStyle={[
                      styles.presetChip,
                      { backgroundColor: active ? colors.ink : colors.fill },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: active ? colors.bg : colors.t2 },
                      ]}
                      numberOfLines={1}
                    >
                      {preset}
                    </Text>
                  </ScalePressable>
                );
              })}
            </View>
            )}
            <View style={[styles.inputBox, { backgroundColor: colors.fill }]}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="직접 이름 짓기"
                placeholderTextColor={colors.t2}
                maxLength={MAX_PLAYLIST_NAME_LENGTH}
                returnKeyType="done"
                onSubmitEditing={handleCreate}
                style={[styles.input, { color: colors.ink }]}
                accessibilityLabel="세트 이름"
              />
            </View>
            <ScalePressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canCreate }}
              disabled={!canCreate}
              onPress={handleCreate}
              style={{ opacity: !canCreate ? DISABLED_OPACITY : 1 }}
              contentStyle={[styles.createBtn, { backgroundColor: colors.ink }]}
            >
              <Text style={[styles.createText, { color: colors.bg }]}>
                {createOnly ? '만들기' : '만들고 담기'}
              </Text>
            </ScalePressable>
          </>
        )}
      </View>

      {createOnly && !atLimit && availableStarters.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.t2 }]}>
            추천 세트로 바로 시작
          </Text>
          <View style={styles.rowList}>
            {availableStarters.map(({ set, flow }) => (
              <ScalePressable
                key={set.id}
                accessibilityRole="button"
                accessibilityLabel={`${set.name}, ${set.techniqueIds.length}개 기술, ${set.subtitle}`}
                accessibilityHint="이 기술들로 세트를 바로 만들어요"
                onPress={() => handleStarter(set)}
                contentStyle={styles.starterCard}
              >
                <View style={styles.starterHead}>
                  <Text
                    style={[styles.playlistName, styles.starterName, { color: colors.ink }]}
                    numberOfLines={1}
                                      >
                    {set.name}
                  </Text>
                  <Text
                    style={[styles.playlistMeta, { color: colors.t2 }]}
                                      >
                    {set.techniqueIds.length}개
                  </Text>
                </View>
                <Text
                  style={[styles.starterSubtitle, { color: colors.t2 }]}
                  numberOfLines={1}
                                    lineBreakStrategyIOS="hangul-word"
                >
                  {set.subtitle}
                </Text>
                <Text
                  style={[styles.starterFlow, { color: colors.ink }]}
                  numberOfLines={2}
                                    lineBreakStrategyIOS="hangul-word"
                >
                  {flow}
                </Text>
              </ScalePressable>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.xl,
    paddingBottom: 40,
    gap: SPACE.xxl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACE.md,
    marginRight: -SPACE.md,
  },
  titleCol: {
    flex: 1,
    gap: SPACE.xs,
  },
  title: {
    ...TYPE.head,
  },
  subtitle: {
    ...TYPE.small,
  },
  closeBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabel: {
    ...TYPE.small,
    fontWeight: '600',
  },
  rowList: {
    gap: SPACE.xs,
  },
  playlistRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACE.sm,
    gap: SPACE.md,
  },
  playlistBody: {
    flex: 1,
    gap: 2,
  },
  playlistName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  playlistMeta: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  presetChip: {
    minHeight: TAP_MIN,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  inputBox: {
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.xl,
    justifyContent: 'center',
  },
  input: {
    ...TYPE.body,
    paddingVertical: SPACE.sm,
  },
  createBtn: {
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.sm,
  },
  createText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  starterCard: {
    paddingVertical: SPACE.sm,
    gap: 2,
  },
  starterHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACE.sm,
  },
  starterName: {
    flexShrink: 1,
  },
  starterSubtitle: {
    ...TYPE.small,
  },
  starterFlow: {
    ...TYPE.small,
  },
  limitNote: {
    ...TYPE.small,
  },
});
