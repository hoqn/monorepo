import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import FlowFrame from './FlowFrame';

interface HandoffProps {
  made: number;
  due: number;
  /** 아직 정리 안 된 기록이 더 있는지 */
  hasMore: boolean;
  onNext: () => void;
  onReview: () => void;
  onExit: () => void;
}

/** 정리 끝 → 복습으로 넘기는 자리. 1단계에서 「다음 수련 목표 고르기」(설계 R4) 위쪽으로 흡수된다. */
export default function Handoff({ made, due, hasMore, onNext, onReview, onExit }: HandoffProps) {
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
          카드 {made}장이 생겼어요
        </Heading>
        <Text color="secondary" justify="center">
          방금 떠올린 게 첫 복습이라, 다음 복습은 3일 뒤예요
        </Text>
      </VStack>
    </FlowFrame>
  );
}
