import React from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesContext';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { GroupedCard, GroupedDivider, GroupedSection } from '@/components/GroupedList';
import { SPACE, useThemeColors } from '@/theme/colors';

const KODOKAN_CHANNEL_URL = 'https://www.youtube.com/@KODOKANJUDO';

function SettingRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  const colors = useThemeColors();

  return (
    <View style={styles.settingRow}>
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
        accessibilityLabel={label}
        value={value}
        onValueChange={(next) => {
          void Haptics.selectionAsync();
          onValueChange(next);
        }}
        // P1-2: 다크 모드의 accent는 거의 흰색이라 iOS 26 흰색 글래스 썸과 대비가 사라진다.
        // 다크에서는 트랙 ON 색을 지정하지 않아 시스템 기본(초록)을 쓰고,
        // iOS에서는 썸 색을 덮어쓰지 않아 네이티브 썸을 그대로 둔다.
        trackColor={{
          false: colors.surfaceSecondary,
          true: colors.isDark ? undefined : colors.accent,
        }}
        ios_backgroundColor={colors.surfaceSecondary}
        thumbColor={
          Platform.OS === 'ios'
            ? undefined
            : value
              ? colors.onAccent
              : colors.isDark
                ? colors.text
                : colors.surface
        }
      />
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useThemeColors();
  const { videoPrefs, updateVideoPrefs, recentIds, clearRecent, trainingLogs, clearTrainingLogs } =
    usePreferences();
  const logCount = Object.keys(trainingLogs).length;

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

  const handleClearLogs = () => {
    if (logCount === 0) return;
    void Haptics.selectionAsync();
    Alert.alert('수련 기록 지우기', `저장된 수련 기록 ${logCount}일을 모두 지울까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          clearTrainingLogs();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      {/* 영상 기본 설정 */}
      <GroupedSection title="영상 기본 설정">
        <GroupedCard>
          <SettingRow
            label="인트로 자동 건너뛰기"
            description="타이틀 화면을 지나 시연 구간부터 바로 재생해요"
            value={videoPrefs.introSkip}
            onValueChange={(introSkip) => updateVideoPrefs({ introSkip })}
          />
          <GroupedDivider insetLeft={SPACE.lg} />
          <SettingRow
            label="기본 0.5배속으로 재생"
            description="기술 상세에서 느린 속도로 먼저 살펴봐요"
            value={videoPrefs.halfSpeed}
            onValueChange={(halfSpeed) => updateVideoPrefs({ halfSpeed })}
          />
          <GroupedDivider insetLeft={SPACE.lg} />
          <SettingRow
            label="기본 음소거"
            description="도장·이동 중 갑작스러운 소리를 막아요"
            value={videoPrefs.muted}
            onValueChange={(muted) => updateVideoPrefs({ muted })}
          />
        </GroupedCard>
      </GroupedSection>

      {/* 비공식 도감 및 출처 고지 */}
      <GroupedSection title="출처 · 비공식 고지">
        <GroupedCard>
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
          <GroupedDivider insetLeft={SPACE.lg} />
          <Pressable
            accessibilityRole="link"
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={() => void Linking.openURL(KODOKAN_CHANNEL_URL)}
            style={({ pressed }) => [
              styles.linkRow,
              {
                backgroundColor: pressed ? colors.surfaceSecondary : colors.surface,
              },
            ]}
          >
            <View style={styles.linkLeft}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Ionicons name="logo-youtube" size={18} color={colors.accent} />
              </View>
              <Text style={[styles.linkText, { color: colors.accent }]}>
                강도관 공식 YouTube 채널 열기
              </Text>
            </View>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Ionicons name="open-outline" size={15} color={colors.textTertiary} />
            </View>
          </Pressable>
        </GroupedCard>
      </GroupedSection>

      {/* 개인정보 및 기기 저장 */}
      <GroupedSection title="개인정보 · 기기 저장">
        <GroupedCard>
          <View style={styles.infoBody}>
            <Text
              style={[styles.infoSubText, { color: colors.textSecondary }]}
              lineBreakStrategyIOS="hangul-word"
            >
              계정, 회원가입, 서버 전송 없이 개인정보를 수집하지 않습니다. 최근 본 기술, 즐겨찾기, 연결 세트, 수련 기록, 영상 설정은 기기 내부에만 저장됩니다.
            </Text>
          </View>
          <GroupedDivider insetLeft={SPACE.lg} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: recentIds.length === 0 }}
            disabled={recentIds.length === 0}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={handleClearRecent}
            style={({ pressed }) => [
              styles.linkRow,
              {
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
          <GroupedDivider insetLeft={SPACE.lg} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`수련 기록 지우기, ${logCount}일`}
            accessibilityState={{ disabled: logCount === 0 }}
            disabled={logCount === 0}
            pressRetentionOffset={PRESS_RETENTION_OFFSET}
            onPress={handleClearLogs}
            style={({ pressed }) => [
              styles.linkRow,
              {
                backgroundColor: pressed && logCount > 0 ? colors.surfaceSecondary : colors.surface,
                opacity: logCount === 0 ? 0.5 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.linkText,
                { color: logCount > 0 ? colors.danger : colors.textTertiary },
              ]}
            >
              수련 기록 지우기
            </Text>
            <Text style={[styles.countText, { color: colors.textTertiary }]}>{logCount}일</Text>
          </Pressable>
        </GroupedCard>
      </GroupedSection>

      {/* 버전 정보 */}
      <Text style={[styles.versionText, { color: colors.textTertiary }]}>
        {appName} v{appVersion}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: SPACE.lg,
    paddingTop: SPACE.xl,
    gap: SPACE.xl,
    paddingBottom: 48,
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
  },
  linkLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginRight: SPACE.sm,
  },
  linkText: {
    flexShrink: 1,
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
