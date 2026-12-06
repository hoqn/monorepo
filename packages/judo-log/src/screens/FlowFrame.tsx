import type { ReactNode } from 'react';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader } from '@astryxdesign/core/Layout';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';

interface FlowFrameProps {
  /** 좌상단 「나중에」. 흐름에서 나가는 유일한 길이다(설계 3-2). */
  onExit: () => void;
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
export default function FlowFrame({ onExit, status, progress, actions, children }: FlowFrameProps) {
  return (
    <Layout
      height="fill"
      padding={3}
      header={
        <LayoutHeader label="흐름 머리" hasDivider={progress === undefined}>
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center">
              <Button label="나중에" variant="ghost" size="lg" onClick={onExit} />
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
      content={<LayoutContent padding={4}>{children}</LayoutContent>}
      footer={
        actions === undefined ? undefined : (
          <LayoutFooter label="흐름 행동" hasDivider>
            {actions}
          </LayoutFooter>
        )
      }
    />
  );
}
