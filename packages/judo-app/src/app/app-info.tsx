import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesContext';
import { RADIUS, SPACE, useThemeColors } from '@/theme/colors';

const KODOKAN_CHANNEL_URL = 'https://www.youtube.com/@KODOKANJUDO';

function SettingRow({
  label,
  description,
  value,
  onValueChange,
  showDivider,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  showDivider?: boolean;
}) {
  const colors = useThemeColors();

  return (
    <View
      style={[
        styles.settingRow,
        showDivider && {
          borderBottomColor: colors.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <View style={styles.settingBody}>
        <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
        {description && (
          <Text
            style={[styles.settingDesc, { color: colors.textSecondary }]}
            lineBreakStrategyIOS="hangul-word"
          >
            {description}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={(next) => {
          void Haptics.selectionAsync();
          onValueChange(next);
        }}
        trackColor={{ false: colors.surfaceSecondary, true: colors.accent }}
        ios_backgroundColor={colors.surfaceSecondary}
        thumbColor={value ? colors.onAccent : colors.isDark ? colors.text : colors.surface}
      />
    </View>
  );
}

export default function AppInfoSheetScreen() {
  const colors = useThemeColors();
  const { videoPrefs, updateVideoPrefs, recentIds, clearRecent } = usePreferences();

  const appName = Constants.expoConfig?.name ?? '유도 도감';
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const handleClearRecent = () => {
    if (recentIds.length === 0) return;
    void Haptics.selectionAsync();
    Alert.alert(
      '최근 본 기술 지우기',
      `저장된 최근 본 기술 ${recentIds.length}개를 지울까요?`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '지우기',
          style: 'destructive',
          onPress: () => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            clearRecent();
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* 헤더 */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.text }]}>앱 정보 · 설정</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {appName} · 비공식 유도 학습 도감
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: colors.surfaceSecondary }]}
        >
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* 영상 기본 설정 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>영상 기본 설정</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <SettingRow
            label="인트로 자동 건너뛰기"
            description="타이틀 화면을 지나 시연 구간부터 바로 재생해요"
            value={videoPrefs.introSkip}
            onValueChange={(introSkip) => updateVideoPrefs({ introSkip })}
            showDivider
          />
          <SettingRow
            label="기본 0.5배속으로 재생"
            description="기술 상세에서 느린 속도로 먼저 살펴봐요"
            value={videoPrefs.halfSpeed}
            onValueChange={(halfSpeed) => updateVideoPrefs({ halfSpeed })}
            showDivider
          />
          <SettingRow
            label="기본 음소거"
            description="도장·이동 중 갑작스러운 소리를 막아요"
            value={videoPrefs.muted}
            onValueChange={(muted) => updateVideoPrefs({ muted })}
          />
        </View>
      </View>

      {/* 비공식 도감 및 출처 고지 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          출처 · 비공식 고지
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.infoBody}>
            <Text
              style={[styles.infoText, { color: colors.text }]}
              lineBreakStrategyIOS="hangul-word"
            >
              본 앱은 비공식 유도 학습 도감이며, 강도관(Kodokan) 또는 특정 유도 단체의 공식 앱이 아닙니다.
            </Text>
            <Text
              style={[styles.infoSubText, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              시연 영상은 강도관(Kodokan) 공식 YouTube 채널의 임베드 허용 영상을 공식 YouTube 플레이어로 재생합니다.
            </Text>
          </View>
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(KODOKAN_CHANNEL_URL)}
            style={({ pressed }) => [
              styles.linkRow,
              {
                borderTopColor: colors.border,
                backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
              },
            ]}
          >
            <View style={styles.linkLeft}>
              <Ionicons name="logo-youtube" size={18} color={colors.accent} />
              <Text style={[styles.linkText, { color: colors.accent }]}>
                강도관 공식 YouTube 채널 열기
              </Text>
            </View>
            <Ionicons name="open-outline" size={15} color={colors.textTertiary} />
          </Pressable>
        </View>
      </View>

      {/* 개인정보 및 기기 저장 */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          개인정보 · 기기 저장
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.infoBody}>
            <Text
              style={[styles.infoSubText, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              계정, 회원가입, 서버 전송 없이 개인정보를 수집하지 않습니다. 최근 본 기술과 즐겨찾기, 영상 설정은 기기 내부에만 저장됩니다.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={recentIds.length === 0}
            onPress={handleClearRecent}
            style={({ pressed }) => [
              styles.linkRow,
              {
                borderTopColor: colors.border,
                backgroundColor:
                  pressed && recentIds.length > 0 ? colors.surfaceSecondary : colors.surface,
                opacity: recentIds.length === 0 ? 0.5 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.linkText,
                { color: recentIds.length > 0 ? colors.danger : colors.textTertiary },
              ]}
            >
              최근 본 기술 지우기
            </Text>
            <Text style={[styles.countText, { color: colors.textTertiary }]}>
              {recentIds.length}개
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 버전 정보 */}
      <Text style={[styles.versionText, { color: colors.textTertiary }]}>
        {appName} v{appVersion}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: SPACE.xl,
    gap: SPACE.xl,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: SPACE.sm,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  settingBody: {
    flex: 1,
    gap: 2,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingDesc: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  infoBody: {
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  infoText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  infoSubText: {
    fontSize: 13,
    lineHeight: 19,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  linkText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  countText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  versionText: {
    fontSize: 12,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
