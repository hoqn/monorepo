import { useEffect, useState } from 'react';
import { useUnsavedInput } from '../lib/unsaved-input';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Icon } from '@astryxdesign/core/Icon';
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton';
import { Switch } from '@astryxdesign/core/Switch';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import type { ToastOptions } from '@astryxdesign/core/Toast';
import type { AppState } from '../types';
import { parseBackup } from '../lib/backup';
import { createInitialState } from '../lib/storage';
import { summarize } from '../lib/migrate';
import { introSkipPreference } from '../lib/youtube';
import { weekdayLabel } from '../lib/date';
import ConfirmSheet from './ConfirmSheet';
import PushNoticeCard from './PushNoticeCard';
import type { PushNotice } from '../lib/push';

interface SettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  trainingWeekdays: number[];
  onChangeWeekdays: (weekdays: number[]) => void;
  autoplayVideo: boolean;
  onChangeAutoplayVideo: (on: boolean) => void;
  onDownloadBackup: () => void;
  onImport: (state: AppState) => void;
  onReset: () => void;
  /**
   * 검증 데이터: 루프가 닫힌 수련 수(설계 8장). 숫자로만, 비율은 쓰지 않는다.
   * 만든 사람용 숫자라 주소에 `?debug`가 있을 때만 준다(스펙 8-3). null이면 숨긴다
   */
  loopClosedSessions: number | null;
  /** 이번 주가 쉬는 주인가(스펙 4) */
  isRestWeek: boolean;
  /** 「쉬는 주」 줄. 리듬 시트로 바꿔 연다 */
  onOpenRestWeeks: () => void;
  /** 알림 토스트. `App`의 `notify`라 정리·복습에 들어가면 닫힌다(`lib/toast-rule.ts`) */
  notify: (options: ToastOptions) => void;
  /** 「도장 가는 날 알림」. 알림 서버 설정(VITE_PUSH_API_URL·VITE_VAPID_PUBLIC_KEY)이 없으면 null이고 줄 자체를 숨긴다 */
  pushNotice: PushNotice | null;
}

/** 요일 칸 옆 「저장했어요」가 떠 있는 시간 */
const WEEKDAYS_SAVED_MS = 2000;

/** 월요일부터. 직장인의 한 주는 월요일에 시작한다. */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

/**
 * 톱니 시트 (설계 9-6). 수련 요일·쉬는 주(리듬 시트로), 영상 자동 재생, 백업, 데이터 지우기.
 * 검증 데이터는 `?debug`일 때만, 접어 두고 숫자 하나만(루프가 닫힌 수련).
 * 「도장 가는 날 알림」은 알림 서버 설정이 있는 빌드에서만(`PushNoticeCard`).
 */
export default function SettingsSheet({
  isOpen,
  onClose,
  trainingWeekdays,
  onChangeWeekdays,
  autoplayVideo,
  onChangeAutoplayVideo,
  onDownloadBackup,
  onImport,
  onReset,
  loopClosedSessions,
  isRestWeek,
  onOpenRestWeeks,
  notify,
  pushNotice,
}: SettingsSheetProps) {
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState<AppState | null>(null);
  // 고른 백업을 아직 불러오지 않았다(lib/unsaved-input.ts)
  useUnsavedInput(pending !== null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [introSkip, setIntroSkip] = useState(() => introSkipPreference.get());
  // Collapsible 기본값은 열림이라 직접 쥔다. 검증 데이터는 사용자 화면이 아니라 접어 둔다(설계 8장).
  const [isMetricsOpen, setIsMetricsOpen] = useState(false);
  /** 요일을 바꾼 그 자리에 잠깐 「저장했어요」(8차 써 보기 4). 바꿀 때마다 다시 센다 */
  const [weekdaysSavedAt, setWeekdaysSavedAt] = useState(0);
  useEffect(() => {
    if (weekdaysSavedAt === 0) return undefined;
    const timer = window.setTimeout(() => setWeekdaysSavedAt(0), WEEKDAYS_SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [weekdaysSavedAt]);

  const readFile = async (selected: File | File[] | null) => {
    const one = Array.isArray(selected) ? (selected[0] ?? null) : selected;
    setFile(one);
    if (one === null) return;
    const result = parseBackup(await one.text(), createInitialState());
    if (!result.ok) {
      notify({ body: '이 파일은 매트밖 백업이 아니에요', type: 'error' });
      setFile(null);
      return;
    }
    setPending(result.state);
  };

  const pendingSummary = pending === null ? null : summarize(pending);

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label="설정"
      height="hug"
      purpose="info"
    >
      {/* 묶음마다 흰 카드 하나, 카드 사이 12px: 미색 시트에서 어디까지가 한 묶음인지 보인다(스펙 11 2-6) */}
      <VStack gap={4} padding={4}>
        {/* 닫는 곳이 안 보여 시트 위 어두운 곳을 눌렀다(8차 써 보기 4). 오른쪽 위 「닫기」 */}
        <HStack hAlign="between" vAlign="center" gap={2}>
          <Heading level={2}>설정</Heading>
          <Button label="닫기" variant="ghost" size="lg" onClick={onClose} />
        </HStack>

        <VStack gap={3}>
          <Card elevation="low" padding={4}>
            <VStack gap={2}>
              <HStack hAlign="between" vAlign="center" gap={2}>
                <Heading level={4}>도장 가는 요일</Heading>
                {/* 고른 게 저장됐는지 닫고 나서야 알았다(8차 써 보기 4). 바꾼 자리 옆에 짧게 */}
                <Text type="supporting" role="status" aria-live="polite">
                  {weekdaysSavedAt !== 0 ? '저장했어요' : ''}
                </Text>
              </HStack>
              <ToggleButtonGroup
                type="multiple"
                label="도장 가는 요일"
                size="lg"
                value={trainingWeekdays.map(String)}
                onChange={(value) => {
                  const list = Array.isArray(value) ? value : value === null ? [] : [value];
                  onChangeWeekdays(list.map(Number).sort((a, b) => a - b));
                  setWeekdaysSavedAt(Date.now());
                }}
              >
                {WEEKDAYS.map((day) => (
                  <ToggleButton key={day} value={String(day)} label={weekdayLabel(day)} size="lg" />
                ))}
              </ToggleButtonGroup>
              <Text type="supporting">
                수련 1~2일 전에 그날 나올 만한 기술 카드를 앞당겨 드려요. 요일이 매번 다르면 비워 두세요.
              </Text>
              <List>
                <ListItem
                  label="쉬는 주"
                  description={isRestWeek ? '이번 주는 쉬는 주예요' : '부상이나 출장이 있는 주를 정해요'}
                  endContent={<Icon icon="chevronRight" color="secondary" />}
                  onClick={onOpenRestWeeks}
                />
              </List>
            </VStack>
          </Card>

          {pushNotice === null ? null : (
            <PushNoticeCard notice={pushNotice} trainingWeekdays={trainingWeekdays} notify={notify} />
          )}

          <Card elevation="low" padding={4}>
            <VStack gap={2}>
              <Heading level={4}>영상</Heading>
              <Switch
                label="영상 자동 재생"
                description="기술을 열면 소리 없이 핵심 구간을 반복해요. 끄면 눌러야 재생돼요."
                value={autoplayVideo}
                onChange={onChangeAutoplayVideo}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
              {/* 늘 켜 두는 설정이라 영상 아래가 아니라 여기(스펙 7-3). 기기 설정(localStorage, judo 사전 앱과 같은 키) */}
              <Switch
                label="인트로 건너뛰기"
                description="제목 화면을 건너뛰고 시연부터 봐요. 끄면 처음부터 나와요."
                value={introSkip}
                onChange={(next) => {
                  setIntroSkip(next);
                  introSkipPreference.set(next);
                }}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
            </VStack>
          </Card>

          <Card elevation="low" padding={4}>
            <VStack gap={2}>
              <Heading level={4}>백업</Heading>
              <Text type="supporting">기록은 이 브라우저에만 저장돼요. 서버로 보내지 않아요.</Text>
              <List hasDividers>
                <ListItem
                  label="백업 내려받기"
                  description="기록·카드·물어볼 것·설정을 파일 하나로 저장해요"
                  endContent={<Icon icon="arrowDown" />}
                  onClick={() => {
                    onDownloadBackup();
                    notify({ body: '백업 파일을 내려받았어요' });
                  }}
                />
              </List>
              <FileInput
                label="백업에서 가져오기"
                placeholder="백업 파일 고르기"
                accept=".json,application/json"
                value={file}
                onChange={(selected) => {
                  void readFile(selected);
                }}
              />
            </VStack>
          </Card>

          {loopClosedSessions === null ? null : (
            <Card elevation="low" padding={4}>
              <Collapsible
                isOpen={isMetricsOpen}
                onOpenChange={setIsMetricsOpen}
                trigger={<Heading level={4}>검증 데이터</Heading>}
              >
                <List hasDividers>
                  <ListItem
                    label="루프가 닫힌 수련"
                    description="계획이 있던 수련에서 회고 칩을 고른 수"
                    endContent={<Text hasTabularNumbers>{loopClosedSessions}번</Text>}
                  />
                </List>
              </Collapsible>
            </Card>
          )}
        </VStack>

        {/* 「모든 데이터 지우기」는 맨 아래 카드 밖 */}
        <VStack gap={2}>
          <Heading level={4}>데이터</Heading>
          {/* 시트에서 가장 큰 덩어리가 되돌릴 수 없는 버튼이면 안 된다. 글자 폭만 차지하게 둔다(5라운드). */}
          <HStack>
            <Button label="모든 데이터 지우기" variant="destructive" size="lg" onClick={() => setIsResetOpen(true)} />
          </HStack>
        </VStack>
      </VStack>

      {/* 확인은 단추 44px인 확인 시트로(스펙 11 3-3). 닫으면 설정 시트로 돌아온다 */}
      <ConfirmSheet
        isOpen={pending !== null}
        title="지금 기록을 이 백업으로 바꿀까요?"
        body={
          pendingSummary === null
            ? ''
            : `백업에는 기록 ${pendingSummary.sessions}개, 카드 ${pendingSummary.cards}장이 있어요. 지금 기록은 사라지니, 필요하면 먼저 백업을 내려받아 두세요.`
        }
        confirmLabel="바꾸기"
        confirmVariant="primary"
        onCancel={() => {
          setPending(null);
          setFile(null);
        }}
        onConfirm={() => {
          if (pending !== null && pendingSummary !== null) {
            onImport(pending);
            notify({ body: `기록 ${pendingSummary.sessions}개, 카드 ${pendingSummary.cards}장을 가져왔어요` });
          }
          setPending(null);
          setFile(null);
        }}
      />

      <ConfirmSheet
        isOpen={isResetOpen}
        title="모든 데이터를 지울까요?"
        body="기록, 메모, 카드가 모두 사라지고 되돌릴 수 없어요."
        confirmLabel="지우기"
        onCancel={() => setIsResetOpen(false)}
        onConfirm={() => {
          onReset();
          setIsResetOpen(false);
          notify({ body: '모든 데이터를 지웠어요' });
        }}
      />
    </BottomSheet>
  );
}
