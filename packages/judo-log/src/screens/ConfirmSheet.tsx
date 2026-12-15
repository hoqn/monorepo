import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';

interface ConfirmSheetProps {
  isOpen: boolean;
  /** 화면 낭독기 이름이자 제목 */
  title: string;
  body: string;
  confirmLabel: string;
  /** 주 단추 꼴. 잃는 것이 있으면 destructive(기본), 바꾸기처럼 고른 일을 하는 것이면 primary */
  confirmVariant?: 'destructive' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * 잃는 것이 있을 때 한 번 묻는 시트(스펙 2). `AlertDialog`는 버튼 높이가 작은 크기로 고정이라 쓰지 않는다.
 * `purpose="required"`가 같은 `role="alertdialog"`를 주고, 바깥을 눌러 닫히지 않는다.
 */
export default function ConfirmSheet({
  isOpen,
  title,
  body,
  confirmLabel,
  confirmVariant = 'destructive',
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      label={title}
      height="hug"
      purpose="required"
    >
      <VStack gap={4} padding={4}>
        <VStack gap={2}>
          <Heading level={2}>{title}</Heading>
          <Text color="secondary">{body}</Text>
        </VStack>
        <VStack gap={2}>
          <Button label={confirmLabel} variant={confirmVariant} size="lg" width="100%" onClick={onConfirm} />
          <Button label="그대로 둘게요" variant="ghost" size="lg" width="100%" onClick={onCancel} />
        </VStack>
      </VStack>
    </BottomSheet>
  );
}
