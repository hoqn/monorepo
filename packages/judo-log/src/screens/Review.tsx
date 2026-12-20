import { useEffect, useMemo, useRef, useState } from 'react';
import { useScrollTopOn } from '../components/ScrollMemory';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card as XCard } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import type { Card, Grade, SparringPlan } from '../types';
import { byId } from '../data/techniques';
import { nextIntervalDays } from '../lib/scheduler';
import { CARD_TONE, CARD_TYPE_LABEL } from '../data/card-tone';
import { planCaveats } from '../lib/plan';
import { originLine } from '../lib/origin-line';
import { createGlosser } from '../lib/term-gloss';
import FlowFrame from './FlowFrame';
import { Reveal } from '../components/Motion';
import { hideKanji } from '../lib/name-display';
import { formatMonthDay } from '../lib/date';
import StepList from '../components/StepList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { useStepCardView } from '../lib/step-card-view';
import { MINE_TAG } from '../components/tag-styles';
import { APP_TOKENS } from '../design-tokens';

/** 앞면 문장: 홈 첫 카드 제목과 같은 크기(26px, 320에서 24px) */
const FRONT = { fontSize: APP_TOKENS.homeTitleSize } as const;
/** 떠올리기 남은 초: 크기 그대로, 남색 */
const TIMER = { color: 'var(--color-text-accent)' } as const;
/** 내가 쓴 뒷면은 적은 줄바꿈을 그대로 */
const PRE_LINE = { whiteSpace: 'pre-line' } as const;

/** 기획서 5장 — 심상 카드는 30초. 프로토타입의 10초는 데모용이었다. */
const MENTAL_SECONDS = 30;

// 학습 평가에 destructive를 쓰지 않는다(설계 P2). 잊은 건 실패가 아니라 다시 볼 거리다.
const GRADES: Array<{ label: string; variant: 'secondary' | 'primary'; value: Grade }> = [
  { label: '다시 볼래요', variant: 'secondary', value: 0 },
  { label: '애매해요', variant: 'secondary', value: 1 },
  { label: '기억나요', variant: 'primary', value: 2 },
];

interface ReviewProps {
  cards: Card[];
  index: number;
  /** 대련 계획 카드의 뒷면(힘 줄 곳·출처)은 계획에서 읽는다 */
  plans: SparringPlan[];
  /**
   * 다 봤을 때(`reviewDone`). 설명은 가장 가까운 다음 복습(`nextReviewDay`) 「내일 복습 N장이 기다려요」.
   * 「이번 주」와 같은 계산이라, 더 볼 카드가 있으면(`more`) 그 장수를 말하고 「이어서 복습 N장」을 둔다(복습 흐름 1)
   */
  done: { description: string; more: number };
  /** 끝 화면의 「이어서 복습 N장」 */
  onMore: () => void;
  onGrade: (card: Card, grade: Grade) => void;
  /** 끝에 다시 나온 장의 「봤어요」(스펙 8-6). 평가가 아니다 */
  onSeenAgain: (card: Card) => void;
  /** 「다시 볼래요」 자리(`repeatInReview`): 'can'이면 이 복습 끝에 한 번 더, 'again'이면 다시 나온 그 장(스펙 8-6) */
  repeatOf: (cardId: string) => 'can' | 'again' | null;
  /** 활성 계획 카드를 다 떠올렸다(「다음」). 평가가 없다 */
  onRehearsed: (card: Card) => void;
  /** 답을 연 뒤 「○○ 영상과 설명 보기」(스펙 7-1). 상세에서 돌아오면 `revealedCardId` 카드는 답이 열린 채다 */
  onOpenTechnique: (techniqueId: string, cardId: string) => void;
  /** 「사범님 답」 카드의 질문에서 답 들은 날(스펙 14 5장). 질문이 없으면 undefined */
  answeredOn?: (questionId: string) => string | undefined;
  revealedCardId?: string;
  onExit: () => void;
}

export default function Review({
  cards,
  index,
  plans,
  done,
  onMore,
  onGrade,
  onSeenAgain,
  repeatOf,
  onRehearsed,
  onOpenTechnique,
  answeredOn,
  revealedCardId,
  onExit,
}: ReviewProps) {
  const [isRevealed, setIsRevealed] = useState(false);
  /** 흐름에 들어올 때 본 첫 카드. 그 카드는 FlowFrame이 아래에서 올려 주므로 옆 움직임을 겹치지 않는다 */
  const [firstIndex] = useState(index);
  const [seconds, setSeconds] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const card = cards[index];
  // 다음 카드(주소는 그대로)는 맨 위에서 시작한다
  useScrollTopOn(String(index));
  const tech = useMemo(() => (card?.techniqueId === undefined ? undefined : byId(card.techniqueId)), [card]);
  /** 단계 카드는 기술 화면과 같은 가이드 단계로(10차 써 보기 4). 저장된 앞면 대신 */
  const stepView = useStepCardView(card, tech);
  const isMental = card?.type === '심상';
  const isWritten = card?.type === '내 메모' || card?.type === '사범님 답';
  const answeredDate =
    card?.type === '사범님 답' && card.questionId !== undefined ? answeredOn?.(card.questionId) : undefined;
  const writtenLine =
    card?.type === '내 메모' && card.memoDate !== undefined
      ? `${card.memoDate}에 쓴 거예요`
      : answeredDate !== undefined
        ? `${formatMonthDay(answeredDate)}에 들은 답이에요`
        : null;
  const plan = card?.planId === undefined ? undefined : plans.find((p) => p.id === card.planId);
  /**
   * 활성 계획 카드는 간격 반복을 따르지 않아 세 평가와 「N일 후」가 실제와 다르다. 그래서 「다음」 하나만 둔다.
   * 졸업한 계획의 카드는 보통 심상 카드처럼 평가한다.
   */
  const isRehearsal = plan?.status === 'active';

  // 상세에 다녀온 카드는 답을 연 채로 돌아온다(심상 카드도 시간을 다시 세지 않는다)
  const isReturning = card !== undefined && card.id === revealedCardId;
  useEffect(() => {
    setIsRevealed(isReturning);
    setSeconds(isMental && !isReturning ? MENTAL_SECONDS : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 카드가 바뀔 때만 다시 정한다
  }, [index, isMental]);

  useEffect(() => {
    if (seconds === null) return undefined;
    if (seconds <= 0) {
      setIsRevealed(true);
      return undefined;
    }
    timer.current = setTimeout(() => setSeconds((v) => (v === null ? null : v - 1)), 1000);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [seconds]);

  if (card === undefined) {
    return (
      <FlowFrame
        onExit={onExit}
        // 끝난 화면이라 왼쪽 위는 「나중에」가 아니라 「닫기」(정리 끝 화면과 같게, 6차 써 보기)
        exitLabel="닫기"
        actions={
          <VStack gap={2}>
            {done.more > 0 ? (
              <Button label={`이어서 복습 ${done.more}장`} variant="primary" size="lg" width="100%" onClick={onMore} />
            ) : null}
            <Button
              label="이번 주로"
              variant={done.more > 0 ? 'secondary' : 'primary'}
              size="lg"
              width="100%"
              onClick={onExit}
            />
          </VStack>
        }
      >
        <EmptyState title="오늘 몫은 끝났어요" description={done.description} />
      </FlowFrame>
    );
  }

  const frontText = stepView === null ? card.front : stepView === 'loading' ? '' : stepView.front;
  const repeat = repeatOf(card.id);
  const intervalLabel = (value: Grade) => {
    if (value === 0 && repeat === 'can') return '이따 한 번 더';
    return `${nextIntervalDays(card.step, value)}일 후`;
  };

  const grade = (value: Grade) => {
    onGrade(card, value);
  };

  const actions = isRevealed && isRehearsal ? (
    <Button label="다음" variant="primary" size="lg" width="100%" onClick={() => onRehearsed(card)} />
  ) : isRevealed && repeat === 'again' ? (
    // 끝에 다시 나온 장: 몇 분 뒤 다시 맞힌 것은 하루 뒤 기억의 증거가 아니라 고를 것이 없다. 다음은 늘 1일 후(스펙 8-6, Z씨 결정)
    <VStack gap={1} hAlign="center" width="100%">
      <Button label="봤어요" variant="primary" size="lg" width="100%" onClick={() => onSeenAgain(card)} />
      <Text size="sm" color="secondary">
        내일 다시 나와요
      </Text>
    </VStack>
  ) : isRevealed ? (
    <HStack gap={2}>
      {GRADES.map((option) => (
        <VStack key={option.value} gap={1} hAlign="center" width="100%">
          <Button label={option.label} variant={option.variant} size="lg" width="100%" onClick={() => grade(option.value)} />
          {/* 다음 복습 시점을 미리 보여줘야 사용자가 시스템을 신뢰한다. 「다시 볼래요」는 이 복습 끝에 한 번 더(스펙 8-6) */}
          <Text size="sm" color="secondary">
            {intervalLabel(option.value)}
          </Text>
        </VStack>
      ))}
    </HStack>
  ) : (
    <Button
      label={isMental ? '다 떠올렸어요' : '답 확인'}
      variant="primary"
      size="lg"
      width="100%"
      onClick={() => setIsRevealed(true)}
    />
  );

  return (
    <FlowFrame
      onExit={onExit}
      status={`${index + 1} / ${cards.length}`}
      progress={{ value: index + 1, max: cards.length, label: '복습 진행' }}
      actions={actions}
    >
      {/* 다음 카드는 오른쪽에서 짧게 들어온다(앞으로 넘긴다는 방향). 평가 버튼은 아래 고정이라 움직이지 않는다. */}
      <Reveal key={index} preset="next" isEnabled={index !== firstIndex}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="center">
            <HStack gap={1} vAlign="center">
              {/* 모두 옅은 남색, 「내 메모」만 「내 것」 테두리 꼴(스펙 11 2-2) */}
              <Token
                label={plan !== undefined ? '대련 목표' : CARD_TYPE_LABEL[card.type]}
                style={plan === undefined && CARD_TONE[card.type] === 'mine' ? MINE_TAG : undefined}
              />
              {/* 기본 카드에만 표시한다. 내 카드가 기본이라 표시가 없다(스펙 6-4) */}
              {card.isSeed === true ? <Token color="gray" size="sm" label="기본 카드" /> : null}
            </HStack>
          </HStack>

          {isMental && !isRevealed ? (
            // 눈 감으라고 시켰으니 볼 게 없어야 한다 — 남은 시간만 크게 띄운다.
            <VStack gap={6} hAlign="center" paddingBlock={8}>
              {plan !== undefined ? (
                <VStack gap={2} hAlign="center">
                  <Heading level={2} type="display-3" justify="center" textWrap="balance">
                    {frontText}
                  </Heading>
                  <Text justify="center">판이 시작되는 장면부터 세 번 그려 보세요</Text>
                </VStack>
              ) : (
                <Heading level={1} justify="center" style={FRONT}>
                  {frontText}
                </Heading>
              )}
              <Heading level={1} type="display-2" style={TIMER}>
                {seconds}초
              </Heading>
              <Text color="secondary" justify="center">
                눈 감고 동작을 떠올려 봐요. 0초가 되면 넘어가요
              </Text>
            </VStack>
          ) : (
            <VStack gap={5}>
              {/* 앞면 문장이 복습 화면의 주인공: 카드 큰 문장 크기(스펙 11 2-2) */}
              <Heading level={1} style={FRONT}>
                {frontText}
              </Heading>

              {isRevealed ? (
                <Reveal preset="drop">
                  {/* 뒤집은 카드: 미색 위 흰 카드(스펙 11 2-2) */}
                  <XCard elevation="low" padding={5}>
                    {stepView === 'loading' ? (
                      <Skeleton height={APP_TOKENS.skeletonMedium} />
                    ) : stepView !== null ? (
                      <StepList steps={stepView.steps.map((step) => ({ key: step, label: step }))} />
                    ) : plan !== undefined ? (
                      <PlanBack plan={plan} isRehearsal={isRehearsal} />
                    ) : card.type === '심상' ? (
                      <Text type="large">얼마나 선명했어요?</Text>
                    ) : (
                      <VStack gap={2}>
                        {/* 내가 쓴 글(「내 메모」·「사범님 답」)은 한자 숨기기를 거치지 않고 줄바꿈 그대로(스펙 14 5장) */}
                        {isWritten ? (
                          <Text type="large" style={PRE_LINE}>
                            {card.back ?? ''}
                          </Text>
                        ) : (
                          <Text type="large">{hideKanji(card.back ?? '')}</Text>
                        )}
                        {writtenLine !== null ? (
                          <Text size="sm" color="secondary">
                            {writtenLine}
                          </Text>
                        ) : null}
                      </VStack>
                    )}
                  </XCard>
                  {/* 답을 본 뒤에만: 떠올리기 전에 상세를 보면 인출 연습이 사라진다 */}
                  {tech !== undefined ? (
                    <Button
                      label={`${tech.ko} 영상과 설명 보기`}
                      variant="ghost"
                      size="lg"
                      width="100%"
                      onClick={() => onOpenTechnique(tech.id, card.id)}
                    />
                  ) : null}
                </Reveal>
              ) : (
                <Text color="secondary">머릿속으로 먼저 떠올려 보고 답을 확인해요</Text>
              )}
              {/* 마지막 카드(N/N)에는 이어질 자리가 없다(6차 써 보기) */}
              {index > 0 && index % 5 === 0 && index < cards.length - 1 ? <Text type="supporting">여기서 끊어도 돼요. 다음에 이 자리부터 이어져요.</Text> : null}
            </VStack>
          )}
        </VStack>
      </Reveal>
    </FlowFrame>
  );
}

/** 대련 계획 카드의 뒷면: 힘 줄 곳(있으면)과 출처 줄(설계 9장). 문장이 하지 말 것이거나 확인 전 신호면 그 말도 함께 */
function PlanBack({ plan, isRehearsal }: { plan: SparringPlan; isRehearsal: boolean }) {
  const gloss = createGlosser();
  const part = plan.cue ?? plan.response ?? plan.trigger ?? plan.grip;
  const source = originLine(part?.origin ?? plan.followOrigin);
  return (
    <VStack gap={2}>
      {plan.cue !== undefined ? <Text type="large">힘은 · {gloss(plan.cue.text)}</Text> : null}
      {planCaveats(plan).map((c) => (
        <Text key={c}>{c}</Text>
      ))}
      <Text type={isRehearsal ? 'body' : 'large'}>
        {isRehearsal ? '나머지 순간은 버티기만 해도 돼요' : '얼마나 선명했어요?'}
      </Text>
      {source !== null ? <Text type="supporting">{source}</Text> : null}
    </VStack>
  );
}
