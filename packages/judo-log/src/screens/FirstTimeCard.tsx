import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card } from '@astryxdesign/core/Card';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Token } from '@astryxdesign/core/Token';

interface FirstTimeCardProps {
  /** 「배운 기술 찾아보기」. 기술 화면 「입문 먼저」 축으로 연다 */
  onBrowse: () => void;
}

/**
 * 「처음이에요」 카드(스펙 8-4, `8-1`). 기록이 0개일 때 이번 주 맨 위, 대련 목표 카드 자리.
 * 무엇을 하는 앱인지 세 줄로. 첫 행동(첫 기록)은 Dock이 맡고, 찾아보기는 여기 버튼 하나로 닿게 둔다(정할 것 1).
 */
export default function FirstTimeCard({ onBrowse }: FirstTimeCardProps) {
  return (
    <Card padding={4}>
      <VStack gap={4}>
        <HStack>
          <Token label="처음이에요" color="blue" size="sm" />
        </HStack>
        <Text type="display-3" textWrap="balance">
          도장에서 배운 기술을 내 복습 카드로
        </Text>
        <List listStyle="decimal" density="compact">
          <ListItem label="도장 다녀와서 기술 이름만 눌러 남겨요" description="30초" />
          <ListItem label="출퇴근길에 기억나는 대로 적어요" description="기술 하나에 2~3분" />
          <ListItem label="다음 날부터 내가 쓴 문장으로 복습해요" description="하루 몇 분" />
        </List>
        <Button label="배운 기술 찾아보기" variant="secondary" size="lg" width="100%" onClick={onBrowse} />
      </VStack>
    </Card>
  );
}
