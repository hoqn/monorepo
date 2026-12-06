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
import { Divider } from '@astryxdesign/core/Divider';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import type { Card, Grade } from '../types';
import { byId } from '../data/techniques';
import { nextIntervalDays } from '../lib/scheduler';
import { CARD_TONE } from '../data/card-tone';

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
      <EmptyState
        title="오늘 몫은 끝났어요"
        actions={<Button label="이번 주로" variant="primary" size="lg" onClick={onExit} />}
      />
    );
  }

  const grade = (value: Grade) => {
    onGrade(card, value);
  };

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack justify="between" vAlign="center">
          <Button label="나중에" variant="ghost" size="lg" onClick={onExit} />
          <Text size="sm" color="secondary">
            {index + 1} / {cards.length}
          </Text>
        </HStack>
        <ProgressBar label="복습 진행" isLabelHidden value={index} max={cards.length} />
        {index > 0 && index % 5 === 0 ? <Text type="supporting">여기서 끊어도 돼요</Text> : null}
      </VStack>

      <XCard minHeight={300}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="center">
            <Token color={CARD_TONE[card.type]} label={card.type} size="sm" />
            {tech !== undefined ? (
              <Text size="sm" color="secondary">
                {tech.kanji}
              </Text>
            ) : null}
          </HStack>

          {isMental && !isRevealed ? (
            // 눈 감으라고 시켰으니 볼 게 없어야 한다 — 남은 시간만 크게 띄운다.
            <VStack gap={6} hAlign="center" paddingBlock={6}>
              <Text justify="center">{card.front}</Text>
              <Heading level={2}>{seconds}</Heading>
              <Text size="sm" color="secondary">
                눈 감고 그려보기
              </Text>
            </VStack>
          ) : (
            <VStack gap={4}>
              <Heading level={2}>{card.front}</Heading>

              {isRevealed ? (
                <VStack gap={3}>
                  <Divider />
                  {card.type === '순서' && tech !== undefined ? (
                    <List listStyle="decimal" density="compact">
                      {tech.steps.map((step) => (
                        <ListItem key={step} label={step} />
                      ))}
                    </List>
                  ) : card.type === '심상' ? (
                    <Text color="secondary">얼마나 선명했어요?</Text>
                  ) : (
                    <VStack gap={2}>
                      <Text>{card.back ?? ''}</Text>
                      {card.type === '내 메모' && card.memoDate !== undefined ? (
                        <Text size="sm" color="secondary">
                          {card.memoDate}에 쓴 거예요
                        </Text>
                      ) : null}
                    </VStack>
                  )}
                </VStack>
              ) : null}
            </VStack>
          )}
        </VStack>
      </XCard>

      {isRevealed ? (
        <HStack gap={2}>
          {GRADES.map((option) => (
            <VStack key={option.value} gap={1} hAlign="center" width="100%">
              <Button
                label={option.label}
                variant={option.variant}
                size="lg"
                width="100%"
                onClick={() => grade(option.value)}
              />
              {/* 다음 복습 시점을 미리 보여줘야 사용자가 시스템을 신뢰한다 */}
              <Text size="xsm" color="secondary">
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
      )}
    </VStack>
  );
}
