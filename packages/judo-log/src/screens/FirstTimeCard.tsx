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

/**
 * 「배운 기술 찾아보기」: 대련 목표 단추(PlanCard)와 같은 옅은 남색 채움. 글자 단추는 누를 수 있는 것으로 안 읽혔다(S씨 써 보기 3).
 * 카드 위 붉은 띠는 뜻이 안 읽혀 뺐다. 붉은색은 「시합 금지」와 안전 아이콘에만 쓴다.
 */
const TONAL_BUTTON = {
  backgroundColor: APP_TOKENS.tonalButtonBg,
  borderColor: 'transparent',
  color: APP_TOKENS.tonalButtonText,
} as const;

interface FirstTimeCardProps {
  /** 「배운 기술 찾아보기」. 기술 화면 「입문」 축으로 연다 */
  onBrowse: () => void;
}

/**
 * 「처음이에요」 카드(스펙 8-4, `8-1`). 기록이 0개일 때 이번 주 맨 위, 대련 목표 카드 자리.
 * 무엇을 하는 앱인지 세 줄로. 첫 행동(첫 기록)은 Dock이 맡고, 찾아보기는 여기 버튼 하나로 닿게 둔다(정할 것 1).
 * 찾아보기는 옅은 남색 채움(대련 목표 단추와 같은 꼴, 폭 가득)이라 Dock의 「첫 기록 남기기 · 30초」보다 약하다(S씨 써 보기 3).
 * 누르는 높이는 lg(44) 그대로.
 */
export default function FirstTimeCard({ onBrowse }: FirstTimeCardProps) {
  return (
    <Card padding={5} elevation="med">
      <VStack gap={4}>
        <HStack>
          <Token label="처음이에요" size="sm" />
        </HStack>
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
        <Button
          label="배운 기술 찾아보기"
          variant="secondary"
          size="lg"
          width="100%"
          style={TONAL_BUTTON}
          onClick={onBrowse}
        />
      </VStack>
    </Card>
  );
}
