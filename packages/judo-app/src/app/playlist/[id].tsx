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
import { DraggableComboList } from '@/components/DraggableComboList';
import { MAX_PLAYLIST_ITEMS, MAX_PLAYLIST_NAME_LENGTH } from '@/lib/storage';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { suggestNextForPlaylist } from '@/lib/combo-suggestions';
import { DISABLED_OPACITY, PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import type { Technique } from '@/types';

export default function PlaylistDetailScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const headerBackTitle = from === 'log' ? '기록' : '도감';
  const colors = useThemeColors();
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
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!editing && playlist) setDraftName(playlist.name);
  }, [editing, playlist]);

  // 편집을 끝내면 끌기 상태가 남아 스크롤이 잠기지 않게 한다.
  useEffect(() => {
    if (!editing) setDragging(false);
  }, [editing]);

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
    if (editing) {
      commitName();
      Keyboard.dismiss();
    }
    setEditing((prev) => !prev);
  };

  if (!playlist) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: '연결 세트', headerBackTitle, headerRight: () => null }} />
        <Text style={[styles.missingText, { color: colors.t2 }]}>
          세트를 찾을 수 없어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo('/')}
          style={({ pressed }) => [styles.missingBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.headerBtn, { color: colors.ink }]}>도감으로</Text>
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

  const handleAdd = () => {
    if (!canAdd) return;
    router.push({
      pathname: '/pick-technique',
      params: { mode: 'playlist', playlistId: playlist.id },
    });
  };

  // 햅틱은 DraggableComboList가 잡기·칸 넘기·VoiceOver 이동마다 직접 낸다.
  const handleMove = (from: number, to: number) => {
    moveTechniqueInPlaylist(playlist.id, from, to);
  };

  // 빼기는 편집 중 바로 보이는 되돌릴 수 있는 변화라 햅틱을 내지 않는다 (v3 햅틱 규칙)
  const handleRemove = (techniqueId: string) => {
    removeTechniqueFromPlaylist(playlist.id, techniqueId);
  };

  // 되돌릴 수 없는 삭제: 경고 진동을 먼저 주고 확인창으로 묻는다. 지운 뒤에는 성공 진동을 내지 않는다.
  const handleDelete = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(`「${playlist.name}」 세트를 지울까요?`, '담긴 기술 정보는 그대로 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '세트 삭제',
        style: 'destructive',
        onPress: () => {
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

  // 공유 모달: 카드 미리보기 + 이미지로 공유 / 링크만 공유 (평범한 화면 이동이라 햅틱 없음)
  const handleShare = () => {
    router.push({ pathname: '/share-set', params: { id: playlist.id } });
  };

  // 담기는 목록에 바로 보이므로 햅틱 없음 (세 가지 뜻 밖)
  const handleAddSuggestion = (techniqueId: string) => {
    addTechniqueToPlaylist(playlist.id, techniqueId);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerBackTitle,
          headerRight: () => (
            <View style={styles.headerActions}>
              {!editing && items.length > 0 && (
                <ScalePressable
                  accessibilityRole="button"
                  accessibilityLabel="연결 세트 공유"
                  onPress={handleShare}
                  contentStyle={styles.headerIconBtn}
                >
                  <Ionicons
                    name="share-outline"
                    size={22}
                    color={colors.ink}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                  />
                </ScalePressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={editing ? '편집 완료' : '세트 편집'}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={toggleEditing}
                style={({ pressed }) => [styles.headerTextBtn, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.headerBtn, { color: colors.ink }]}>{editing ? '완료' : '편집'}</Text>
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={[styles.scroll, { paddingBottom: hasNowPlaying ? 104 : 40 }]}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        scrollEnabled={!dragging}
      >
        {/* 제목 · 연결 흐름 · 두 버튼 */}
        <View style={styles.hero}>
          {editing ? (
            <View style={[styles.inputBox, { backgroundColor: colors.fill }]}>
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                onBlur={commitName}
                onSubmitEditing={commitName}
                maxLength={MAX_PLAYLIST_NAME_LENGTH}
                returnKeyType="done"
                placeholder="세트 이름"
                placeholderTextColor={colors.t2}
                style={[styles.input, { color: colors.ink }]}
                accessibilityLabel="세트 이름"
              />
            </View>
          ) : (
            <Text style={[styles.title, { color: colors.ink }]} accessibilityRole="header">
              {playlist.name}
            </Text>
          )}
          <View style={styles.flowBlock}>
            <Text style={[styles.flow, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
              {items.length > 0 ? flow : '아직 담긴 기술이 없어요. 이어서 걸 기술을 순서대로 추가해 보세요.'}
            </Text>
            <Text style={[styles.count, { color: colors.t2 }]}>{items.length}개 기술</Text>
          </View>

          <View style={styles.btnRow}>
            <ScalePressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !first }}
              disabled={!first}
              onPress={handlePlayAll}
              style={{ opacity: !first ? DISABLED_OPACITY : 1 }}
              contentStyle={[styles.pillBtn, { backgroundColor: colors.ink }]}
            >
              <Ionicons
                name="play"
                size={16}
                color={colors.bg}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text style={[styles.pillText, { color: colors.bg }]}>순서대로 보기</Text>
            </ScalePressable>

            <ScalePressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canAdd }}
              accessibilityLabel={canAdd ? '기술 추가' : `기술 추가, 최대 ${MAX_PLAYLIST_ITEMS}개까지`}
              disabled={!canAdd}
              onPress={handleAdd}
              style={{ opacity: !canAdd ? DISABLED_OPACITY : 1 }}
              contentStyle={[styles.pillBtn, { backgroundColor: colors.fill }]}
            >
              <Ionicons
                name="add"
                size={18}
                color={colors.ink}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text style={[styles.pillText, { color: colors.ink }]}>기술 추가</Text>
            </ScalePressable>
          </View>
          {!canAdd && (
            <Text style={[styles.count, { color: colors.t2 }]}>
              최대 {MAX_PLAYLIST_ITEMS}개까지 담을 수 있어요
            </Text>
          )}
        </View>

        {/* 순서 목록 (편집 중에는 ≡ 손잡이로 끌어 순서 바꾸기) */}
        {editing ? (
          <View style={styles.editList}>
            <DraggableComboList
              items={items}
              onReorder={handleMove}
              onRemove={handleRemove}
              onDragStateChange={setDragging}
            />
          </View>
        ) : (
          <View style={styles.trackList}>
            {items.map(({ technique, index }) => (
              <Pressable
                key={technique.id}
                accessibilityRole="button"
                accessibilityLabel={`${index + 1}번째, ${technique.ko}, ${CATEGORY_LABEL[technique.category]}`}
                pressRetentionOffset={PRESS_RETENTION_OFFSET}
                onPress={() =>
                  router.push({
                    pathname: '/technique/[id]',
                    params: { id: technique.id, playlistId: playlist.id },
                  })
                }
                style={({ pressed }) => [styles.trackRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.trackNum, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
                  {index + 1}
                </Text>
                <TechniqueThumb technique={technique} width={104} height={66} />
                <View style={styles.trackBody}>
                  <Text style={[styles.trackTitle, { color: colors.ink }]} numberOfLines={2}>
                    {technique.ko}
                  </Text>
                  <Text style={[styles.trackMeta, { color: colors.t2 }]} numberOfLines={1}>
                    {CATEGORY_LABEL[technique.category]}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.t2}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            ))}
          </View>
        )}

        {showSuggestions && (
          <View style={styles.suggestSection}>
            <View style={styles.suggestHeader} accessibilityRole="header">
              <Text style={[styles.suggestTitle, { color: colors.ink }]}>이어서 걸기 좋은 기술</Text>
              <Text style={[styles.suggestMeta, { color: colors.t2 }]}>{suggestionMeta}</Text>
            </View>
            {suggestions.map((sg) => {
              const tech = byId(sg.techniqueId);
              if (!tech) return null;
              return (
                <View key={sg.techniqueId} style={styles.suggestRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko}, ${sg.how}`}
                    accessibilityHint="기술 화면에서 미리 봐요"
                    pressRetentionOffset={PRESS_RETENTION_OFFSET}
                    onPress={() => router.push({ pathname: '/technique/[id]', params: { id: tech.id } })}
                    style={({ pressed }) => [styles.suggestMain, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <TechniqueThumb technique={tech} width={88} height={56} />
                    <View style={styles.suggestBody}>
                      <Text style={[styles.suggestName, { color: colors.ink }]} numberOfLines={2}>
                        {tech.ko}
                      </Text>
                      <Text
                        style={[styles.suggestHow, { color: colors.t2 }]}
                        numberOfLines={3}
                        lineBreakStrategyIOS="hangul-word"
                      >
                        {sg.how}
                      </Text>
                    </View>
                  </Pressable>
                  <ScalePressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tech.ko} 세트에 담기`}
                    onPress={() => handleAddSuggestion(tech.id)}
                    contentStyle={[styles.suggestAddBtn, { backgroundColor: colors.fill }]}
                  >
                    <Text style={[styles.suggestAddText, { color: colors.ink }]} numberOfLines={1}>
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
            accessibilityHint="확인창이 열려요"
            onPress={handleDelete}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            {/* 삭제는 빨강이 아니다 (빨강은 안전 안내에만): 평범한 보조색 글자 */}
            <Text style={[styles.deleteText, { color: colors.t2 }]}>세트 삭제</Text>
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
    paddingHorizontal: PAGE_MARGIN,
  },
  missingText: {
    ...TYPE.body,
  },
  missingBtn: {
    marginTop: SPACE.md,
    minHeight: TAP_MIN,
    justifyContent: 'center',
  },
  headerBtn: {
    ...TYPE.body,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    // iOS 26 헤더 유리 알약 안에서 양옆 여백이 고르게 보이도록
    paddingHorizontal: 2,
  },
  headerIconBtn: {
    width: TAP_MIN,
    height: TAP_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextBtn: {
    minWidth: TAP_MIN,
    minHeight: TAP_MIN,
    paddingHorizontal: SPACE.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingTop: SPACE.sm,
    gap: SPACE.xxl,
  },
  hero: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.md,
  },
  title: {
    ...TYPE.title,
  },
  flowBlock: {
    gap: 2,
  },
  flow: {
    ...TYPE.body,
  },
  count: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    marginTop: SPACE.sm,
  },
  pillBtn: {
    minHeight: TAP_MIN,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.sm,
    gap: SPACE.sm,
  },
  pillText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  inputBox: {
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.xl,
    justifyContent: 'center',
  },
  input: {
    ...TYPE.head,
    paddingVertical: SPACE.sm,
  },
  editList: {
    paddingLeft: PAGE_MARGIN - SPACE.md,
    paddingRight: PAGE_MARGIN - SPACE.md,
  },
  trackList: {
    paddingHorizontal: PAGE_MARGIN - SPACE.xs,
    gap: SPACE.xs,
  },
  trackRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.xs,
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
  suggestSection: {
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.md,
  },
  suggestHeader: {
    gap: 2,
  },
  suggestTitle: {
    ...TYPE.head,
  },
  suggestMeta: {
    ...TYPE.small,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  suggestMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: TAP_MIN,
  },
  suggestBody: {
    flex: 1,
    gap: 2,
  },
  suggestName: {
    ...TYPE.body,
    fontWeight: '600',
  },
  suggestHow: {
    ...TYPE.small,
  },
  suggestAddBtn: {
    minHeight: TAP_MIN,
    minWidth: TAP_MIN + 20,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestAddText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  deleteBtn: {
    alignSelf: 'flex-start',
    minHeight: TAP_MIN,
    marginHorizontal: PAGE_MARGIN,
    justifyContent: 'center',
  },
  deleteText: {
    ...TYPE.body,
    fontWeight: '600',
  },
});
