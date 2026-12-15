import { useState } from 'react';
import { useUnsavedInput } from '../lib/unsaved-input';
import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import type { SparringPlan } from '../types';
import type { PlanAnswer } from '../lib/plan';
import FlowFrame from './FlowFrame';
import PlanAnswerChips, { answerFromChips, chipsFromAnswer } from './PlanChips';

interface PlanReflectProps {
  plan: SparringPlan;
  /** 수련일 */
  date: string;
  /** 진행 문구 「정리 3 / 3 · 대련 돌아보기」 */
  status: string;
  progress: { value: number; max: number };
  /** 고른 답. 건너뛰면 null(회고를 남기지 않는다) */
  onDone: (answer: PlanAnswer | null) => void;
  onExit: () => void;
}

/**
 * 정리 RP 「대련 돌아보기」(설계 6-5, 11-4). 기술 정리 다음, 정리 끝 앞.
 * 빠른 기록에서 답하지 않은 수련만 여기서 묻는다(`reflectPlanOf`, 스펙 8-2). 이미 답했으면 고치기는 기록 고치기에서.
 * 답하지 않고 넘어갈 수 있게 칩 아래에 「건너뛰기」를 둔다.
 */
export default function PlanReflect({ plan, status, progress, onDone, onExit }: PlanReflectProps) {
  const [chips, setChips] = useState(() => chipsFromAnswer(null));

  // 고른 칩은 저장 전이다. 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(lib/unsaved-input.ts)
  useUnsavedInput(true);
  return (
    <FlowFrame
      onExit={onExit}
      status={status}
      progress={{ ...progress, label: '정리 진행' }}
      actions={
        <Button
          label="정리 끝내기"
          variant="primary"
          size="lg"
          width="100%"
          onClick={() => onDone(answerFromChips(plan, chips))}
        />
      }
    >
      <VStack gap={5}>
        {plan.kind === 'moment' ? (
          // 그날 목표 문장은 흰 카드 안(스펙 11 2-4)
          <Card elevation="low" padding={4}>
            <VStack gap={1}>
              <Text type="supporting">그날 대련 목표</Text>
              <Text type="large" textWrap="balance">
                {plan.sentence}
              </Text>
            </VStack>
          </Card>
        ) : null}
        <PlanAnswerChips plan={plan} value={chips} onChange={setChips} withOtherMoments />
        <Button label="건너뛰기" variant="ghost" size="lg" width="100%" onClick={() => onDone(null)} />
      </VStack>
    </FlowFrame>
  );
}
