import type { ReactNode } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Center } from '@astryxdesign/core/Center';
import { Text } from '@astryxdesign/core/Text';
import { APP_TOKENS } from '../design-tokens';

/** 번호 원: 24px, 남색 옅은 바탕, 남색 숫자 700(스펙 10 2-4). 글 첫 줄 가운데에 맞춘다 */
const NUMBER = {
  flex: 'none',
  width: APP_TOKENS.stepNumberSize,
  height: APP_TOKENS.stepNumberSize,
  marginBlockStart: `calc((1lh - ${APP_TOKENS.stepNumberSize}) / 2)`,
  borderRadius: 'var(--radius-full)',
  backgroundColor: 'var(--color-accent-muted)',
  color: 'var(--color-text-accent)',
  fontWeight: 'var(--font-weight-bold)',
  fontSize: 'var(--font-size-sm)',
} as const;

/**
 * 번호 붙은 단계. 상자 없이 번호 원 + 본문(행간 1.65), 단계 사이 16px.
 * 화면 낭독기에는 목록(몇 개 중 몇 번째)으로 읽힌다.
 */
export default function StepList({
  steps,
  gap = 4,
}: {
  steps: Array<{ key: string; label: ReactNode; description?: ReactNode }>;
  /** 단계 사이. 기본 16px, 기본기 영상 순서처럼 짧은 줄은 12px(3) */
  gap?: 3 | 4;
}) {
  return (
    <VStack gap={gap} role="list">
      {steps.map((step, i) => (
        <HStack key={step.key} gap={3} vAlign="start" role="listitem">
          <Center style={NUMBER} aria-hidden="true">
            {i + 1}
          </Center>
          <VStack gap={0}>
            <Text>{step.label}</Text>
            {step.description !== undefined ? <Text type="supporting">{step.description}</Text> : null}
          </VStack>
        </HStack>
      ))}
    </VStack>
  );
}
