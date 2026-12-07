import { useEffect, useMemo, useRef, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card as XCard } from '@astryxdesign/core/Card';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import type { Card, Grade } from '../types';
import { byId } from '../data/techniques';
import { nextIntervalDays } from '../lib/scheduler';
import { CARD_TONE } from '../data/card-tone';
import FlowFrame from './FlowFrame';
import { Reveal } from '../components/Motion';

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
  onGrade: (card: Card, grade: Grade) => void;
  onExit: () => void;
}

export default function Review({ cards, index, onGrade, onExit }: ReviewProps) {
  const [isRevealed, setIsRevealed] = useState(false);
  /** 흐름에 들어올 때 본 첫 카드. 그 카드는 FlowFrame이 아래에서 올려 주므로 옆 움직임을 겹치지 않는다 */
  const [firstIndex] = useState(index);
  const [seconds, setSeconds] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const card = cards[index];
  const tech = useMemo(() => (card?.techniqueId === undefined ? undefined : byId(card.techniqueId)), [card]);
  const isMental = card?.type === '심상';

  useEffect(() => {
    setIsRevealed(false);
    setSeconds(isMental ? MENTAL_SECONDS : null);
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
        actions={<Button label="이번 주로" variant="primary" size="lg" width="100%" onClick={onExit} />}
      >
        <EmptyState title="오늘 몫은 끝났어요" description="내일 또 몇 장 꺼내 둘게요" />
      </FlowFrame>
    );
  }

  const grade = (value: Grade) => {
    onGrade(card, value);
  };

  const actions = isRevealed ? (
    <HStack gap={2}>
      {GRADES.map((option) => (
        <VStack key={option.value} gap={1} hAlign="center" width="100%">
          <Button label={option.label} variant={option.variant} size="lg" width="100%" onClick={() => grade(option.value)} />
          {/* 다음 복습 시점을 미리 보여줘야 사용자가 시스템을 신뢰한다 */}
          <Text size="sm" color="secondary">
            {nextIntervalDays(card.step, option.value)}일 후
          </Text>
        </VStack>
      ))}
    </HStack>
  ) : (
    <Button
      label={isMental ? '다 그렸어요' : '답 확인'}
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
            <Token color={CARD_TONE[card.type]} label={card.type} />
            {tech !== undefined ? (
              <Text size="sm" color="secondary">
                {tech.kanji}
              </Text>
            ) : null}
          </HStack>

          {isMental && !isRevealed ? (
            // 눈 감으라고 시켰으니 볼 게 없어야 한다 — 남은 시간만 크게 띄운다.
            <VStack gap={6} hAlign="center" paddingBlock={8}>
              <Heading level={2} justify="center">
                {card.front}
              </Heading>
              <Heading level={1} type="display-2">
                {seconds}
              </Heading>
              <Text color="secondary">눈 감고 그려 봐요</Text>
            </VStack>
          ) : (
            <VStack gap={5}>
              <Heading level={2}>{card.front}</Heading>

              {isRevealed ? (
                <Reveal preset="drop">
                  <XCard variant="muted">
                    {card.type === '순서' && tech !== undefined ? (
                      <List listStyle="decimal" density="compact">
                        {tech.steps.map((step) => (
                          <ListItem key={step} label={step} />
                        ))}
                      </List>
                    ) : card.type === '심상' ? (
                      <Text type="large">얼마나 선명했어요?</Text>
                    ) : (
                      <VStack gap={2}>
                        <Text type="large">{card.back ?? ''}</Text>
                        {card.type === '내 메모' && card.memoDate !== undefined ? (
                          <Text size="sm" color="secondary">
                            {card.memoDate}에 쓴 거예요
                          </Text>
                        ) : null}
                      </VStack>
                    )}
                  </XCard>
                </Reveal>
              ) : (
                <Text color="secondary">머릿속으로 먼저 떠올려 보고 답을 확인해요</Text>
              )}
              {index > 0 && index % 5 === 0 ? <Text type="supporting">여기서 끊어도 돼요. 다음에 이 자리부터 이어져요.</Text> : null}
            </VStack>
          )}
        </VStack>
      </Reveal>
    </FlowFrame>
  );
}
