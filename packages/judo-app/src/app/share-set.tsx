import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PixelRatio,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences } from '@/context/PreferencesContext';
import { ScalePressable } from '@/components/ScalePressable';
import { ComboShareCard, SHARE_CARD_ASPECT, SHARE_CARD_EXPORT } from '@/components/ComboShareCard';
import { buildComboShareMessage } from '@/lib/playlist-share';
import { buildShareCardModel } from '@/lib/share-card';
import { LIGHT_COLORS, PAGE_MARGIN, RADIUS, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

/** iOS만 Share.share({ url })로 파일을 보낸다. Android는 url을 무시하므로 글 공유만 둔다. */
const CAN_SHARE_IMAGE = Platform.OS === 'ios';

/**
 * 연결 세트 공유 모달. 카드 미리보기 + 「이미지로 공유」(카드 PNG + 기존 문구) / 「링크만 공유」.
 * 캡처는 미리보기가 아니라 화면 밖에 그린 원본 크기 카드에서 한다: 기기 배율과 상관없이 1080 x 1350 px.
 */
export default function ShareSetScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { playlistById } = usePreferences();
  const playlist = id ? playlistById(id) : undefined;

  const model = useMemo(
    () => (playlist ? buildShareCardModel(playlist.name, playlist.techniqueIds) : null),
    [playlist],
  );
  const message = useMemo(
    () => (playlist ? buildComboShareMessage(playlist.name, playlist.techniqueIds) : ''),
    [playlist],
  );

  const exportRef = useRef<React.ComponentRef<typeof View>>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);

  const onPreviewArea = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea((prev) =>
      prev && prev.w === width && prev.h === height ? prev : { w: width, h: height },
    );
  };

  if (!playlist || !model) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.t2 }]}>
          세트를 찾을 수 없어요.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo('/')}
          style={({ pressed }) => [styles.missingBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.missingBtnText, { color: colors.ink }]}>도감으로</Text>
        </Pressable>
      </View>
    );
  }

  // 빈 세트는 세트 화면에서 공유 버튼이 숨는다. 링크로 들어와도 공유하지 않는다.
  if (model.total === 0) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.bg }]}>
        <Text style={[styles.missingText, { color: colors.t2 }]}>
          세트에 기술을 담으면 공유할 수 있어요.
        </Text>
      </View>
    );
  }

  const shareLink = async () => {
    try {
      // 공유는 세트를 저장 · 만들기 · 받기가 아니므로 성공 진동을 내지 않는다 (v3 햅틱 규칙)
      await Share.share({ message });
    } catch {
      // 공유 시트를 띄우지 못했으면 조용히 넘어간다 (기존 동작과 같다).
    }
  };

  const shareImage = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      let uri: string;
      try {
        uri = await captureRef(exportRef, { format: 'png', result: 'tmpfile' });
      } catch {
        Alert.alert('이미지를 만들지 못했어요', '링크만 공유할 수 있어요.', [
          { text: '취소', style: 'cancel' },
          { text: '링크만 공유', onPress: () => void shareLink() },
        ]);
        return;
      }
      const url = uri.startsWith('file://') ? uri : `file://${uri}`;
      try {
        // 공유 시트를 그냥 닫은 것(dismissedAction)은 오류가 아니다.
        await Share.share({ url, message });
      } catch {
        // 공유 시트 오류는 조용히 넘어간다.
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // 미리보기: 남은 칸에 4:5로 맞춘다 (SE에서도 버튼과 함께 한 화면).
  const previewW = area ? Math.floor(Math.min(area.w, area.h / SHARE_CARD_ASPECT)) : 0;
  // 내보내기 카드: 기기 배율로 나눈 pt 크기로 그려야 캡처가 정확히 1080 x 1350 px.
  const exportW = SHARE_CARD_EXPORT.width / PixelRatio.get();
  const summary = `${model.name}, ${model.items.map((x) => x.ko).join(', ')}${
    model.overflow > 0 ? `, 외 ${model.overflow}개` : ''
  }`;

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, SPACE.lg) },
      ]}
    >
      <Stack.Screen options={{ title: '공유' }} />

      {/* 캡처 전용 원본 카드: 화면 밖, VoiceOver · 터치에서 숨김 */}
      {CAN_SHARE_IMAGE && (
        <View
          style={[styles.offscreen, { left: -exportW - 100 }]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <ComboShareCard ref={exportRef} model={model} width={exportW} palette={LIGHT_COLORS} />
        </View>
      )}

      <View style={styles.previewArea} onLayout={onPreviewArea}>
        {previewW > 0 && (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`공유 이미지 미리보기, ${summary}`}
            style={[styles.previewFrame, { borderColor: colors.line }]}
          >
            <ComboShareCard model={model} width={previewW} palette={LIGHT_COLORS} />
          </View>
        )}
      </View>

      <View style={styles.actions}>
        {CAN_SHARE_IMAGE && (
          <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="이미지로 공유"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={() => void shareImage()}
            contentStyle={[styles.primaryBtn, { backgroundColor: colors.ink }]}
          >
            {busy ? (
              <ActivityIndicator color={colors.bg} />
            ) : (
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="image-outline" size={19} color={colors.bg} />
              </View>
            )}
            <Text
              style={[styles.primaryText, { color: colors.bg }]}
              numberOfLines={1}
            >
              이미지로 공유
            </Text>
          </ScalePressable>
        )}
        <ScalePressable
          accessibilityRole="button"
          accessibilityLabel="링크만 공유"
          disabled={busy}
          onPress={() => void shareLink()}
          contentStyle={[
            CAN_SHARE_IMAGE ? styles.secondaryBtn : styles.primaryBtn,
            { backgroundColor: CAN_SHARE_IMAGE ? colors.fill : colors.ink },
          ]}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Ionicons
              name="link-outline"
              size={18}
              color={CAN_SHARE_IMAGE ? colors.ink : colors.bg}
            />
          </View>
          <Text
            style={[
              CAN_SHARE_IMAGE ? styles.secondaryText : styles.primaryText,
              { color: CAN_SHARE_IMAGE ? colors.ink : colors.bg },
            ]}
            numberOfLines={1}
          >
            링크만 공유
          </Text>
        </ScalePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.lg,
    gap: SPACE.lg,
  },
  offscreen: {
    position: 'absolute',
    top: 0,
  },
  previewArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFrame: {
    borderRadius: RADIUS.photo,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  actions: {
    gap: SPACE.sm,
  },
  primaryBtn: {
    minHeight: TAP_MIN + 4,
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
  secondaryBtn: {
    minHeight: TAP_MIN + 4,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.sm,
    gap: SPACE.sm,
  },
  secondaryText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: PAGE_MARGIN,
    gap: SPACE.sm,
  },
  missingText: {
    ...TYPE.body,
    textAlign: 'center',
  },
  missingBtn: {
    minHeight: TAP_MIN,
    justifyContent: 'center',
  },
  missingBtnText: {
    ...TYPE.body,
    fontWeight: '600',
  },
});
