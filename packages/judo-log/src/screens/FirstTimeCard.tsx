import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';
import { APP_TOKENS } from '../design-tokens';
import StepList from '../components/StepList';

/** 홈 첫 카드 제목: 26px(320에서 24px), 굵기 800은 그대로(2차 손질 2) */
const HOME_TITLE = { fontSize: APP_TOKENS.homeTitleSize } as const;

/** 홍백의 붉은 띠(스펙 10 2-2). 처음 쓰는 사람의 첫 카드에만 있는 장식이라 낭독하지 않는다 */
const POINT_MARK = {
  display: 'block',
  width: APP_TOKENS.pointMarkWidth,
  height: APP_TOKENS.pointMarkHeight,
  borderRadius: APP_TOKENS.pointMarkRadius,
  backgroundColor: 'var(--color-background-red)',
} as const;

interface FirstTimeCardProps {
  /** 「배운 기술 찾아보기」. 기술 화면 「입문」 축으로 연다 */
  onBrowse: () => void;
}

/**
 * 「처음이에요」 카드(스펙 8-4, `8-1`). 기록이 0개일 때 이번 주 맨 위, 대련 목표 카드 자리.
 * 무엇을 하는 앱인지 세 줄로. 첫 행동(첫 기록)은 Dock이 맡고, 찾아보기는 여기 버튼 하나로 닿게 둔다(정할 것 1).
 * 찾아보기는 보조(옅은 ghost, 폭은 글자만큼)라 Dock의 「첫 기록 남기기 · 30초」가 유일한 주 버튼으로 보인다(3차 써 보기 Z씨 결정 6).
 * 누르는 높이는 lg(44) 그대로.
 */
export default function FirstTimeCard({ onBrowse }: FirstTimeCardProps) {
  return (
    <Card padding={5} elevation="med">
      <VStack gap={4}>
        <VStack gap={2}>
          <span aria-hidden="true" style={POINT_MARK} />
          <HStack>
            <Token label="처음이에요" size="sm" />
          </HStack>
        </VStack>
        <Text type="display-3" textWrap="balance" style={HOME_TITLE}>
          도장에서 배운 기술을 내 복습 카드로
        </Text>
        <StepList
          steps={[
            { key: '1', label: '도장 다녀와서 기술 이름만 눌러 남겨요', description: '30초' },
            { key: '2', label: '출퇴근길에 기억나는 대로 적어요', description: '기술 하나에 2~3분' },
            { key: '3', label: '다음 날부터 내가 쓴 문장으로 복습해요', description: '하루 몇 분' },
          ]}
        />
        <HStack>
          <Button label="배운 기술 찾아보기" variant="ghost" size="lg" onClick={onBrowse} />
        </HStack>
      </VStack>
    </Card>
  );
}
