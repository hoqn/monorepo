import { useMemo, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';
import { Icon } from '@astryxdesign/core/Icon';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import type { AppState, PlanContent, PlanOrigin, SparringPlan } from '../types';
import type { PlanQuestionDraft } from '../lib/questions';
import {
  evaluatePlan,
  isSuggestionVisible,
  nextPlanChoices,
  suggestContext,
  verdictLine,
  type NextChoice,
} from '../lib/plan';
import { questionsForPlan, settlePlan, triggerParts } from '../lib/plan-materials';
import FlowFrame from './FlowFrame';

export type NextPlanResult =
  | { kind: 'commit'; content: PlanContent; origin: PlanOrigin; questions: PlanQuestionDraft[] }
  /** 「이 계획 한 번 더」. 떠 있던 제안을 넘긴 것이면 `dismiss` */
  | { kind: 'keep'; dismiss: boolean }
  | { kind: 'build'; route: NonNullable<NextChoice['route']> };

interface NextPlanProps {
  plan: SparringPlan;
  state: AppState;
  today: string;
  /** 제목 위 정리 끝 한 줄(`organizedCopy`의 status). 「정리 끝 · 카드 N장은 내일 복습에 나와요」 */
  doneLine: string;
  /** 이어서 할 복습 카드 수 */
  due: number;
  /** 다른 계획으로 바꾸면 볼 복습 카드 수. 지금 계획의 카드가 빠진다. 내 카드가 있는 날은 그 자리를 기본 카드가 채울 수 있다(`SEED_FILL`) */
  dueAfterChange: number;
  onConfirm: (result: NextPlanResult, thenReview: boolean) => void;
  onExit: () => void;
}

/**
 * 정리 R4 「다음 계획」(설계 3-2, 11-4). 정리 끝 화면(카드 N장이 생겼어요)을 대신한다. 그 알림은 제목 위 한 줄로 남는다(언제 복습에 나오는지까지).
 * 사다리 판정에 따라 선택지 2~3개, 위가 기본 선택이라 그대로 두면 푸터 1탭, 다른 것을 고르면 2탭이다.
 * 빈 칸 없이 조립된 후보는 여기서 바로 확정하고, 칸을 채워야 하면 계획 만들기로 간다.
 * 가이드 신호를 쓰는 후보(같은 기술의 다른 신호)가 있어 계획 만들기처럼 지연 로딩된다.
 */
export default function NextPlan({ plan, state, today, doneLine, due: dueNow, dueAfterChange, onConfirm, onExit }: NextPlanProps) {
  const { line, choices, isSuggested } = useMemo(() => {
    const verdict = evaluatePlan(plan, state.planChecks, today);
    const visible = isSuggestionVisible(plan, verdict, state.planChecks);
    const ctx = { ...suggestContext(state.plans, state.planChecks, state.sessions, today), triggersOf: triggerParts };
    return {
      line: verdictLine(plan, verdict),
      choices: nextPlanChoices(plan, visible ? verdict : { kind: 'keep', counted: 0 }, ctx, settlePlan),
      isSuggested: visible,
    };
  }, [plan, state.planChecks, state.plans, state.sessions, today]);

  const [selectedKey, setSelectedKey] = useState(choices[0]?.key ?? 'keep');
  const selected = choices.find((c) => c.key === selectedKey) ?? choices[0];
  const due = selected?.content !== undefined ? dueAfterChange : dueNow;
  const isBuild = selected?.route !== undefined;
  const primaryLabel = isBuild ? '계획 고르러 가기' : due > 0 ? `이 계획으로 · 이어서 복습 ${due}장` : '이 계획으로';

  const confirm = (thenReview: boolean) => {
    if (selected === undefined) return;
    if (selected.route !== undefined) {
      onConfirm({ kind: 'build', route: selected.route }, false);
    } else if (selected.content !== undefined && selected.origin !== undefined) {
      onConfirm(
        {
          kind: 'commit',
          content: selected.content,
          origin: selected.origin,
          questions: questionsForPlan(selected.content),
        },
        thenReview,
      );
    } else {
      onConfirm({ kind: 'keep', dismiss: isSuggested }, thenReview);
    }
  };

  return (
    <FlowFrame
      onExit={onExit}
      status="다음 계획"
      actions={
        <VStack gap={2}>
          <Button label={primaryLabel} variant="primary" size="lg" width="100%" onClick={() => confirm(due > 0)} />
          {!isBuild && due > 0 ? (
            <Button label="복습은 나중에" variant="ghost" size="lg" width="100%" onClick={() => confirm(false)} />
          ) : null}
        </VStack>
      }
    >
      <VStack gap={4}>
        {/*
          제목은 이 화면이 할 일(다음 계획 고르기)이다. 정리 끝 알림은 그 위 한 줄로 내렸다(디자인 라운드 6, 3-2).
          전에는 「카드 2장이 생겼어요」가 제목이라 무엇을 고르는 화면인지 선택 카드에서야 드러났다.
        */}
        <VStack gap={1}>
          <HStack gap={1} vAlign="center">
            <Icon icon="check" size="sm" color="secondary" />
            <Text type="supporting">{doneLine}</Text>
          </HStack>
          <Heading level={2}>다음 대련에는 어떤 계획으로 갈까요?</Heading>
          {line !== null ? <Text color="secondary">{line}</Text> : null}
        </VStack>
        <VStack gap={3}>
          {choices.map((c) => (
            <SelectableCard
              key={c.key}
              label={`${c.tag}: ${c.title}`}
              isSelected={c.key === selected?.key}
              onChange={() => setSelectedKey(c.key)}
              padding={4}
            >
              <VStack gap={1}>
                <HStack>
                  <Token label={c.tag} size="sm" color={c.kind === 'keep' ? 'gray' : 'blue'} />
                </HStack>
                <Text type="large" textWrap="balance">
                  {c.title}
                </Text>
                {c.note !== null ? <Text type="supporting">{c.note}</Text> : null}
              </VStack>
            </SelectableCard>
          ))}
        </VStack>
      </VStack>
    </FlowFrame>
  );
}
