import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABEL, byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { TechniqueThumb } from '@/components/TechniqueThumb';
import { ScalePressable } from '@/components/ScalePressable';
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLIST_NAME_LENGTH } from '@/lib/storage';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { suggestNextForPlaylist } from '@/lib/combo-suggestions';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';
import type { Technique } from '@/types';

export default function PlaylistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const {
    playlistById,
    renamePlaylist,
    deletePlaylist,
    addTechniqueToPlaylist,
    removeTechniqueFromPlaylist,
    moveTechniqueInPlaylist,
    hasNowPlaying,
  } = usePreferences();

  const playlist = id ? playlistById(id) : undefined;
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(playlist?.name ?? '');

  useEffect(() => {
    if (!editing && playlist) setDraftName(playlist.name);
  }, [editing, playlist]);

  // 세트에 담긴 id 중 도감에 있는 기술만 (원래 순서 유지)
  const items = useMemo(
    () =>
      (playlist?.techniqueIds ?? [])
        .map((tid, index) => ({ technique: byId(tid), index }))
        .filter((x): x is { technique: Technique; index: number } => x.technique !== undefined),
    [playlist],
  );

  // 마지막 기술에서 이어지는 검증 연결 추천 (technique-guides 간선만)
  const techniqueIds = playlist?.techniqueIds;
  const suggestions = useMemo(() => suggestNextForPlaylist(techniqueIds ?? [], 4), [techniqueIds]);

  const commitName = () => {
    if (!playlist) return;
    const next = draftName.trim();
    if (next.length > 0 && next !== playlist.name) renamePlaylist(playlist.id, next);
    else setDraftName(playlist.name);
  };

  const toggleEditing = () => {
    void Haptics.selectionAsync();
    if (editing) {
      commitName();
      Keyboard.dismiss();
    }
    setEditing((prev) => !prev);
  };

  if (!playlist) {
    return (
      <View style={[styles.missing, { backgroundColor: canvas }]}>
        <Stack.Screen options={{ title: '연결 세트', headerRight: () => null }} />
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          세트를 찾을 수 없어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => router.dismissTo('/')}
          style={({ pressed }) => [styles.missingBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.headerBtn, { color: colors.accent }]}>도감으로</Text>
        </Pressable>
      </View>
    );
  }

  const flow = items.map((x) => x.technique.ko).join(' → ');
  const first = items[0]?.technique;
  const canAdd = playlist.techniqueIds.length < MAX_PLAYLIST_ITEMS;

  const handlePlayAll = () => {
    if (!first) return;
    router.push({ pathname: '/technique/[id]', params: { id: first.id, playlistId: playlist.id } });
  };

  const handlePractice = () => {
    if (!first) return;
    router.push({ pathname: '/practice/[id]', params: { id: playlist.id } });
  };

  const handleAdd = () => {
    if (!canAdd) return;
    router.push({
      pathname: '/pick-technique',
      params: { mode: 'playlist', playlistId: playlist.id },
    });
  };

  const handleMove = (from: number, to: number) => {
    void Haptics.selectionAsync();
    moveTechniqueInPlaylist(playlist.id, from, to);
  };

  const handleRemove = (techniqueId: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    removeTechniqueFromPlaylist(playlist.id, techniqueId);
  };

  const handleDelete = () => {
    Alert.alert(`「${playlist.name}」 세트를 지울까요?`, '담긴 기술 정보는 그대로 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '세트 삭제',
        style: 'destructive',
        onPress: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setEditing(false);
          deletePlaylist(playlist.id);
          // 기술 화면의 세트 줄에서 들어왔어도 지운 세트 화면이 뒤로 가기에 남지 않게 홈까지 닫는다.
          router.dismissTo('/');
        },
      },
    ]);
  };

  const lastIndex = playlist.techniqueIds.length - 1;
  const lastTech = byId(playlist.techniqueIds[lastIndex] ?? '');
  const showSuggestions =
    !editing &&
    playlist.techniqueIds.length > 0 &&
    playlist.techniqueIds.length < MAX_PLAYLIST_ITEMS &&
    suggestions.length > 0;
  const allFromLast =
    lastTech !== undefined && suggestions.every((s) => s.fromTechniqueId === lastTech.id);
  const suggestionMeta =
    allFromLast && lastTech ? `${lastTech.ko}에서 이어지는 연결` : `${suggestions.length}개`;

  const handleAddSuggestion = (techniqueId: string) => {
    void Haptics.selectionAsync();
    addTechniqueToPlaylist(playlist.id, techniqueId);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: playlist.name,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editing ? '편집 완료' : '세트 편집'}
              hitSlop={10}
              onPress={toggleEditing}
            >
              <Text style={[styles.headerBtn, { color: colors.accent }]}>
                {editing ? '완료' : '편집'}
              </Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: canvas }}
        contentContainerStyle={[styles.scroll, { paddingBottom: hasNowPlaying ? 104 : 40 }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {/* 히어로: 연결 흐름 + 순서대로 보기 */}
        <View style={styles.hero}>
          {editing && (
            <View style={[styles.inputBox, { backgroundColor: colors.surfaceSecondary }]}>
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                onBlur={commitName}
                onSubmitEditing={commitName}
                maxLength={MAX_PLAYLIST_NAME_LENGTH}
                returnKeyType="done"
                placeholder="세트 이름"
                placeholderTextColor={colors.textTertiary}
                style={[styles.input, { color: colors.text }]}
                accessibilityLabel="세트 이름"
              />
            </View>
          )}
          {items.length > 0 ? (
            <Text
              style={[styles.flow, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              {flow}
            </Text>
          ) : (
            <Text
              style={[styles.flow, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              아직 담긴 기술이 없어요. 이어서 걸 기술을 순서대로 추가해 보세요.
            </Text>
          )}
          <Text style={[styles.count, { color: colors.textTertiary }]}>
            {items.length}개 기술
          </Text>

          <View style={styles.actionRow}>
            <ScalePressable
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityState={{ disabled: !first }}
              disabled={!first}
              onPress={handlePlayAll}
              style={[styles.actionFlex, { opacity: !first ? 0.4 : 1 }]}
              contentStyle={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            >
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="play" size={17} color={colors.onAccent} />
              </View>
              <Text
                style={[styles.primaryText, { color: colors.onAccent }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                순서대로 보기
              </Text>
            </ScalePressable>
            <ScalePressable
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityState={{ disabled: !first }}
              accessibilityHint="기술마다 연습과 휴식 시간을 재 줘요"
              disabled={!first}
              onPress={handlePractice}
              style={[styles.actionFlex, { opacity: !first ? 0.4 : 1 }]}
              contentStyle={[styles.primaryBtn, { backgroundColor: colors.surfaceSecondary }]}
            >
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="stopwatch-outline" size={18} color={colors.text} />
              </View>
              <Text
                style={[styles.primaryText, { color: colors.text }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                연습 타이머
              </Text>
            </ScalePressable>
          </View>

          <ScalePressable
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canAdd }}
            accessibilityLabel={canAdd ? '기술 추가' : `기술 추가, 최대 ${MAX_PLAYLIST_ITEMS}개까지`}
            disabled={!canAdd}
            onPress={handleAdd}
            style={{ opacity: !canAdd ? 0.45 : 1 }}
            contentStyle={[styles.secondaryBtn, { backgroundColor: colors.surfaceSecondary }]}
          >
            <Text style={[styles.secondaryText, { color: colors.text }]}>
              {canAdd ? '+ 기술 추가' : `최대 ${MAX_PLAYLIST_ITEMS}개까지 담을 수 있어요`}
            </Text>
          </ScalePressable>
        </View>

        {/* 순서 트랙 목록 */}
        <View style={styles.trackList}>
          {items.map(({ technique, index }) => (
            <View key={technique.id} style={styles.trackRowWrap}>
              <Pressable
                disabled={editing}
                accessibilityRole={editing ? undefined : 'button'}
                accessibilityLabel={`${index + 1}번째, ${technique.ko}, ${CATEGORY_LABEL[technique.category]}`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() =>
                  router.push({
                    pathname: '/technique/[id]',
                    params: { id: technique.id, playlistId: playlist.id },
                  })
                }
                style={({ pressed }) => [
                  styles.trackRow,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    opacity: pressed && !editing ? 0.76 : 1,
                  },
                ]}
              >
                <Text
                  style={[styles.trackNum, { color: colors.text }]}
                  maxFontSizeMultiplier={1.2}
                >
                  {String(index + 1).padStart(2, '0')}
                </Text>
                <TechniqueThumb technique={technique} width={72} height={45} />
                <View style={styles.trackBody}>
                  <Text
                    style={[styles.trackTitle, { color: colors.text }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.25}
                  >
                    {technique.ko}
                  </Text>
                  <Text
                    style={[styles.trackMeta, { color: colors.textSecondary }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {CATEGORY_LABEL[technique.category]}
                  </Text>
                </View>
                {!editing && (
                  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                  </View>
                )}
              </Pressable>
              {editing && (
                <View style={styles.editControls}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${technique.ko} 위로`}
                    accessibilityState={{ disabled: index === 0 }}
                    disabled={index === 0}
                    hitSlop={2}
                    onPress={() => handleMove(index, index - 1)}
                    style={({ pressed }) => [
                      styles.editBtn,
                      { opacity: index === 0 ? 0.3 : pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Ionicons
                      name="arrow-up"
                      size={18}
                      color={colors.accent}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${technique.ko} 아래로`}
                    accessibilityState={{ disabled: index === lastIndex }}
                    disabled={index === lastIndex}
                    hitSlop={2}
                    onPress={() => handleMove(index, index + 1)}
                    style={({ pressed }) => [
                      styles.editBtn,
                      { opacity: index === lastIndex ? 0.3 : pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Ionicons
                      name="arrow-down"
                      size={18}
                      color={colors.accent}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${technique.ko} 세트에서 빼기`}
                    hitSlop={2}
                    onPress={() => handleRemove(technique.id)}
                    style={({ pressed }) => [styles.editBtn, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={colors.danger}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    />
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </View>

        {showSuggestions && (
          <View style={styles.suggestSection}>
            <View style={styles.suggestHeader} accessibilityRole="header">
              <Text
                style={[styles.suggestTitle, { color: colors.text }]}
                maxFontSizeMultiplier={1.25}
              >
                이어서 걸기 좋은 기술
              </Text>
              <Text
                style={[styles.suggestMeta, { color: colors.textTertiary }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {suggestionMeta}
              </Text>
            </View>
            {suggestions.map((s) => {
              const tech = byId(s.techniqueId);
              if (!tech) return null;
              return (
                <View
                  key={s.techniqueId}
                  style={[styles.suggestCard, { backgroundColor: colors.surfaceSecondary }]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko}, ${s.how}`}
                    accessibilityHint="기술 화면에서 미리 봐요"
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() =>
                      router.push({ pathname: '/technique/[id]', params: { id: tech.id } })
                    }
                    style={({ pressed }) => [styles.suggestMain, { opacity: pressed ? 0.76 : 1 }]}
                  >
                    <TechniqueThumb technique={tech} width={56} height={36} radius={6} />
                    <View style={styles.suggestBody}>
                      <Text
                        style={[styles.suggestName, { color: colors.text }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.25}
                      >
                        {tech.ko}
                      </Text>
                      <Text
                        style={[styles.suggestHow, { color: colors.textSecondary }]}
                        numberOfLines={2}
                        lineBreakStrategyIOS="hangul-word"
                        maxFontSizeMultiplier={1.2}
                      >
                        {s.how}
                      </Text>
                    </View>
                  </Pressable>
                  <ScalePressable
                    scaleTo={0.93}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko} 세트에 담기`}
                    onPress={() => handleAddSuggestion(tech.id)}
                    contentStyle={[styles.suggestAddBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text
                      style={[styles.suggestAddText, { color: colors.onAccent }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      + 담기
                    </Text>
                  </ScalePressable>
                </View>
              );
            })}
          </View>
        )}

        {editing && (
          <Pressable
            accessibilityRole="button"
            onPress={handleDelete}
            style={({ pressed }) => [
              styles.deleteBtn,
              { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.76 : 1 },
            ]}
          >
            <Text style={[styles.deleteText, { color: colors.danger }]}>세트 삭제</Text>
          </Pressable>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingText: {
    fontSize: 15,
  },
  missingBtn: {
    marginTop: SPACE.md,
    minHeight: 44,
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  actionFlex: {
    flex: 1,
  },
  headerBtn: {
    fontSize: 16,
    fontWeight: '600',
  },
  scroll: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    gap: SPACE.xl,
  },
  hero: {
    gap: SPACE.sm,
  },
  flow: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
  count: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginBottom: SPACE.xs,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
    gap: 6,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: '600',
  },
  inputBox: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    justifyContent: 'center',
    marginBottom: SPACE.xs,
  },
  input: {
    fontSize: 17,
    fontWeight: '700',
    paddingVertical: 10,
  },
  trackList: {
    gap: 8,
  },
  trackRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trackRow: {
    flex: 1,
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
  editControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBtn: {
    minWidth: 40,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestSection: {
    gap: 8,
  },
  suggestHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    marginBottom: 2,
  },
  suggestTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  suggestMeta: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACE.md,
    borderRadius: 16,
    borderCurve: 'continuous',
    gap: SPACE.sm,
  },
  suggestMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  suggestBody: {
    flex: 1,
    gap: 2,
  },
  suggestName: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  suggestHow: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  suggestAddBtn: {
    minHeight: 36,
    minWidth: 64,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestAddText: {
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
