import { useEffect, useRef, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import type { InstructorQuestion } from '../types';
import { byId } from '../data/techniques';
import { formatKoreanDate } from '../lib/date';
import { josa } from '../lib/josa';
import { OWN_QUESTION_MAX, tidyQuestionText } from '../lib/questions';
import { useUnsavedInput } from '../lib/unsaved-input';

/** 무엇을 하려고 여는가. 새로 적기(홈이면 기술 없음, 상세면 그 기술) 또는 내 질문 고치기 */
export type QuestionSheetTarget =
  | { kind: 'new'; techniqueId?: string }
  | { kind: 'edit'; question: InstructorQuestion };

interface QuestionSheetProps {
  isOpen: boolean;
  target: QuestionSheetTarget;
  /** 새로 적기: 「담기」 */
  onAdd: (text: string, techniqueId: string | undefined) => void;
  /** 고치기: 「저장」 */
  onSave: (id: string, text: string) => void;
  /** 고치기: 「질문 지우기」(확인 없이, 되돌리기 토스트는 부르는 쪽) */
  onDelete: (id: string) => void;
  onClose: () => void;
}

const techName = (id: string | undefined) => (id === undefined ? undefined : (byId(id)?.ko ?? id));

/**
 * 사범님께 물을 것을 내 말로 적기·고치기(스펙 12 2장). `MemoEditSheet`와 같은 꼴이다.
 * 새로 적을 때는 열자마자 입력칸에 커서가 간다(「도장 가는 길에 10초」). 엔터는 줄바꿈이고 담기는 단추로만 한다
 * (한글 입력 중 엔터가 조합을 끝내는 키라 실수로 담긴다). 열 때마다 새로 그려(key) 처음 글을 다시 읽는다.
 */
export default function QuestionSheet({ isOpen, target, onAdd, onSave, onDelete, onClose }: QuestionSheetProps) {
  const initial = target.kind === 'edit' ? target.question.text : '';
  const [value, setValue] = useState(initial);
  const next = tidyQuestionText(value);
  const isNew = target.kind === 'new';
  const techniqueId = isNew ? target.techniqueId : target.question.techniqueId;
  const name = techName(techniqueId);
  // 적던 질문은 저장 전이다. 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(lib/unsaved-input.ts)
  useUnsavedInput(isOpen);
  /**
   * `hasAutoFocus`로 입력칸에 커서가 가지만, 시트가 뜨는 직후 시트 판이 초점을 가져간다(헤드리스 Chrome에서 4ms 뒤).
   * 그래서 열림이 끝날 즈음 한 번 더 입력칸에 둔다(스펙 12 2-1의 대비책). 이미 입력칸이면 건드리지 않는다.
   * iOS Safari는 손가락 동작 밖의 focus()로 키보드를 안 올릴 수 있어 실제 기기에서 확인할 것.
   */
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isOpen || !isNew) return;
    const timer = window.setTimeout(() => {
      const field = fieldRef.current;
      if (field !== null && document.activeElement !== field) field.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, isNew]);

  const label = isNew ? (name === undefined ? '사범님께 물을 것 적기' : `${name} 질문 적기`) : '질문 고치기';
  const title = name ?? '사범님께 물을 것';
  const supporting = isNew
    ? name === undefined
      ? '도장에서 물어볼 걸 짧게 적어요.'
      : `${josa(name, '을', '를')} 묻는 질문으로 담겨요.`
    : `${formatKoreanDate(target.question.addedAt)}에 적은 질문이에요.`;
  const placeholder = name === undefined ? '예: 맞잡기 전에 발은 어디에 둬요?' : '예: 오른발을 어디까지 넣어요?';

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={label}
      height="hug"
      purpose={value !== initial ? 'form' : 'info'}
    >
      <VStack gap={4} padding={4}>
        <VStack gap={1}>
          <Heading level={2}>{title}</Heading>
          <Text type="supporting">{supporting}</Text>
        </VStack>
        <TextArea
          label="질문"
          value={value}
          onChange={setValue}
          rows={3}
          maxLength={OWN_QUESTION_MAX}
          hasAutoFocus={isNew}
          ref={fieldRef}
          placeholder={placeholder}
          width="100%"
        />
        {target.kind === 'new' ? (
          <VStack gap={2}>
            <Button
              label="담기"
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={next === ''}
              onClick={() => onAdd(next, target.techniqueId)}
            />
            <Button label="그대로 둘게요" variant="ghost" size="lg" width="100%" onClick={onClose} />
          </VStack>
        ) : (
          <VStack gap={4}>
            <VStack gap={2}>
              <Button
                label="저장"
                variant="primary"
                size="lg"
                width="100%"
                isDisabled={next === '' || next === target.question.text}
                onClick={() => onSave(target.question.id, next)}
              />
              <Button label="그대로 둘게요" variant="ghost" size="lg" width="100%" onClick={onClose} />
            </VStack>
            <HStack>
              <Button
                label="질문 지우기"
                variant="destructive"
                size="lg"
                onClick={() => onDelete(target.question.id)}
              />
            </HStack>
          </VStack>
        )}
      </VStack>
    </BottomSheet>
  );
}
