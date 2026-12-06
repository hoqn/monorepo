import { Fragment } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Banner } from '@astryxdesign/core/Banner';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Token } from '@astryxdesign/core/Token';
import type { Session } from '../types';
import { byId } from '../data/techniques';
import type { Queue } from '../lib/scheduler';
import type { DockPlan, PrimaryAction } from '../lib/primary-action';
import {
  addDays,
  formatDaysAhead,
  formatKoreanDate,
  formatShortDate,
  nextTrainingDate,
  startOfWeek,
  weekdayLabel,
  weekdayOf,
} from '../lib/date';

interface ThisWeekProps {
  today: string;
  plan: DockPlan;
  queue: Queue;
  sessions: Session[];
  trainingWeekdays: number[];
  saveFailed: boolean;
  onAction: (action: PrimaryAction) => void;
  onLogToday: () => void;
  onOpenSettings: () => void;
  onDownloadBackup: () => void;
}

function sessionSummary(session: Session): string {
  const named = session.techniqueIds.map((id) => byId(id)?.ko ?? id);
  const unknown = session.unknownNotes.length;
  if (named.length === 0) return unknown > 0 ? `이름 못 붙인 것 ${unknown}개` : '출석만 남겼어요';
  return unknown > 0 ? `${named.join(', ')} 외 ${unknown}개` : named.join(', ');
}

/** 지난 기록을 월요일 시작 주 단위로 묶는다. 최근 주가 위. */
function groupByWeek(sessions: Session[]): Array<{ weekStart: string; sessions: Session[] }> {
  const groups = new Map<string, Session[]>();
  [...sessions]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .forEach((s) => {
      const key = startOfWeek(s.date);
      groups.set(key, [...(groups.get(key) ?? []), s]);
    });
  return [...groups.entries()].map(([weekStart, list]) => ({ weekStart, sessions: list }));
}

/**
 * 「이번 주」. 한 주가 한 화면이다(설계 P3).
 * 0단계 범위: 주간 띠, 다음 할 일, 다음 수련, 지난 기록. 수련 목표·사범님께 물을 것·8주 리듬은 1단계.
 */
export default function ThisWeek({
  today,
  plan,
  queue,
  sessions,
  trainingWeekdays,
  saveFailed,
  onAction,
  onLogToday,
  onOpenSettings,
  onDownloadBackup,
}: ThisWeekProps) {
  const monday = startOfWeek(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const sessionDates = new Set(sessions.map((s) => s.date));
  /** 오늘을 포함한 다음 수련일 */
  const upcoming = nextTrainingDate(today, trainingWeekdays);
  /** 오늘 다음의 수련일(완료 상태 문구용) */
  const training = nextTrainingDate(addDays(today, 1), trainingWeekdays);
  const pending = new Set(sessions.filter((s) => s.organizedAt === undefined).map((s) => s.id));
  const weeks = groupByWeek(sessions);

  return (
    <VStack gap={5}>
      {saveFailed ? (
        <Banner
          status="error"
          title="저장 공간이 꽉 찼어요"
          description="백업을 내려받고 오래된 기록을 정리해 주세요"
          endContent={<Button label="백업 내려받기" size="lg" onClick={onDownloadBackup} />}
        />
      ) : null}

      {/* 주간 띠. 빈 날을 칠하지 않는다(설계 P3): 다녀온 날과 수련일에만 점을 찍는다. */}
      <HStack hAlign="between">
        {week.map((date) => {
          const went = sessionDates.has(date);
          const isTraining = trainingWeekdays.includes(weekdayOf(date));
          const isToday = date === today;
          return (
            <VStack key={date} gap={1} hAlign="center">
              <Text
                size="sm"
                weight={isToday ? 'bold' : 'normal'}
                color={went || isTraining || isToday ? 'primary' : 'disabled'}
              >
                {weekdayLabel(weekdayOf(date))}
              </Text>
              {went ? (
                <StatusDot variant="accent" label={`${formatShortDate(date)} 다녀왔어요`} />
              ) : isTraining ? (
                <StatusDot variant="neutral" label={isToday ? '오늘, 수련일' : `${formatShortDate(date)} 수련일`} />
              ) : (
                <Text size="sm" color="disabled">
                  {isToday ? '오늘' : '·'}
                </Text>
              )}
            </VStack>
          );
        })}
      </HStack>

      {/* 수련일이 아니면 Dock 대신 여기서 기록한다(설계 3-3). */}
      {plan.primary.kind !== 'log' ? (
        <Button label="도장 다녀왔어요" variant="ghost" size="lg" onClick={onLogToday} />
      ) : null}

      {plan.isAllDone ? (
        <Card padding={4}>
          <VStack gap={2}>
            <Heading level={2}>이번 주 할 일 끝</Heading>
            <Text type="large">
              {training === null
                ? '도장에 다녀오면 기록부터 남겨요'
                : `다음 수련은 ${weekdayLabel(weekdayOf(training))}요일, ${formatDaysAhead(today, training)}예요`}
            </Text>
          </VStack>
        </Card>
      ) : null}

      {plan.others.length > 0 ? (
        <List hasDividers header={<Text type="label">다음 할 일</Text>}>
          {plan.others.map((action) => (
            <ListItem
              key={action.kind}
              label={action.label}
              endContent={<Icon icon="chevronRight" />}
              onClick={() => onAction(action)}
            />
          ))}
        </List>
      ) : null}

      <List header={<Text type="label">다음 수련</Text>}>
        {trainingWeekdays.length === 0 ? (
          <ListItem
            label="도장 가는 요일을 알려 주세요"
            description="알려 주시면 수련 1~2일 전에 그 기술 카드를 앞당겨 꺼내 드려요"
            endContent={<Icon icon="chevronRight" />}
            onClick={onOpenSettings}
          />
        ) : (
          <ListItem
            label={upcoming === today || upcoming === null ? '오늘 도장 가는 날이에요' : formatKoreanDate(upcoming)}
            description={
              queue.boostedCount > 0
                ? `수련이 가까워서 ${queue.boostedCount}장을 앞당겨 넣었어요`
                : upcoming === null || upcoming === today
                  ? undefined
                  : formatDaysAhead(today, upcoming)
            }
            endContent={<Icon icon="chevronRight" />}
            onClick={onOpenSettings}
          />
        )}
      </List>

      {queue.deferredCount > 0 ? (
        <Text type="supporting">
          밀린 카드가 많아서 오늘은 중요한 것부터 {queue.cards.length}장만 볼게요. 나머지 {queue.deferredCount}장은 내일
          이어서 봐요.
        </Text>
      ) : null}

      {weeks.length === 0 ? (
        <EmptyState isCompact title="도장에 다녀오면 여기에 한 주가 쌓여요" />
      ) : (
        <Collapsible defaultIsOpen={false} trigger={<Text type="label">지난 기록 {sessions.length}</Text>}>
          <VStack gap={4}>
            {weeks.map(({ weekStart, sessions: list }) => (
              <Fragment key={weekStart}>
                <List
                  hasDividers
                  header={
                    <Text type="supporting">
                      {weekStart === monday ? '이번 주' : `${formatShortDate(weekStart)} 주`}
                    </Text>
                  }
                >
                  {list.map((s) => (
                    <ListItem
                      key={s.id}
                      label={formatKoreanDate(s.date)}
                      description={sessionSummary(s)}
                      endContent={pending.has(s.id) ? <Token label="정리 전" size="sm" /> : undefined}
                    />
                  ))}
                </List>
              </Fragment>
            ))}
          </VStack>
        </Collapsible>
      )}
    </VStack>
  );
}
