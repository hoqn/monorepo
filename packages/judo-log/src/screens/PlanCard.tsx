import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Banner } from '@astryxdesign/core/Banner';
import { Token } from '@astryxdesign/core/Token';
import { APP_TOKENS } from '../design-tokens';
import type { InstructorQuestion, SparringPlan } from '../types';
import { PLAN_ACTION_LABEL } from '../lib/primary-action';
import { MOMENT_LABEL, OBSERVE_SENTENCE, ladderPosition, planCaveats } from '../lib/plan';
import { createGlosser } from '../lib/term-gloss';

/** 홈 첫 카드 제목: 26px(320에서 24px), 굵기 800은 그대로(2차 손질 2) */
const HOME_TITLE = { fontSize: APP_TOKENS.homeTitleSize } as const;
/** 「대련 목표 정하기」: 옅은 남색 바탕에 남색 글자로 채운 단추. 아래 Dock 주 단추보다 약하고 테두리 단추보다 강하게 */
const TONAL_BUTTON = {
  backgroundColor: APP_TOKENS.tonalButtonBg,
  borderColor: 'transparent',
  color: APP_TOKENS.tonalButtonText,
} as const;

export interface PlanSuggestionView {
  title: string;
  description: string;
  action: string;
}

interface PlanCardProps {
  /** 활성 계획. 없으면 빈 카드 */
  plan: SparringPlan | undefined;
  /** 이번 주에 「계획 없이」를 골랐나 */
  isPlanOff: boolean;
  /** 가장 최근 회고 한 줄(「지난 대련에서 한 번 걸어 봤어요」) */
  lastLine: string | null;
  /** 판정 제안(next·easier·fill·pick). 「한 번 더」로 넘겼으면 없다 */
  suggestion: PlanSuggestionView | null;
  /** ask 꼴이면 그 계획에 담긴 열린 질문 */
  askQuestion: InstructorQuestion | undefined;
  /** Dock 주 버튼이 이미 「대련 계획 세우기」면 카드에 같은 버튼을 두지 않는다 */
  isDockPlan: boolean;
  onBuild: () => void;
  onChange: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
  /** 복귀 중(스펙 4). 계획 대신 「다시 왔네요」 카드 */
  isReturn?: boolean;
  onOpenBasics?: () => void;
  onRestThisWeek?: () => void;
}

/**
 * 이번 주 맨 위 「대련 계획」 카드(설계 4-1, 11-1). 출근길에 앱을 열면 첫 줄에서 문장을 읽고 닫을 수 있게.
 * 사다리 위치는 「2 / 4」 글자로만, 횟수·비율·진행 막대는 쓰지 않는다(성적표가 되지 않게).
 */
export default function PlanCard({
  plan,
  isPlanOff,
  lastLine,
  suggestion,
  askQuestion,
  isDockPlan,
  onBuild,
  onChange,
  onAcceptSuggestion,
  onDismissSuggestion,
  isReturn = false,
  onOpenBasics,
  onRestThisWeek,
}: PlanCardProps) {
  // 복귀 중: 환영은 Token 한 번. 할 일(낙법, 가볍게)이 바로 보이게 한다. 쉬기 전 계획은 바꾸지 않고 한 줄로만 보인다
  if (isReturn) {
    return (
      <Card padding={5} elevation="med">
        <VStack gap={3}>
          <HStack>
            <Token label="다시 왔네요" size="sm" />
          </HStack>
          <Text type="display-3" textWrap="balance" style={HOME_TITLE}>
            낙법과 기본 연결만
          </Text>
          {plan?.kind === 'moment' ? <Text type="supporting">쉬기 전 목표 · {plan.sentence}</Text> : null}
          <HStack gap={2} wrap="wrap">
            <Button label="기본기 보기" variant="secondary" size="lg" onClick={onOpenBasics} />
            <Button label="이번 주는 쉬어요" variant="ghost" size="lg" onClick={onRestThisWeek} />
          </HStack>
        </VStack>
      </Card>
    );
  }

  const buildButton = isDockPlan ? null : (
    <Button label={PLAN_ACTION_LABEL} variant="secondary" size="lg" width="100%" style={TONAL_BUTTON} onClick={onBuild} />
  );

  if (plan === undefined) {
    return (
      <Card padding={5} elevation="med">
        <VStack gap={3}>
          <HStack>
            <Token label="대련 목표" size="sm" />
          </HStack>
          <Text type="large">{isPlanOff ? '이번 주는 목표 없이 가요' : '아직 대련 목표가 없어요'}</Text>
          {buildButton}
        </VStack>
      </Card>
    );
  }

  if (plan.kind === 'observe') {
    return (
      <Card padding={5} elevation="med">
        <VStack gap={3}>
          <HStack>
            <Token label="대련 목표 · 봐 두기" size="sm" />
          </HStack>
          {/* 관찰 계획 문장은 앱이 정한 문장이다. 예전에 저장된 「하얘지는지」도 지금 말로 보인다(스펙 8-3) */}
          <Text type="display-3" textWrap="balance" style={HOME_TITLE}>
            {OBSERVE_SENTENCE}
          </Text>
          <Text type="supporting">대련 뒤에 기록할 때 하나만 물어볼게요</Text>
          {suggestion !== null ? (
            <SuggestionBanner {...suggestion} onAccept={onAcceptSuggestion} onDismiss={onDismissSuggestion} />
          ) : null}
          {suggestion === null ? (buildButton ?? null) : null}
        </VStack>
      </Card>
    );
  }

  const ladder = ladderPosition(plan);
  // 용어 데이터에 있는 일본어 용어는 카드에서 처음 나올 때 괄호로 풀어 준다(표시만, 저장된 문장은 그대로)
  const gloss = createGlosser();
  const sentence = gloss(plan.sentence);
  const cue = plan.cue !== undefined ? gloss(plan.cue.text) : undefined;
  const head =
    plan.kind === 'return'
      ? '다시 왔네요'
      : `대련 목표 · ${plan.moment !== undefined ? MOMENT_LABEL[plan.moment] : ''}`;

  return (
    <Card padding={5} elevation="med">
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center">
          <Token label={head} size="sm" />
          {ladder !== null ? (
            <Text type="supporting" hasTabularNumbers>
              {ladder.total}단계 중 {ladder.step}단계
            </Text>
          ) : null}
        </HStack>
        <VStack gap={1}>
          <Text type="display-3" textWrap="balance" style={HOME_TITLE}>
            {sentence}
          </Text>
          {cue !== undefined ? <Text type="supporting">힘은 · {cue}</Text> : null}
          {planCaveats(plan).map((c) => (
            <Text key={c} type="supporting">
              {c}
            </Text>
          ))}
          {plan.isEdited ? <Text type="supporting">내 말로 고침</Text> : null}
        </VStack>
        {plan.kind === 'moment' ? <Text type="supporting">나머지 순간은 버티기만 해도 돼요</Text> : null}
        {askQuestion !== undefined ? <Text type="supporting">물을 것 · {askQuestion.text}</Text> : null}
        {lastLine !== null ? <Text>{lastLine}</Text> : null}
        {suggestion !== null ? (
          <SuggestionBanner {...suggestion} onAccept={onAcceptSuggestion} onDismiss={onDismissSuggestion} />
        ) : null}
        {plan.kind === 'moment' ? (
          // ghost는 안쪽 여백만큼 글자가 문장 줄에서 들여 써져 떠 보였다. secondary로 왼쪽 끝을 문장과 맞춘다(라운드 6).
          <HStack>
            <Button label="바꾸기" variant="secondary" size="lg" onClick={onChange} />
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

/** 제안은 여기와 회고 R4에만 보인다. Dock·토스트·알림으로 띄우지 않는다(설계 7-3). */
function SuggestionBanner({
  title,
  description,
  action,
  onAccept,
  onDismiss,
}: PlanSuggestionView & { onAccept: () => void; onDismiss: () => void }) {
  return (
    <Banner status="info" title={title} description={description} collapsible={false}>
      <HStack gap={2} wrap="wrap">
        <Button label={action} variant="primary" size="lg" onClick={onAccept} />
        <Button label="한 번 더" variant="ghost" size="lg" onClick={onDismiss} />
      </HStack>
    </Banner>
  );
}
