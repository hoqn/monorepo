import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import FlowFrame from './FlowFrame';

interface HandoffProps {
  /** 정리로 새로 생긴 카드 수. 건너뛰며 당긴 카드는 세지 않아 0일 수 있다 */
  made: number;
  /** 방금 메모를 쓴 카드가 며칠 뒤에 처음 나오는지. 모두 건너뛰었으면 null이고 그 문장을 비운다 */
  firstReviewDays: number | null;
  due: number;
  /** 아직 정리 안 된 기록이 더 있는지 */
  hasMore: boolean;
  onNext: () => void;
  onReview: () => void;
  onExit: () => void;
}

/** 정리 끝 → 복습으로 넘기는 자리. 활성 계획이 있고 남은 기록이 없으면 R4 「다음 계획」(`NextPlan`)이 대신한다(U4). */
export default function Handoff({ made, firstReviewDays, due, hasMore, onNext, onReview, onExit }: HandoffProps) {
  return (
    <FlowFrame
      onExit={onExit}
      actions={
        <VStack gap={2}>
          {hasMore ? (
            <Button label="다음 기록 정리하기" variant="primary" size="lg" width="100%" onClick={onNext} />
          ) : due > 0 ? (
            <Button label={`이어서 복습 ${due}장`} variant="primary" size="lg" width="100%" onClick={onReview} />
          ) : null}
          <Button
            label="이번 주로"
            variant={hasMore || due > 0 ? 'secondary' : 'primary'}
            size="lg"
            width="100%"
            onClick={onExit}
          />
        </VStack>
      }
    >
      <VStack gap={3} hAlign="center" paddingBlock={10}>
        <StatusDot variant="success" label="정리 끝" icon={<Icon icon="check" size="xsm" />} />
        <Heading level={1} justify="center">
          {made > 0 ? `카드 ${made}장이 생겼어요` : '정리 끝났어요'}
        </Heading>
        {firstReviewDays !== null ? (
          <Text color="secondary" justify="center">
            방금 떠올린 게 첫 복습이라, 다음 복습은 {firstReviewDays === 1 ? '내일이에요' : `${firstReviewDays}일 뒤예요`}
          </Text>
        ) : null}
      </VStack>
    </FlowFrame>
  );
}
