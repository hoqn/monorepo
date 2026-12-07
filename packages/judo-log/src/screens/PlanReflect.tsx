import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import type { SparringPlan } from '../types';
import type { PlanAnswer } from '../lib/plan';
import { formatKoreanDate } from '../lib/date';
import FlowFrame from './FlowFrame';
import PlanAnswerChips, { answerFromChips, chipsFromAnswer } from './PlanChips';

interface PlanReflectProps {
  plan: SparringPlan;
  /** 수련일 */
  date: string;
  /** 탈의실(S4)에서 고른 답. 있으면 그 칩이 골라진 채로 나온다 */
  initial: PlanAnswer | null;
  onDone: (answer: PlanAnswer | null) => void;
  onExit: () => void;
}

/**
 * 정리 RP 「계획 돌아보기」(설계 6-5, 11-4). 기술 정리 다음, 다음 계획 앞.
 * 탈의실 답을 확인·고치고(0탭), 건너뛴 기록이면 여기서 처음 받는다. 「다른 순간에서도 하얘졌어요?」는 선택이다.
 */
export default function PlanReflect({ plan, date, initial, onDone, onExit }: PlanReflectProps) {
  const [chips, setChips] = useState(() => chipsFromAnswer(initial));

  return (
    <FlowFrame
      onExit={onExit}
      status={`${formatKoreanDate(date)} · 계획`}
      actions={
        <Button
          label="다음"
          variant="primary"
          size="lg"
          width="100%"
          onClick={() => onDone(answerFromChips(plan, chips))}
        />
      }
    >
      <VStack gap={5}>
        {plan.kind === 'moment' ? (
          <VStack gap={1}>
            <Text type="supporting">그날 계획</Text>
            <Text type="large" textWrap="balance">
              {plan.sentence}
            </Text>
          </VStack>
        ) : null}
        <PlanAnswerChips plan={plan} value={chips} onChange={setChips} withOtherMoments />
      </VStack>
    </FlowFrame>
  );
}
