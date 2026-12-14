import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { formatKoreanDate } from '../lib/date';
import { useUnsavedInput } from '../lib/unsaved-input';

interface MemoEditSheetProps {
  isOpen: boolean;
  /** 기술 이름(제목) */
  techniqueName: string;
  memo: string;
  date: string;
  onSave: (memo: string) => void;
  onClose: () => void;
}

/**
 * 적은 말 고치기(스펙 8-5). 기술 상세 「내 메모」 탭과 기록 고치기 시트의 「적은 말 고치기」가 같이 쓴다.
 * 고치면 그 「내 메모」 카드 뒷면도 바뀌고 간격은 그대로다(`editMemoState`). 열 때마다 새로 그려(key) 처음 글을 다시 읽는다.
 */
export default function MemoEditSheet({ isOpen, techniqueName, memo, date, onSave, onClose }: MemoEditSheetProps) {
  const [value, setValue] = useState(memo);
  const next = value.trim();
  const isChanged = next !== '' && next !== memo;
  // 고치던 말은 저장 전이다. 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(lib/unsaved-input.ts)
  useUnsavedInput(isOpen);

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={`${techniqueName} 적은 말 고치기`}
      height="hug"
      purpose={value !== memo ? 'form' : 'info'}
    >
      <VStack gap={4} padding={4}>
        <VStack gap={1}>
          <Heading level={2}>{techniqueName}</Heading>
          <Text type="supporting">{formatKoreanDate(date)}에 쓴 거예요. 고치면 복습 카드도 같이 바뀌어요.</Text>
        </VStack>
        <TextArea label="적은 말" value={value} onChange={setValue} rows={5} width="100%" />
        <VStack gap={2}>
          <Button
            label="저장"
            variant="primary"
            size="lg"
            width="100%"
            isDisabled={!isChanged}
            onClick={() => onSave(next)}
          />
          <Button label="그대로 둘게요" variant="ghost" size="lg" width="100%" onClick={onClose} />
        </VStack>
      </VStack>
    </BottomSheet>
  );
}
