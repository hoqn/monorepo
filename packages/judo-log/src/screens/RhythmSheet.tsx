import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Switch } from '@astryxdesign/core/Switch';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Icon } from '@astryxdesign/core/Icon';
import { addDays, startOfWeek, type DateString } from '../lib/date';
import type { Rhythm } from '../lib/rhythm';
import { Reveal } from '../components/Motion';

interface RhythmSheetProps {
  isOpen: boolean;
  today: DateString;
  rhythm: Rhythm | null;
  /** 리듬 자리 문구(`rhythmLabel`). 시트 제목도 같다 */
  title: string;
  /** 복귀 중이면 주별 표시 없이 「쉬는 주 정하기」 */
  isReturn: boolean;
  /** 쉬는 주로 정할 수 있는 주(`restCandidates`, 최근 것부터) */
  candidates: DateString[];
  restWeeks: DateString[];
  onToggle: (monday: DateString, isOn: boolean) => void;
  onClose: () => void;
}

/** 쉬는 주 스위치가 이만큼 넘으면 최근 둘만 두고 나머지는 접는다 */
const VISIBLE_REST = 3;

const shortDate = (date: DateString) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

/**
 * 최근 8주 리듬과 쉬는 주(스펙 4). 「지난 기록」 제목 옆 줄, 올라온 줄, 쉬는 주 줄, 톱니의 「쉬는 주」가 모두 이 시트를 연다.
 * 간 주는 달력 줄과 같은 파란 체크 점, 쉬는 주는 「쉼」, 안 간 주는 **비워 둔다**(빈자리를 세게 하지 않는다).
 * 스위치는 바로 반영한다. 확인도 토스트도 없다.
 */
export default function RhythmSheet(props: RhythmSheetProps) {
  return (
    <BottomSheet
      isOpen={props.isOpen}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
      label={props.title}
      height="hug"
      purpose="info"
    >
      {/* 열 때의 모양을 쥔다: 복귀 중에 「이번 주는 쉬어요」를 켜도 연 동안에는 시트 모양이 바뀌지 않는다 */}
      {props.isOpen ? <RhythmBody {...props} /> : null}
    </BottomSheet>
  );
}

function RhythmBody({ today, rhythm, title, isReturn, candidates, restWeeks, onToggle }: RhythmSheetProps) {
  const [frozen] = useState(() => ({ title, isReturn }));
  const thisMonday = startOfWeek(today);
  const lastMonday = addDays(thisMonday, -7);
  const weekName = (monday: DateString) =>
    monday === thisMonday ? '이번 주' : monday === lastMonday ? '지난주' : `${shortDate(monday)} 주`;
  const switchLabel = (monday: DateString) =>
    monday === thisMonday ? '이번 주는 쉬어요' : monday === lastMonday ? '지난주는 쉬었어요' : `${shortDate(monday)} 주는 쉬었어요`;

  const toggles = (list: DateString[]) =>
    list.map((monday) => (
      <Switch
        key={monday}
        label={switchLabel(monday)}
        description={`${shortDate(monday)} ~ ${shortDate(addDays(monday, 6))}`}
        value={restWeeks.includes(monday)}
        onChange={(isOn) => onToggle(monday, isOn)}
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
      />
    ));
  const shown = candidates.length <= VISIBLE_REST ? candidates : candidates.slice(0, 2);
  const folded = candidates.length <= VISIBLE_REST ? [] : candidates.slice(2);

  return (
    <VStack gap={6} padding={4}>
      <Heading level={2}>{frozen.title}</Heading>

      {!frozen.isReturn && rhythm !== null ? (
        <Grid columns={4} gap={3}>
          {rhythm.weeks.map((w) => (
            <VStack key={w.monday} gap={1} hAlign="center">
              <Text size="sm" color={w.went ? 'primary' : 'secondary'}>
                {weekName(w.monday)}
              </Text>
              {w.went ? (
                <StatusDot variant="accent" label={`${weekName(w.monday)} 갔어요`} icon={<Icon icon="check" size="xsm" />} />
              ) : w.isRest ? (
                <Text size="sm" color="secondary">
                  쉼
                </Text>
              ) : (
                <Text size="sm" color="disabled">
                  {' '}
                </Text>
              )}
            </VStack>
          ))}
        </Grid>
      ) : null}

      {candidates.length > 0 ? (
        <VStack gap={3}>
          <VStack gap={1}>
            <Heading level={3}>쉬는 주</Heading>
            <Text type="supporting">
              {frozen.isReturn ? '쉰 주는 빼고 셀게요. 숫자는 다녀온 뒤에 보여요.' : '부상이나 출장으로 쉬는 주는 빼고 셀게요.'}
            </Text>
          </VStack>
          {toggles(shown)}
          {folded.length > 0 ? (
            <Collapsible defaultIsOpen={false} trigger={<Text type="label">이전 주 {folded.length}개 더 보기</Text>}>
              <Reveal preset="drop" when="show">
                <VStack gap={3}>{toggles(folded)}</VStack>
              </Reveal>
            </Collapsible>
          ) : null}
        </VStack>
      ) : null}
    </VStack>
  );
}
