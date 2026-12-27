import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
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
import { byId } from '@/data/techniques';
import { formatVideoTime, youtubeThumbnailUrl } from '@/data/video-scenes';
import {
  MAX_CLIP_NOTE_LENGTH,
  MAX_CLIP_TITLE_LENGTH,
  MAX_PERSONAL_CLIPS,
} from '@/lib/storage';
import { parseStartTimeInput, parseYoutubeUrl } from '@/lib/youtube-url';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

export default function ClipModalScreen() {
  const { techniqueId } = useLocalSearchParams<{ techniqueId?: string }>();
  const colors = useThemeColors();
  const canvas = colors.isDark ? colors.bg : colors.surface;
  const { personalById, addPersonalClip } = usePreferences();

  const technique = techniqueId ? byId(techniqueId) : undefined;
  const existingCount = techniqueId ? (personalById(techniqueId)?.clips?.length ?? 0) : 0;
  const isAtLimit = existingCount >= MAX_PERSONAL_CLIPS;

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [startInput, setStartInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [thumbErr, setThumbErr] = useState(false);
  const lastAutoFilledRef = useRef<string | null>(null);
  const titleInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const startInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const noteInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const parsed = useMemo(() => parseYoutubeUrl(urlInput), [urlInput]);

  useEffect(() => {
    setThumbErr(false);
    if (!parsed) {
      lastAutoFilledRef.current = null;
      return;
    }
    const key = `${parsed.videoId}@${parsed.startSec}`;
    if (lastAutoFilledRef.current !== key) {
      lastAutoFilledRef.current = key;
      if (parsed.startSec > 0) {
        setStartInput(formatVideoTime(parsed.startSec).replace(/\.0$/, ''));
      }
    }
  }, [parsed]);

  const trimmedStart = startInput.trim();
  const parsedStart = useMemo(() => {
    if (trimmedStart.length === 0) return parsed?.startSec ?? 0;
    return parseStartTimeInput(trimmedStart);
  }, [trimmedStart, parsed?.startSec]);

  const urlError =
    urlInput.trim().length > 0 && !parsed
      ? '유효한 YouTube 링크나 11자리 영상 ID를 입력해 주세요.'
      : null;
  const startError =
    trimmedStart.length > 0 && parsedStart === null
      ? '초(예: 83) 또는 분:초(예: 1:23) 형식으로 입력해 주세요.'
      : null;

  const canSave = Boolean(
    techniqueId && parsed && parsedStart !== null && !isAtLimit,
  );

  const handleSave = () => {
    if (!canSave || !techniqueId || !parsed || parsedStart === null) return;
    Keyboard.dismiss();
    addPersonalClip(techniqueId, {
      videoId: parsed.videoId,
      title: titleInput.trim() || '내 참고 영상',
      startSec: parsedStart,
      note: noteInput.trim() || undefined,
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: canvas }]}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="취소"
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={() => router.back()}
              style={styles.headerBtn}
            >
              {({ pressed }) => (
                <Text
                  style={[
                    styles.cancelText,
                    { color: colors.textSecondary, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  취소
                </Text>
              )}
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="저장"
              accessibilityState={{ disabled: !canSave }}
              disabled={!canSave}
              hitSlop={10}
              pressRetentionOffset={PRESS_RETENTION_OFFSET}
              onPress={handleSave}
              style={[styles.headerBtn, styles.headerBtnRight]}
            >
              {({ pressed }) => (
                <Text
                  style={[
                    styles.saveText,
                    {
                      color: canSave ? colors.accent : colors.textTertiary,
                      opacity: pressed && canSave ? 0.6 : 1,
                    },
                  ]}
                >
                  저장
                </Text>
              )}
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {technique && (
          <Text
            style={[styles.techniqueSub, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {technique.ko}
          </Text>
        )}

        {isAtLimit && (
          <View style={[styles.limitBox, { backgroundColor: colors.dangerSoft }]}>
            <Text
              style={[styles.limitText, { color: colors.danger }]}
              lineBreakStrategyIOS="hangul-word"
            >
              참고 영상은 기술당 최대 {MAX_PERSONAL_CLIPS}개까지 저장할 수 있어요. 기존 영상을 정리한 뒤 추가해 주세요.
            </Text>
          </View>
        )}

        {/* 1. YouTube 링크 */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>YouTube 링크</Text>
          <View style={[styles.inputRow, { backgroundColor: colors.surfaceSecondary }]}>
            <TextInput
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="https://youtu.be/... 또는 영상 링크"
              placeholderTextColor={colors.textTertiary}
              style={[styles.input, { color: colors.text }]}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => titleInputRef.current?.focus()}
              autoFocus
            />
            {urlInput.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="링크 지우기"
                hitSlop={12}
                style={styles.clearBtn}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setUrlInput('');
                }}
              >
                <Ionicons name="close-circle" size={17} color={colors.textTertiary} />
              </Pressable>
            )}
          </View>
          {urlError && (
            <Text style={[styles.errorText, { color: colors.danger }]} lineBreakStrategyIOS="hangul-word">
              {urlError}
            </Text>
          )}
        </View>

        {/* 유효 링크 프리뷰 */}
        {parsed && (
          <View style={[styles.previewRow, { backgroundColor: colors.surfaceSecondary }]}>
            <View style={[styles.previewThumb, { backgroundColor: colors.mediaBg }]}>
              {!thumbErr ? (
                <Image
                  source={{ uri: youtubeThumbnailUrl(parsed.videoId) }}
                  style={[StyleSheet.absoluteFill, styles.previewCrop]}
                  resizeMode="cover"
                  onError={() => setThumbErr(true)}
                />
              ) : (
                <Ionicons name="play-circle-outline" size={22} color={colors.textTertiary} />
              )}
            </View>
            <View style={styles.previewMeta}>
              <Text style={[styles.previewBadge, { color: colors.green }]}>링크 확인됨</Text>
              <Text style={[styles.previewId, { color: colors.text }]} numberOfLines={1}>
                ID: {parsed.videoId}
              </Text>
              <Text style={[styles.previewTime, { color: colors.textSecondary }]}>
                시작 {formatVideoTime(parsedStart ?? 0).replace(/\.0$/, '')}
              </Text>
            </View>
          </View>
        )}

        {/* 2. 제목 */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>제목 (선택)</Text>
          <View style={[styles.inputRow, { backgroundColor: colors.surfaceSecondary }]}>
            <TextInput
              ref={titleInputRef}
              value={titleInput}
              onChangeText={setTitleInput}
              placeholder="예: 그랜드슬램 한판, 사범님 시범"
              placeholderTextColor={colors.textTertiary}
              style={[styles.input, { color: colors.text }]}
              maxLength={MAX_CLIP_TITLE_LENGTH}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => startInputRef.current?.focus()}
            />
          </View>
        </View>

        {/* 3. 시작 시각 */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>시작 시각 (선택)</Text>
          <View style={[styles.inputRow, { backgroundColor: colors.surfaceSecondary }]}>
            <TextInput
              ref={startInputRef}
              value={startInput}
              onChangeText={setStartInput}
              placeholder="0:00 또는 초 (예: 1:23, 83)"
              placeholderTextColor={colors.textTertiary}
              style={[styles.input, styles.tabularInput, { color: colors.text }]}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => noteInputRef.current?.focus()}
            />
          </View>
          {startError && (
            <Text style={[styles.errorText, { color: colors.danger }]} lineBreakStrategyIOS="hangul-word">
              {startError}
            </Text>
          )}
        </View>

        {/* 4. 짧은 메모 */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>짧은 메모 (선택)</Text>
          <View style={[styles.inputRow, { backgroundColor: colors.surfaceSecondary }]}>
            <TextInput
              ref={noteInputRef}
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="예: 왼발 딛는 타이밍"
              placeholderTextColor={colors.textTertiary}
              style={[styles.input, { color: colors.text }]}
              maxLength={MAX_CLIP_NOTE_LENGTH}
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>
        </View>

        <Text
          style={[styles.helperNote, { color: colors.textTertiary }]}
          lineBreakStrategyIOS="hangul-word"
        >
          추가한 영상은 이 기기에만 저장되며, 기술 상세 플레이어에서 0.5배속·±0.2초 이동으로 바로 분석할 수 있어요.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerBtn: {
    minWidth: 44,
    minHeight: 36,
    justifyContent: 'center',
  },
  headerBtnRight: {
    alignItems: 'flex-end',
  },
  techniqueSub: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: -SPACE.xs,
  },
  clearBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '500',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '700',
  },
  body: {
    padding: SPACE.lg,
    gap: SPACE.lg,
    paddingBottom: 40,
  },
  limitBox: {
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    padding: SPACE.md,
  },
  limitText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  tabularInput: {
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderCurve: 'continuous',
    padding: SPACE.sm + 2,
    gap: SPACE.md,
  },
  previewThumb: {
    width: 96,
    height: 54,
    borderRadius: 8,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCrop: {
    transform: [{ scale: 1.28 }],
  },
  previewMeta: {
    flex: 1,
    gap: 2,
  },
  previewBadge: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  previewId: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewTime: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  helperNote: {
    fontSize: 12.5,
    lineHeight: 18,
  },
});
