import { createContext, useContext, useState, type ReactNode } from 'react';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader } from '@astryxdesign/core/Layout';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { FLOW_ENTRY_WINDOW_MS, FlowEntryContext, Reveal, type RevealPreset } from '../components/Motion';

/** 방금 건너뛴 것 + 「되돌리기」. 흐름이 다음 화면으로 넘어가도 같은 자리(행동 버튼 바로 위)에 한 번 남는다. */
export interface FlowNotice {
  text: string;
  onUndo: () => void;
}

export const FlowNoticeContext = createContext<FlowNotice | null>(null);

interface FlowFrameProps {
  /** 좌상단 「나중에」. 흐름에서 나가는 유일한 길이다(설계 3-2). */
  onExit: () => void;
  /** 좌상단 단추 이름. 끝난 화면(정리 끝)은 「닫기」(복습 흐름 6) */
  exitLabel?: string;
  /** 우상단에 쓰는 진행 문구(「정리 1 / 2」, 「3 / 12」, 날짜) */
  status?: string;
  /** 진행 막대. 값이 있으면 머리 아래에 깐다. */
  progress?: { value: number; max: number; label: string };
  /** 흐름의 행동 버튼. Dock 자리(엄지 존)에 고정한다(설계 3-2, 9-3·9-4). */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * 정리·복습 같은 전체 화면 흐름의 틀. TopNav와 Dock 대신 이 틀이 위·아래를 맡는다.
 * 위: 「나중에」 + 진행. 가운데: 스크롤되는 본문. 아래: 그 흐름의 행동 버튼.
 */
export default function FlowFrame({ onExit, exitLabel = '나중에', status, progress, actions, children }: FlowFrameProps) {
  /**
   * 본문만 움직인다(디자인 라운드 6, 3-7). 흐름에 막 들어왔으면 아래에서(rise), 흐름 안에서 다음 단계 화면이 새로
   * 그려지면 오른쪽에서(next). 처음 그려질 때 한 번 정하고 바꾸지 않는다. 머리와 행동 버튼은 제자리.
   */
  const enteredAt = useContext(FlowEntryContext);
  const notice = useContext(FlowNoticeContext);
  const [preset] = useState<RevealPreset>(() =>
    performance.now() - enteredAt < FLOW_ENTRY_WINDOW_MS ? 'rise' : 'next',
  );
  return (
    <Layout
      height="fill"
      padding={3}
      header={
        <LayoutHeader label="흐름 머리" hasDivider={false}>
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center">
              <Button label={exitLabel} variant="ghost" size="lg" onClick={onExit} />
              {status !== undefined ? (
                <Text color="secondary" hasTabularNumbers>
                  {status}
                </Text>
              ) : null}
            </HStack>
            {progress !== undefined ? (
              <ProgressBar label={progress.label} isLabelHidden value={progress.value} max={progress.max} />
            ) : null}
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={4}>
          <Reveal preset={preset}>{children}</Reveal>
        </LayoutContent>
      }
      footer={
        actions === undefined ? undefined : (
          <LayoutFooter label="흐름 행동" hasDivider>
            <VStack gap={notice === null ? 0 : 2}>
              {/* 화면 낭독기가 줄이 생기는 순간을 읽도록 자리는 늘 그려 둔다 */}
              <VStack role="status">
                {notice === null ? null : (
                  <HStack hAlign="between" vAlign="center" gap={2}>
                    <Text type="supporting">{notice.text}</Text>
                    <Button label="되돌리기" variant="ghost" size="lg" onClick={notice.onUndo} />
                  </HStack>
                )}
              </VStack>
              {actions}
            </VStack>
          </LayoutFooter>
        )
      }
    />
  );
}
