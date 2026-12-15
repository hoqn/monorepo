import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Center } from '@astryxdesign/core/Center';
import FlowFrame from './FlowFrame';
import { APP_TOKENS } from '../design-tokens';

const DONE_MARK = {
  width: APP_TOKENS.doneMarkSize,
  height: APP_TOKENS.doneMarkSize,
  borderRadius: 'var(--radius-full)',
  backgroundColor: 'var(--color-accent)',
  color: 'var(--color-on-accent)',
} as const;

interface HandoffProps {
  /** 정리로 새로 생긴 카드 수. 건너뛰며 당긴 카드는 세지 않아 0일 수 있다 */
  made: number;
  /** 생긴 카드 종류 한 줄(`madeKindsLine`, 「내 문장 1장 · 단계 1장」). 생긴 카드가 없으면 null(복습 흐름 6) */
  madeKinds: string | null;
  /** 방금 메모를 쓴 카드가 언제 처음 나오는지(`organizedCopy`의 when, 「내일 복습에 먼저 나와요」). 모두 건너뛰었으면 null이고 그 문장을 비운다 */
  firstReview: string | null;
  due: number;
  /** 아직 정리 안 된 기록이 더 있는지 */
  hasMore: boolean;
  onNext: () => void;
  onReview: () => void;
  onExit: () => void;
}

/**
 * 정리 끝 → 복습으로 넘기는 자리. 정리 흐름은 늘 여기서 끝난다(스펙 8-2). 다음 대련 목표는 정리 흐름에서 고르지 않고
 * 이번 주 계획 카드와 Dock 순위 4에서 따로 고른다.
 */
export default function Handoff({ made, madeKinds, firstReview, due, hasMore, onNext, onReview, onExit }: HandoffProps) {
  return (
    // 끝난 화면이라 왼쪽 위는 「나중에」가 아니라 「닫기」(복습 흐름 6)
    <FlowFrame
      onExit={onExit}
      exitLabel="닫기"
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
        {/* 남색 체크 원(스펙 11 2-1). 초록은 앱에서 여기뿐이라 튀었다 */}
        <Center style={DONE_MARK} role="img" aria-label="정리 끝">
          <Icon icon="check" size="md" color="inherit" />
        </Center>
        <Heading level={1} justify="center">
          {made > 0 ? `카드 ${made}장이 생겼어요` : '정리 끝났어요'}
        </Heading>
        {made > 0 && madeKinds !== null ? (
          <Text weight="bold" justify="center">
            {madeKinds}
          </Text>
        ) : null}
        {firstReview !== null ? (
          <Text color="secondary" justify="center">
            {firstReview}
          </Text>
        ) : null}
      </VStack>
    </FlowFrame>
  );
}
