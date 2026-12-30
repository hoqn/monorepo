import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { TECHNIQUES, byId } from '@/data/techniques';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { searchAll } from '@/lib/unified-search';
import {
  FUNDAMENTAL_SHORT_LABEL,
  MAX_DAY_NOTE_LENGTH,
  MAX_LOG_TECHNIQUES,
  formatDateHeading,
  isValidDateKey,
  toDateKey,
} from '@/lib/training-logs';
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';
import type { Technique } from '@/types';

const QUICK_PICK_MAX = 8;
const QUICK_RECENT_MAX = 6;
const FUNDAMENTAL_ORDER = ['ukemi', 'reiho', 'basic-movements'] as const;

const HIDDEN_FROM_A11Y = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/**
 * 그날 도장 기록 모달 (presentation: 'modal', 네이티브 헤더 `취소` · 날짜 · `저장`).
 * 배운 기술·기초 태그만 누르면 끝. 한 줄 메모는 접혀 있다가 원할 때만 연다.
 * 태그 0개로 저장하면 출석만 남는다.
 */
export default function LogDayScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const colors = useThemeColors();
  const { loaded, logByDate, saveTrainingLog, deleteTrainingLog, recentIds, playlists } =
    usePreferences();

  const todayKey = toDateKey(new Date());
  const dateKey =
    typeof date === 'string' && isValidDateKey(date) && date <= todayKey ? date : todayKey;
  const existing = logByDate(dateKey);

  const [techIds, setTechIds] = useState<string[]>(() => existing?.techniqueIds ?? []);
  const [fundIds, setFundIds] = useState<string[]>(() => existing?.fundamentalIds ?? []);
  const [query, setQuery] = useState('');
  const [dayNote, setDayNote] = useState<string>(() => existing?.note ?? '');
  const [noteOpen, setNoteOpen] = useState(() => Boolean(existing?.note));
  /** 직접 눌러 연 경우에만 바로 입력 (저장된 메모로 열린 경우에는 키보드를 올리지 않는다) */
  const noteInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focusNoteNonce, setFocusNoteNonce] = useState(0);
  useEffect(() => {
    if (focusNoteNonce === 0) return;
    // FlatList 머리글 안에서는 autoFocus가 먹지 않아, 그려진 다음 프레임에 직접 포커스한다.
    const frame = requestAnimationFrame(() => noteInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focusNoteNonce]);
  const touchedRef = useRef(false);

  // 저장소 복원 전에 열렸다면, 복원된 기록을 한 번만 채운다 (사용자가 이미 눌렀으면 건드리지 않음).
  useEffect(() => {
    if (!loaded || touchedRef.current) return;
    const log = logByDate(dateKey);
    setTechIds(log?.techniqueIds ?? []);
    setFundIds(log?.fundamentalIds ?? []);
    setDayNote(log?.note ?? '');
    if (log?.note) setNoteOpen(true);
  }, [loaded, dateKey, logByDate]);

  const changeDayNote = useCallback((text: string) => {
    touchedRef.current = true;
    setDayNote(text);
  }, []);

  const openNote = useCallback(() => {
    touchedRef.current = true;
    setNoteOpen(true);
    setFocusNoteNonce((n) => n + 1);
  }, []);

  const quickPicks = useMemo(() => {
    const ids: string[] = [];
    const push = (id: string) => {
      if (ids.length >= QUICK_PICK_MAX || ids.includes(id) || !byId(id)) return;
      ids.push(id);
    };
    for (const id of recentIds.slice(0, QUICK_RECENT_MAX)) push(id);
    for (const p of playlists) for (const id of p.techniqueIds) push(id);
    return ids.map(byId).filter((t): t is Technique => t !== undefined);
  }, [recentIds, playlists]);

  const trimmed = query.trim();
  const listData = useMemo(() => {
    if (!trimmed) return TECHNIQUES;
    const r = searchAll(trimmed);
    return r.techniques.length > 0 ? r.techniques : r.similar;
  }, [trimmed]);

  const toggleTech = useCallback(
    (id: string) => {
      touchedRef.current = true;
      if (techIds.includes(id)) {
        void Haptics.selectionAsync();
        setTechIds((prev) => prev.filter((x) => x !== id));
        return;
      }
      if (techIds.length >= MAX_LOG_TECHNIQUES) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      void Haptics.selectionAsync();
      setTechIds((prev) =>
        prev.includes(id) || prev.length >= MAX_LOG_TECHNIQUES ? prev : [...prev, id],
      );
    },
    [techIds],
  );

  const toggleFund = useCallback((id: string) => {
    touchedRef.current = true;
    void Haptics.selectionAsync();
    setFundIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const close = () => {
    if (router.canGoBack()) router.back();
  };

  const save = () => {
    saveTrainingLog(dateKey, techIds, fundIds, dayNote);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    close();
  };

  // 되돌릴 수 없는 삭제: 경고 진동 뒤 확인창 (지운 뒤에는 진동 없음)
  const confirmDelete = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(`${formatDateHeading(dateKey)} 기록을 지울까요?`, '태그·메모와 출석 표시가 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          deleteTrainingLog(dateKey);
          close();
        },
      },
    ]);
  };

  const selectedTechniques = techIds.map(byId).filter((t): t is Technique => t !== undefined);
  const selectedCount = selectedTechniques.length + fundIds.length;

  // 태그를 새로 고르면 고른 칩 줄 끝으로 따라가, 4번째 이후 칩도 바로 보이게 한다.
  const reducedMotion = useReducedMotion();
  const selectedScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const prevSelectedCountRef = useRef(selectedCount);
  useEffect(() => {
    if (selectedCount > prevSelectedCountRef.current) {
      const frame = requestAnimationFrame(() =>
        selectedScrollRef.current?.scrollToEnd({ animated: !reducedMotion }),
      );
      prevSelectedCountRef.current = selectedCount;
      return () => cancelAnimationFrame(frame);
    }
    prevSelectedCountRef.current = selectedCount;
    return undefined;
  }, [selectedCount, reducedMotion]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Technique>) => {
      const on = techIds.includes(item.id);
      return (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on }}
          accessibilityLabel={item.ko}
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => toggleTech(item.id)}
          style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text
            style={[styles.rowName, { color: colors.ink }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {item.ko}
          </Text>
          <Ionicons
            name={on ? 'checkmark-circle' : 'ellipse-outline'}
            size={22}
            color={on ? colors.ink : colors.t2}
            {...HIDDEN_FROM_A11Y}
          />
        </Pressable>
      );
    },
    [techIds, toggleTech, colors],
  );

  const pill = (key: string, label: string, on: boolean, onPress: () => void) => (
    <ScalePressable
      key={key}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      contentStyle={[
        styles.pill,
        { backgroundColor: on ? colors.ink : colors.fill },
      ]}
    >
      <Text
        style={[styles.pillText, { color: on ? colors.bg : colors.ink }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
    </ScalePressable>
  );

  const listHeader = (
    <View style={styles.listHeader}>
      {!trimmed && quickPicks.length > 0 && (
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.t2 }]}>빠른 선택</Text>
          <View style={styles.pillWrap}>
            {quickPicks.map((t) =>
              pill(t.id, t.ko, techIds.includes(t.id), () => toggleTech(t.id)),
            )}
          </View>
        </View>
      )}
      {!trimmed && (
        <View style={styles.section}>
          <Text style={[styles.overline, { color: colors.t2 }]}>기초</Text>
          <View style={styles.pillWrap}>
            {FUNDAMENTAL_ORDER.map((fid) =>
              pill(fid, FUNDAMENTAL_SHORT_LABEL[fid], fundIds.includes(fid), () => toggleFund(fid)),
            )}
          </View>
        </View>
      )}
      {!trimmed &&
        (noteOpen ? (
          <View style={styles.section}>
            <View style={styles.noteHeader}>
              <Text style={[styles.overline, { color: colors.t2 }]}>한 줄 메모</Text>
              <Text
                style={[styles.countText, { color: colors.t2 }]}
                accessibilityLabel={`${Array.from(dayNote).length}자, 최대 ${MAX_DAY_NOTE_LENGTH}자`}
                maxFontSizeMultiplier={1.2}
              >
                {`${Array.from(dayNote).length}/${MAX_DAY_NOTE_LENGTH}`}
              </Text>
            </View>
            <TextInput
              ref={noteInputRef}
              value={dayNote}
              onChangeText={changeDayNote}
              placeholder="예: 스파링 5판, 오른쪽 잡기 집중"
              placeholderTextColor={colors.t2}
              style={[styles.noteInput, { backgroundColor: colors.fill, color: colors.ink }]}
              maxLength={MAX_DAY_NOTE_LENGTH}
              returnKeyType="done"
              submitBehavior="blurAndSubmit"
              autoCorrect={false}
              maxFontSizeMultiplier={1.4}
              accessibilityLabel="한 줄 메모"
            />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="한 줄 메모 추가"
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={openNote}
            style={({ pressed }) => [styles.addNoteBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="add" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
            <Text style={[styles.addNoteText, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
              한 줄 메모 추가
            </Text>
          </Pressable>
        ))}
      <Text style={[styles.overline, styles.listTitle, { color: colors.t2 }]}>
        {trimmed ? `찾은 기술 ${listData.length}` : '전체 기술'}
      </Text>
    </View>
  );

  const listFooter = (
    <View style={styles.footer}>
      {trimmed && listData.length === 0 && (
        <Text style={[styles.emptyText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
          「{trimmed}」에 맞는 기술이 없어요
        </Text>
      )}
      {existing && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이날 기록 지우기"
          accessibilityHint="확인창이 열려요"
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={confirmDelete}
          style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          {/* 삭제는 빨강이 아니다 (빨강은 안전 안내에만) */}
          <Text style={[styles.deleteText, { color: colors.t2 }]}>이날 기록 지우기</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          title: formatDateHeading(dateKey),
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="취소"
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={close}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={[styles.headerBtnText, { color: colors.ink }]}>취소</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectedCount === 0 ? '출석으로 저장' : `태그 ${selectedCount}개 저장`}
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={save}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <Text style={[styles.headerBtnText, styles.headerSaveText, { color: colors.ink }]}>
                저장
              </Text>
            </Pressable>
          ),
        }}
      />

      {/* 거르기 (선택 사항) */}
      <View style={[styles.searchBox, { backgroundColor: colors.fill }]}>
        <Ionicons name="search" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="기술 이름 · 초성으로 찾기"
          placeholderTextColor={colors.t2}
          style={[styles.searchInput, { color: colors.ink }]}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          clearButtonMode="never"
          accessibilityLabel="기술 찾기"
        />
        {query.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기"
            onPress={() => setQuery('')}
            style={styles.clearBtn}
          >
            <Ionicons name="close-circle" size={18} color={colors.t2} {...HIDDEN_FROM_A11Y} />
          </Pressable>
        )}
      </View>

      {/* 고른 태그: 높이 44 고정 슬롯. 첫 태그를 골라도 아래 칩이 밀리지 않는다. */}
      <View style={styles.selectedBar}>
        {selectedCount === 0 ? (
          <Text
            style={[styles.selectedHint, { color: colors.t2 }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            출석만 저장하거나 배운 기술을 골라 주세요
          </Text>
        ) : (
          <>
            <ScrollView
              ref={selectedScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.selectedScroll}
              style={styles.selectedScrollView}
              keyboardShouldPersistTaps="handled"
            >
              {selectedTechniques.map((t) => (
                <ScalePressable
                  key={t.id}
                  hitSlop={{ top: 6, bottom: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.ko} 빼기`}
                  onPress={() => toggleTech(t.id)}
                  contentStyle={[styles.selChip, { backgroundColor: colors.fill }]}
                >
                  <Text style={[styles.selChipText, { color: colors.ink }]} numberOfLines={1}>
                    {t.ko}
                  </Text>
                  <Ionicons name="close" size={13} color={colors.t2} {...HIDDEN_FROM_A11Y} />
                </ScalePressable>
              ))}
              {fundIds.map((fid) => (
                <ScalePressable
                  key={fid}
                  hitSlop={{ top: 6, bottom: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={`${FUNDAMENTAL_SHORT_LABEL[fid] ?? fid} 빼기`}
                  onPress={() => toggleFund(fid)}
                  contentStyle={[styles.selChip, { backgroundColor: colors.fill }]}
                >
                  <Text style={[styles.selChipText, { color: colors.ink }]} numberOfLines={1}>
                    {FUNDAMENTAL_SHORT_LABEL[fid] ?? fid}
                  </Text>
                  <Ionicons name="close" size={13} color={colors.t2} {...HIDDEN_FROM_A11Y} />
                </ScalePressable>
              ))}
            </ScrollView>
            <Text
              style={[styles.countText, { color: colors.t2 }]}
              accessibilityLabel={`기술 ${techIds.length}개, 최대 ${MAX_LOG_TECHNIQUES}개`}
              maxFontSizeMultiplier={1.2}
            >
              {`${techIds.length}/${MAX_LOG_TECHNIQUES}`}
            </Text>
          </>
        )}
      </View>


      <FlatList
        style={{ flex: 1 }}
        data={listData}
        keyExtractor={(t) => t.id}
        renderItem={renderItem}
        extraData={techIds}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={14}
        windowSize={7}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingTop: SPACE.sm,
  },
  headerBtnText: {
    ...TYPE.body,
  },
  headerSaveText: {
    fontWeight: '600',
  },
  selectedBar: {
    height: TAP_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: PAGE_MARGIN,
    gap: SPACE.sm,
  },
  selectedHint: {
    ...TYPE.small,
    flex: 1,
    paddingLeft: PAGE_MARGIN,
  },
  selectedScrollView: {
    flex: 1,
    flexGrow: 1,
  },
  selectedScroll: {
    paddingLeft: PAGE_MARGIN,
    gap: SPACE.sm,
  },
  selChip: {
    minHeight: 32,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  selChipText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  countText: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  searchBox: {
    minHeight: TAP_MIN,
    marginHorizontal: PAGE_MARGIN,
    marginTop: SPACE.md,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xs,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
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
  listHeader: {
    gap: SPACE.xl,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.xs,
  },
  section: {
    gap: SPACE.sm,
    paddingHorizontal: PAGE_MARGIN,
  },
  overline: {
    ...TYPE.small,
    fontWeight: '600',
  },
  listTitle: {
    paddingHorizontal: PAGE_MARGIN,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  noteInput: {
    ...TYPE.body,
    // 고정 줄 높이는 글자 배율을 따라가지 않아 한 줄 입력칸에서 글자가 아래로 밀린다
    lineHeight: undefined,
    minHeight: TAP_MIN,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.photo,
  },
  addNoteBtn: {
    minHeight: TAP_MIN,
    marginTop: -SPACE.sm,
    marginBottom: -SPACE.sm,
    paddingHorizontal: PAGE_MARGIN,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: SPACE.xs,
  },
  addNoteText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  pill: {
    minHeight: TAP_MIN,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  pillText: {
    ...TYPE.small,
    fontWeight: '600',
  },
  row: {
    minHeight: 48,
    paddingHorizontal: PAGE_MARGIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  rowName: {
    ...TYPE.body,
    fontWeight: '600',
    flex: 1,
  },
  footer: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.lg,
    paddingBottom: 48,
    gap: SPACE.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...TYPE.body,
    textAlign: 'center',
  },
  deleteBtn: {
    minHeight: TAP_MIN,
    justifyContent: 'center',
    paddingHorizontal: SPACE.lg,
  },
  deleteText: {
    ...TYPE.body,
    fontWeight: '600',
  },
});
