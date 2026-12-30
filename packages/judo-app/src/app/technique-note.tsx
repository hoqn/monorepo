import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { byId } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { usePreferences } from '@/context/PreferencesContext';
import {
  MAX_NOTE_FOCUS_LENGTH,
  MAX_NOTE_MEMO_LENGTH,
  normalizeFocus,
  normalizeMemo,
} from '@/lib/technique-notes';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/** 입력칸 글자 배율 상한 (큰 글자에서도 한 줄 칸 안에 글자가 들어가게) */
const INPUT_MAX_FONT_SCALE = 1.4;

/**
 * 기술별 내 메모 모달 (presentation: 'modal', 네이티브 헤더 `취소` · 제목 · `저장`).
 * 한 줄 집중 포인트와 짧은 수련 메모. 기기 안에만 저장한다.
 * 메모는 수련 기록이 아니라 생각을 적는 곳이라 청색을 쓰지 않는다. 지우기도 빨강이 아니다.
 */
export default function TechniqueNoteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useThemeColors();
  const { loaded, noteForTechnique, saveTechniqueNote, deleteTechniqueNote } = usePreferences();

  const technique = id ? byId(id) : undefined;
  const guide = id ? guideFor(id) : undefined;
  const existing = technique ? noteForTechnique(technique.id) : undefined;

  const [focus, setFocus] = useState(() => existing?.focus ?? '');
  const [memo, setMemo] = useState(() => existing?.memo ?? '');
  const touchedRef = useRef(false);

  // 저장소 복원 전에 열렸다면, 복원된 메모를 한 번만 채운다 (이미 고쳤으면 건드리지 않음).
  useEffect(() => {
    if (!loaded || touchedRef.current || !technique) return;
    const note = noteForTechnique(technique.id);
    setFocus(note?.focus ?? '');
    setMemo(note?.memo ?? '');
  }, [loaded, technique, noteForTechnique]);

  const close = () => {
    if (router.canGoBack()) router.back();
  };

  const changeFocus = (text: string) => {
    touchedRef.current = true;
    setFocus(text);
  };
  const changeMemo = (text: string) => {
    touchedRef.current = true;
    setMemo(text);
  };

  const save = () => {
    if (!technique) return close();
    saveTechniqueNote(technique.id, focus, memo);
    if (normalizeFocus(focus) || normalizeMemo(memo)) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    close();
  };

  // 되돌릴 수 없는 삭제: 경고 진동 뒤 확인창 (지운 뒤에는 진동 없음)
  const confirmDelete = () => {
    if (!technique) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(`${technique.ko} 메모를 지울까요?`, '집중 포인트와 수련 메모가 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          deleteTechniqueNote(technique.id);
          close();
        },
      },
    ]);
  };

  const headerButton = (label: string, onPress: () => void, bold = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <Text style={[styles.headerBtnText, bold && styles.headerSaveText, { color: colors.ink }]}>
        {label}
      </Text>
    </Pressable>
  );

  if (!technique) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: '기술 메모', headerLeft: () => headerButton('닫기', close) }} />
        <Text style={[styles.bodyText, { color: colors.t2 }]}>기술을 찾을 수 없어요</Text>
      </View>
    );
  }

  const focusLen = Array.from(focus).length;
  const memoLen = Array.from(memo).length;
  const questions = guide?.askInstructor ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          title: `${technique.ko} 메모`,
          headerLeft: () => headerButton('취소', close),
          headerRight: () => headerButton('저장', save, true),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
              집중 포인트
            </Text>
            <Text
              style={[styles.counter, { color: colors.t2 }]}
              accessibilityLabel={`${focusLen}자, 최대 ${MAX_NOTE_FOCUS_LENGTH}자`}
              maxFontSizeMultiplier={1.4}
            >
              {`${focusLen}/${MAX_NOTE_FOCUS_LENGTH}`}
            </Text>
          </View>
          <TextInput
            value={focus}
            onChangeText={changeFocus}
            placeholder="한 줄로 기억할 감각 (예: 소매 먼저 당기기)"
            placeholderTextColor={colors.t2}
            style={[styles.input, { backgroundColor: colors.fill, color: colors.ink }]}
            maxLength={MAX_NOTE_FOCUS_LENGTH}
            returnKeyType="next"
            submitBehavior="blurAndSubmit"
            autoCorrect={false}
            maxFontSizeMultiplier={INPUT_MAX_FONT_SCALE}
            accessibilityLabel="집중 포인트"
          />
        </View>

        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.t2 }]} maxFontSizeMultiplier={1.4}>
              수련 메모
            </Text>
            <Text
              style={[styles.counter, { color: colors.t2 }]}
              accessibilityLabel={`${memoLen}자, 최대 ${MAX_NOTE_MEMO_LENGTH}자`}
              maxFontSizeMultiplier={1.4}
            >
              {`${memoLen}/${MAX_NOTE_MEMO_LENGTH}`}
            </Text>
          </View>
          <TextInput
            // 여러 줄 입력칸은 iOS에서 테마가 바뀌어도 이미 쓴 글자 색을 바꾸지 않는다: 테마마다 다시 그린다.
            key={colors.isDark ? 'memo-dark' : 'memo-light'}
            value={memo}
            onChangeText={changeMemo}
            placeholder="도장에서 들은 말이나 내 몸에 맞는 포인트를 적어 두세요"
            placeholderTextColor={colors.t2}
            style={[styles.input, styles.memoInput, { backgroundColor: colors.fill, color: colors.ink }]}
            maxLength={MAX_NOTE_MEMO_LENGTH}
            multiline
            textAlignVertical="top"
            scrollEnabled={false}
            maxFontSizeMultiplier={INPUT_MAX_FONT_SCALE}
            accessibilityLabel="수련 메모"
          />
        </View>

        {questions.length > 0 && (
          <View style={styles.reference}>
            <Text
              style={[styles.label, { color: colors.t2 }]}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.4}
            >
              도장에서 확인해 볼 질문
            </Text>
            {questions.map((q, i) => (
              <Text
                key={`${i}-${q}`}
                style={[styles.bodyText, { color: colors.t2 }]}
                lineBreakStrategyIOS="hangul-word"
              >
                {`• ${q}`}
              </Text>
            ))}
          </View>
        )}

        {existing && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="메모 지우기"
            accessibilityHint="확인창이 열려요"
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={confirmDelete}
            style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            {/* 삭제는 빨강이 아니다 (빨강은 안전 안내에만) */}
            <Text style={[styles.deleteText, { color: colors.t2 }]}>메모 지우기</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.lg,
    paddingBottom: 48,
    gap: SPACE.xl,
  },
  headerBtnText: {
    ...TYPE.body,
  },
  headerSaveText: {
    fontWeight: '600',
  },
  field: {
    gap: SPACE.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  label: {
    ...TYPE.small,
    fontWeight: '600',
    flexShrink: 1,
  },
  counter: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  input: {
    ...TYPE.body,
    // 고정 줄 높이는 글자 배율을 따라가지 않아 한 줄 입력칸에서 글자가 아래로 밀린다
    lineHeight: undefined,
    minHeight: TAP_MIN,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.photo,
  },
  memoInput: {
    // 여러 줄 메모는 본문 줄 높이를 지켜 읽기 편하게 (한 줄 칸만 줄 높이를 뺀다)
    lineHeight: TYPE.body.lineHeight,
    minHeight: 112,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.md,
  },
  reference: {
    gap: SPACE.xs,
    paddingTop: SPACE.xs,
  },
  bodyText: {
    ...TYPE.body,
  },
  deleteBtn: {
    minHeight: TAP_MIN,
    justifyContent: 'center',
    alignSelf: 'center',
    paddingHorizontal: SPACE.lg,
  },
  deleteText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
