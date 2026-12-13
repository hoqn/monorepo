import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { MOMENTS, type Moment, type SparringPlan } from '../types';
import { BLANK_MOMENT_LABEL, BLANK_UNSURE_LABEL, reachChoices, type PlanAnswer } from '../lib/plan';

/**
 * 계획 회고 칩(설계 6-2·6-3). 탈의실 빠른 기록(S4)과 정리 「계획 돌아보기」(RP)가 같이 쓴다.
 * - 순간 계획: 「어디까지 갔어요?」 하나만(다시 누르면 풀린다). 잘 된 것부터 위에.
 * - 관찰 계획: 「오늘 어디서 제일 하얘졌어요?」 여러 개. 「잘 모르겠어요」는 빈 배열로 남는다.
 * 막힘 칩 뒤에 위로·평가 문구를 붙이지 않는다.
 */

/** 화면이 쥐는 칩 상태. 관찰 계획의 「잘 모르겠어요」를 「안 고름」과 가르려고 따로 둔다 */
export interface PlanChipState {
  reach: PlanAnswer['reach'];
  blankMoments: Moment[];
  isUnsure: boolean;
}

export const EMPTY_CHIPS: PlanChipState = { reach: null, blankMoments: [], isUnsure: false };

export function chipsFromAnswer(answer: PlanAnswer | null): PlanChipState {
  if (answer === null) return EMPTY_CHIPS;
  return { reach: answer.reach, blankMoments: answer.blankMoments, isUnsure: answer.reach === null && answer.blankMoments.length === 0 };
}

/** 칩 상태 → 저장할 답. 아무것도 안 골랐으면 null(회고 아님) */
export function answerFromChips(plan: SparringPlan, chips: PlanChipState): PlanAnswer | null {
  if (plan.kind === 'observe') {
    if (chips.blankMoments.length === 0 && !chips.isUnsure) return null;
    return { reach: null, blankMoments: chips.blankMoments };
  }
  if (chips.reach === null && chips.blankMoments.length === 0) return null;
  return { reach: chips.reach, blankMoments: chips.blankMoments };
}

function MomentChips({
  value,
  exclude,
  isUnsure,
  onChange,
}: {
  value: Moment[];
  exclude?: Moment;
  /** 있으면 「잘 모르겠어요」 칩을 둔다(관찰 계획) */
  isUnsure?: boolean;
  onChange: (moments: Moment[], isUnsure: boolean) => void;
}) {
  return (
    <HStack gap={2} wrap="wrap">
      {MOMENTS.filter((m) => m !== exclude).map((m) => (
        <ToggleButton
          key={m}
          label={BLANK_MOMENT_LABEL[m]}
          size="lg"
          isPressed={value.includes(m)}
          onPressedChange={(on) =>
            onChange(on ? MOMENTS.filter((x) => x === m || value.includes(x)) : value.filter((x) => x !== m), false)
          }
        />
      ))}
      {isUnsure !== undefined ? (
        <ToggleButton
          label={BLANK_UNSURE_LABEL}
          size="lg"
          isPressed={isUnsure}
          onPressedChange={(on) => onChange([], on)}
        />
      ) : null}
    </HStack>
  );
}

interface PlanAnswerChipsProps {
  plan: SparringPlan;
  value: PlanChipState;
  onChange: (next: PlanChipState) => void;
  /** 회고 RP: 「다른 순간에서도 하얘졌어요? (선택)」을 더 묻는다 */
  withOtherMoments?: boolean;
  /** 고치기: 지난 기록의 답이라 「오늘」 대신 「그날」로 묻는다(스펙 8-5) */
  isPast?: boolean;
}

export default function PlanAnswerChips({
  plan,
  value,
  onChange,
  withOtherMoments = false,
  isPast = false,
}: PlanAnswerChipsProps) {
  if (plan.kind === 'observe') {
    return (
      <VStack gap={2}>
        <Text type="label">{isPast ? '그날' : '오늘'} 대련에서 언제 제일 얼어붙었어요?</Text>
        <MomentChips
          value={value.blankMoments}
          isUnsure={value.isUnsure}
          onChange={(blankMoments, isUnsure) => onChange({ ...value, blankMoments, isUnsure })}
        />
      </VStack>
    );
  }
  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <Text type="label">어디까지 갔어요?</Text>
        <HStack gap={2} wrap="wrap">
          {reachChoices(plan).map((c) => (
            <ToggleButton
              key={c.reach}
              label={c.label}
              size="lg"
              isPressed={value.reach === c.reach}
              onPressedChange={(on) => onChange({ ...value, reach: on ? c.reach : null })}
            />
          ))}
        </HStack>
      </VStack>
      {withOtherMoments ? (
        <VStack gap={2}>
          <Text type="label">또 얼어붙은 때가 있었어요? (선택)</Text>
          <MomentChips
            value={value.blankMoments}
            exclude={plan.moment}
            onChange={(blankMoments) => onChange({ ...value, blankMoments })}
          />
        </VStack>
      ) : null}
    </VStack>
  );
}
