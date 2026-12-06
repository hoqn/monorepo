import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { formatKoreanDate } from '../lib/date';

interface CheckinSheetProps {
  isOpen: boolean;
  /** 물어볼 수련일. 없으면 시트를 띄우지 않는다. */
  date: string | null;
  question: string;
  onWent: (date: string) => void;
  onMissed: (date: string) => void;
  onClose: () => void;
}

/**
 * 「어제 다녀왔어요?」(설계 3-4 순위 2). 확인이지 추궁이 아니다. 어느 쪽을 골라도 다시 묻지 않는다.
 */
export default function CheckinSheet({ isOpen, date, question, onWent, onMissed, onClose }: CheckinSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen && date !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label="수련 확인"
      height="hug"
      purpose="info"
    >
      {date !== null ? (
        <VStack gap={4} padding={4}>
          <VStack gap={1}>
            <Heading level={2}>{question}</Heading>
            <Text type="supporting">{formatKoreanDate(date)} 수련일이에요. 한 번만 물어볼게요.</Text>
          </VStack>
          <VStack gap={2}>
            <Button label="다녀왔어요" variant="primary" size="lg" width="100%" onClick={() => onWent(date)} />
            <Button label="못 갔어요" variant="secondary" size="lg" width="100%" onClick={() => onMissed(date)} />
          </VStack>
        </VStack>
      ) : (
        <VStack padding={4}>
          <Text>물어볼 수련일이 없어요</Text>
        </VStack>
      )}
    </BottomSheet>
  );
}
