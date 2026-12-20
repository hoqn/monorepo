import { useState } from 'react';
import { useScrollTopOn } from '../components/ScrollMemory';
import { VStack } from '@astryxdesign/core/VStack';
import { Card as XCard } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import type { Card } from '../types';
import { byId } from '../data/techniques';
import { CARD_TONE, CARD_TYPE_LABEL } from '../data/card-tone';
import FlowFrame from './FlowFrame';
import { Reveal } from '../components/Motion';
import { hideKanji } from '../lib/name-display';
import StepList from '../components/StepList';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { useStepCardView } from '../lib/step-card-view';
import { MINE_TAG } from '../components/tag-styles';
import { APP_TOKENS } from '../design-tokens';

/** 앞면 문장: 복습 화면과 같은 크기 */
const FRONT = { fontSize: APP_TOKENS.homeTitleSize } as const;
const PRE_LINE = { whiteSpace: 'pre-line' } as const;

interface CardPreviewProps {
  /** 오늘 정리로 만든 카드(만든 순서) */
  cards: Card[];
  /** 끝 화면 제목. 실제 첫 복습 날(`organizedCopy` 날짜, 「내일 복습에 나와요」) */
  endTitle: string;
  onExit: () => void;
}

/**
 * 「오늘 만든 카드 보기」(9차 써 보기 「다음에 가장 있었으면 하는 것」). 방금 정리로 만든 카드를 복습과 같은 꼴(종류 꼬리표 ·
 * 앞면 큰 문장 · 흰 카드 뒷면)로 한 장씩 넘겨 본다. 미리 보기라 앞뒷면을 함께 펴 두고, 평가·일정은 건드리지 않는다.
 * 끝나면 언제 복습에 나오는지 한 줄과 「이번 주로」.
 */
export default function CardPreview({ cards, endTitle, onExit }: CardPreviewProps) {
  const [index, setIndex] = useState(0);
  // 다음 장(주소는 그대로)은 맨 위에서 시작한다
  useScrollTopOn(String(index));
  const card = cards[index];
  const tech = card?.techniqueId === undefined ? undefined : byId(card.techniqueId);
  /** 단계 카드는 기술 화면과 같은 가이드 단계로(10차 써 보기 4) */
  const stepView = useStepCardView(card, tech);

  if (card === undefined) {
    return (
      <FlowFrame
        onExit={onExit}
        exitLabel="닫기"
        actions={<Button label="이번 주로" variant="primary" size="lg" width="100%" onClick={onExit} />}
      >
        <EmptyState title={endTitle} description="오늘은 여기까지예요. 푹 쉬어요" />
      </FlowFrame>
    );
  }

  const isWritten = card.type === '내 메모' || card.type === '사범님 답';
  const isLast = index === cards.length - 1;
  return (
    <FlowFrame
      onExit={onExit}
      exitLabel="닫기"
      status={`미리 보기 ${index + 1} / ${cards.length}`}
      progress={{ value: index + 1, max: cards.length, label: '미리 보기 진행' }}
      actions={
        <Button label={isLast ? '다 봤어요' : '다음 카드'} variant="primary" size="lg" width="100%" onClick={() => setIndex(index + 1)} />
      }
    >
      <Reveal key={index} preset="next" isEnabled={index !== 0}>
        <VStack gap={4}>
          <HStack gap={1} vAlign="center">
            <Token label={CARD_TYPE_LABEL[card.type]} style={CARD_TONE[card.type] === 'mine' ? MINE_TAG : undefined} />
          </HStack>
          <VStack gap={5}>
            <Heading level={1} style={FRONT}>
              {stepView === null ? card.front : stepView === 'loading' ? '' : stepView.front}
            </Heading>
            <XCard elevation="low" padding={5}>
              {stepView === 'loading' ? (
                <Skeleton height={APP_TOKENS.skeletonMedium} />
              ) : stepView !== null ? (
                <StepList steps={stepView.steps.map((step) => ({ key: step, label: step }))} />
              ) : card.type === '심상' ? (
                <Text type="large">눈 감고 30초 동안 떠올려 보는 카드예요</Text>
              ) : isWritten ? (
                <Text type="large" style={PRE_LINE}>
                  {card.back ?? ''}
                </Text>
              ) : (
                <Text type="large">{hideKanji(card.back ?? '')}</Text>
              )}
            </XCard>
            <Text type="supporting">복습 때는 앞면만 보고 먼저 떠올려 봐요</Text>
          </VStack>
        </VStack>
      </Reveal>
    </FlowFrame>
  );
}
