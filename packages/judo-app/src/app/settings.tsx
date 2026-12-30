import React from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesContext';
import { APP_NAME } from '@/lib/app-name';
import { PRESS_RETENTION_OFFSET } from '@/lib/use-press-scale';
import { DISABLED_OPACITY, PAGE_MARGIN, SPACE, TAP_MIN, useThemeColors } from '@/theme/colors';
import { TYPE } from '@/theme/type';

const KODOKAN_CHANNEL_URL = 'https://www.youtube.com/@KODOKANJUDO';

/** 구역: 상자 없이 small 600 구역 이름과 여백으로만 나눈다 (quiet v7) */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.t2 }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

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
        <Text style={[styles.settingLabel, { color: colors.ink }]}>{label}</Text>
        {description && (
          <Text style={[styles.settingDesc, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
            {description}
          </Text>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        // 스위치는 시스템이 자체 촉감을 낸다. 따로 진동을 겹치지 않는다.
        onValueChange={onValueChange}
        // 켜진 스위치는 먹색 (설정은 수련이 아니므로 청색을 쓰지 않는다).
        // 다크 모드의 먹색은 거의 흰색이라 iOS 26 흰색 글래스 썸과 대비가 사라진다:
        // 다크에서는 트랙 ON 색을 지정하지 않아 시스템 기본(초록)을 쓰고,
        // iOS에서는 썸 색을 덮어쓰지 않아 네이티브 썸을 그대로 둔다.
        trackColor={{ false: colors.fill, true: colors.isDark ? undefined : colors.ink }}
        ios_backgroundColor={colors.fill}
        thumbColor={Platform.OS === 'ios' ? undefined : value ? colors.bg : colors.isDark ? colors.ink : colors.bg}
      />
    </View>
  );
}

/** 지우기 줄: 빨강이 아니라 먹색 글자. 지울 것이 없으면 DISABLED_OPACITY로 흐린다 */
function ClearRow({
  label,
  count,
  onPress,
}: {
  label: string;
  count: { n: number; unit: string };
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const empty = count.n === 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count.n}${count.unit}`}
      accessibilityHint={empty ? undefined : '확인창이 열려요'}
      accessibilityState={{ disabled: empty }}
      disabled={empty}
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      onPress={onPress}
      style={({ pressed }) => [
        styles.clearRow,
        { opacity: empty ? DISABLED_OPACITY : pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.clearText, { color: colors.ink }]}>{label}</Text>
      <Text style={[styles.countText, { color: colors.t2 }]}>{`${count.n}${count.unit}`}</Text>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const colors = useThemeColors();
  const {
    videoPrefs,
    updateVideoPrefs,
    recentIds,
    clearRecent,
    trainingLogs,
    clearTrainingLogs,
    techniqueNotes,
    clearTechniqueNotes,
  } = usePreferences();
  const logCount = Object.keys(trainingLogs).length;
  const noteCount = Object.keys(techniqueNotes).length;

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  // 되돌릴 수 없는 삭제: 경고 진동을 먼저 주고 확인창으로 묻는다. 지운 뒤에는 진동하지 않는다.
  const handleClearRecent = () => {
    if (recentIds.length === 0) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('최근 본 기술 지우기', `저장된 최근 본 기술 ${recentIds.length}개를 지울까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: () => clearRecent() },
    ]);
  };

  const handleClearLogs = () => {
    if (logCount === 0) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('수련 기록 지우기', `저장된 수련 기록 ${logCount}일을 모두 지울까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: () => clearTrainingLogs() },
    ]);
  };

  const handleClearNotes = () => {
    if (noteCount === 0) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('기술 메모 지우기', `저장된 기술 메모 ${noteCount}개를 모두 지울까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '지우기', style: 'destructive', onPress: () => clearTechniqueNotes() },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <Section title="영상 기본 설정">
        <View style={styles.rows}>
          <SettingRow
            label="인트로 자동 건너뛰기"
            description="타이틀 화면을 지나 시연 구간부터 바로 재생해요"
            value={videoPrefs.introSkip}
            onValueChange={(introSkip) => updateVideoPrefs({ introSkip })}
          />
          <SettingRow
            label="기본 0.5배속으로 재생"
            description="기술 상세에서 느린 속도로 먼저 살펴봐요"
            value={videoPrefs.halfSpeed}
            onValueChange={(halfSpeed) => updateVideoPrefs({ halfSpeed })}
          />
          <SettingRow
            label="기본 음소거"
            description="도장·이동 중 갑작스러운 소리를 막아요"
            value={videoPrefs.muted}
            onValueChange={(muted) => updateVideoPrefs({ muted })}
          />
        </View>
      </Section>

      <Section title="출처 · 비공식 고지">
        <Text style={[styles.infoText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
          본 앱은 비공식 유도 학습 도감이며, 강도관(Kodokan) 또는 특정 유도 단체의 공식 앱이 아닙니다.
        </Text>
        <Text style={[styles.infoText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
          시연 영상은 강도관(Kodokan) 공식 YouTube 채널의 임베드 허용 영상을 공식 YouTube 플레이어로 재생합니다.
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="강도관 공식 YouTube 채널 열기"
          pressRetentionOffset={PRESS_RETENTION_OFFSET}
          onPress={() => void Linking.openURL(KODOKAN_CHANNEL_URL)}
          style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.linkText, { color: colors.ink }]}>
            강도관 공식 YouTube 채널 열기{' '}
            <Ionicons
              name="open-outline"
              size={17}
              color={colors.ink}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </Text>
        </Pressable>
      </Section>

      <Section title="개인정보 · 기기 저장">
        <Text style={[styles.infoText, { color: colors.t2 }]} lineBreakStrategyIOS="hangul-word">
          계정, 회원가입, 서버 전송 없이 개인정보를 수집하지 않습니다. 최근 본 기술, 즐겨찾기, 연결 세트, 수련 기록, 기술
          메모, 영상 설정은 기기 내부에만 저장됩니다.
        </Text>
        <View>
          <ClearRow
            label="최근 본 기술 지우기"
            count={{ n: recentIds.length, unit: '개' }}
            onPress={handleClearRecent}
          />
          <ClearRow label="수련 기록 지우기" count={{ n: logCount, unit: '일' }} onPress={handleClearLogs} />
          <ClearRow label="기술 메모 지우기" count={{ n: noteCount, unit: '개' }} onPress={handleClearNotes} />
        </View>
      </Section>

      <Text style={[styles.versionText, { color: colors.t2 }]}>
        {APP_NAME} v{appVersion}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: PAGE_MARGIN,
    paddingTop: SPACE.lg,
    gap: SPACE.xxl + SPACE.xs,
    paddingBottom: 48,
  },
  section: {
    gap: SPACE.md,
  },
  sectionTitle: {
    ...TYPE.small,
    fontWeight: '600',
  },
  rows: {
    gap: SPACE.lg,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TAP_MIN,
    gap: SPACE.md,
  },
  settingBody: {
    flex: 1,
    gap: 2,
  },
  settingLabel: {
    ...TYPE.body,
    fontWeight: '600',
  },
  settingDesc: {
    ...TYPE.small,
  },
  infoText: {
    ...TYPE.small,
  },
  linkRow: {
    minHeight: TAP_MIN,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  linkText: {
    ...TYPE.body,
    fontWeight: '600',
  },
  clearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    minHeight: TAP_MIN + 4,
    columnGap: SPACE.md,
  },
  clearText: {
    ...TYPE.body,
    fontWeight: '600',
    flexShrink: 1,
  },
  countText: {
    ...TYPE.small,
    fontVariant: ['tabular-nums'],
  },
  versionText: {
    ...TYPE.small,
  },
});
