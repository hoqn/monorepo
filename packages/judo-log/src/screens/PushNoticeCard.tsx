import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton';
import type { ToastOptions } from '@astryxdesign/core/Toast';
import { weekdayLabel } from '../lib/date';
import { DEFAULT_TIME, timeLabel, timeOptions, type PushNotice, type PushTiming } from '../lib/push';

interface PushNoticeCardProps {
  notice: PushNotice;
  trainingWeekdays: number[];
  notify: (options: ToastOptions) => void;
}

const TIMING_LABEL: Record<PushTiming, string> = { day: '당일 아침', eve: '전날 저녁' };
/** 월요일부터(설정 시트 요일 줄과 같은 순서) */
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * 설정 시트 「도장 가는 날 알림」(질문 알림 2단계). 켜기는 이 탭 안에서 권한을 묻고 구독한다.
 * 무엇을 왜 저장하는지 한 줄로 밝힌다. iOS는 홈 화면 앱에서만 알림이 와서 그 안내를 먼저.
 */
export default function PushNoticeCard({ notice, trainingWeekdays, notify }: PushNoticeCardProps) {
  const { availability, pref, isBusy } = notice;
  const [timing, setTiming] = useState<PushTiming>(pref?.timing ?? 'day');
  const [time, setTime] = useState(pref?.time ?? DEFAULT_TIME.day);
  const isOn = pref !== null;
  const noDays = trainingWeekdays.length === 0;
  const days = ORDER.filter((d) => trainingWeekdays.includes(d))
    .map(weekdayLabel)
    .join('·');

  const pick = async (next: { timing?: PushTiming; time?: string }) => {
    const nextTiming = next.timing ?? timing;
    const nextTime = next.time ?? (next.timing !== undefined ? DEFAULT_TIME[next.timing] : time);
    setTiming(nextTiming);
    setTime(nextTime);
    if (!isOn) return;
    const ok = await notice.change({ timing: nextTiming, time: nextTime });
    if (!ok) notify({ body: '알림 서버에 닿지 못했어요. 잠시 뒤 다시 골라 주세요' });
  };

  const turnOn = async () => {
    const result = await notice.enable({ timing, time });
    if (result.ok) notify({ body: `${TIMING_LABEL[timing]} ${timeLabel(time)}에 알려 드릴게요` });
    else if (result.reason === 'failed') notify({ body: '알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요' });
  };

  const turnOff = async () => {
    await notice.disable();
    notify({ body: '도장 가는 날 알림을 껐어요' });
  };

  const status = (() => {
    switch (availability) {
      case 'ios-home':
        return (
          <VStack gap={1}>
            <Text>홈 화면에 추가해야 알림이 와요</Text>
            <Text type="supporting">
              Safari 공유 단추 → 「홈 화면에 추가」 뒤, 홈 화면 아이콘으로 열어 여기서 켜 주세요.
            </Text>
          </VStack>
        );
      case 'unsupported':
        return <Text type="supporting">이 브라우저에서는 알림을 받을 수 없어요.</Text>;
      case 'denied':
        return (
          <Text type="supporting">알림이 막혀 있어요. 브라우저나 기기 설정에서 이 앱의 알림을 허용해 주세요.</Text>
        );
      case 'ok':
        return null;
    }
  })();

  const canChoose = availability === 'ok';

  return (
    <Card elevation="low" padding={4}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={4}>도장 가는 날 알림</Heading>
          <Text type="supporting">
            알림 시각·요일·시간대만 알림 서버에 저장해요. 물을 것 내용은 보내지 않고, 알림 문구는 이 기기에서 만들어요.
          </Text>
        </VStack>

        {status}

        {canChoose ? (
          <VStack gap={3}>
            <ToggleButtonGroup
              type="single"
              label="알림 받을 때"
              size="lg"
              value={timing}
              isDisabled={isBusy}
              onChange={(value) => {
                if (value === 'day' || value === 'eve') void pick({ timing: value });
              }}
            >
              <ToggleButton value="day" label={TIMING_LABEL.day} size="lg" />
              <ToggleButton value="eve" label={TIMING_LABEL.eve} size="lg" />
            </ToggleButtonGroup>
            <Selector
              label="시각"
              size="lg"
              width="100%"
              value={time}
              isDisabled={isBusy}
              options={timeOptions(timing).map((t) => ({ value: t, label: timeLabel(t) }))}
              onChange={(value) => void pick({ time: value })}
            />
            {isOn ? (
              <VStack gap={2}>
                <Text type="supporting">
                  {noDays
                    ? '도장 가는 요일이 비어 있어 지금은 알림이 오지 않아요.'
                    : `켜져 있어요 · ${days} ${timing === 'eve' ? '전날' : '당일'} ${timeLabel(time)}`}
                </Text>
                <HStack>
                  <Button
                    label="알림 끄기"
                    variant="secondary"
                    size="lg"
                    isLoading={isBusy}
                    onClick={() => void turnOff()}
                  />
                </HStack>
              </VStack>
            ) : (
              <VStack gap={2}>
                {noDays ? <Text type="supporting">위에서 도장 가는 요일을 먼저 골라 주세요.</Text> : null}
                <HStack>
                  <Button
                    label="알림 켜기"
                    variant="primary"
                    size="lg"
                    isLoading={isBusy}
                    isDisabled={noDays}
                    onClick={() => void turnOn()}
                  />
                </HStack>
              </VStack>
            )}
          </VStack>
        ) : isOn ? (
          <HStack>
            <Button label="알림 끄기" variant="secondary" size="lg" isLoading={isBusy} onClick={() => void turnOff()} />
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}
