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
import { formatMonthDay } from '../lib/date';
import { ANSWER_MAX, tidyAnswerText } from '../lib/questions';
import { useUnsavedInput } from '../lib/unsaved-input';

/** 무엇을 하려고 여는가. 「답 들었어요」에서 답 적기, 또는 들은 답 고치기 */
export type AnswerSheetTarget = { kind: 'answer' | 'edit'; question: InstructorQuestion };

interface AnswerSheetProps {
  isOpen: boolean;
  target: AnswerSheetTarget;
  /** 답 적기: 「답 저장」 */
  onAnswer: (id: string, answer: string) => void;
  /** 답 적기: 「답 없이 목록에서 빼기」(지금 「답 들었어요」 동작, 되돌리기 토스트는 부르는 쪽) */
  onSkip: (id: string) => void;
  /** 고치기: 「저장」 */
  onSave: (id: string, answer: string) => void;
  /** 고치기: 「답 지우기」(확인 없이, 되돌리기 토스트는 부르는 쪽) */
  onDelete: (id: string) => void;
  onClose: () => void;
}

/** 질문이 어디에 딸렸는지 한 줄: 기술 이름, 대련 목표, 내 질문(홈 물을 것 줄과 같은 규칙) */
export function questionPlace(q: InstructorQuestion): string {
  if (q.techniqueId !== undefined) return byId(q.techniqueId)?.ko ?? q.techniqueId;
  return q.origin === 'mine' ? '내 질문' : '대련 목표';
}

/**
 * 사범님 답 적기·고치기(스펙 14 2장). `QuestionSheet`와 같은 꼴이다.
 * 답 적기는 열자마자 입력칸에 커서가 간다. 엔터는 줄바꿈이고(사범님 말을 여러 줄로 적는다) 저장은 단추로만 한다.
 * 열 때마다 새로 그려(key) 처음 글을 다시 읽는다.
 */
export default function AnswerSheet({ isOpen, target, onAnswer, onSkip, onSave, onDelete, onClose }: AnswerSheetProps) {
  const { question } = target;
  const isNew = target.kind === 'answer';
  const initial = isNew ? '' : (question.answer ?? '');
  const [value, setValue] = useState(initial);
  const next = tidyAnswerText(value);
  const isDirty = value.trim() !== initial.trim();
  // 적던 답은 저장 전이다. 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(lib/unsaved-input.ts)
  useUnsavedInput(isOpen);
  /** `QuestionSheet`와 같은 대비책: 시트 판이 초점을 가져간 뒤 한 번 더 입력칸에 둔다 */
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!isOpen || !isNew) return;
    const timer = window.setTimeout(() => {
      const field = fieldRef.current;
      if (field !== null && document.activeElement !== field) field.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, isNew]);

  /**
   * 한 번만 받는다(7차 써 보기 10). 시트가 내려가는 동안 같은 단추를 또 누르면 두 번째는 무시한다.
   * 열 때마다 새로 그리므로(key) 다시 열면 풀린다
   */
  const isDoneRef = useRef(false);
  const once = (run: () => void) => () => {
    if (isDoneRef.current) return;
    isDoneRef.current = true;
    run();
  };

  const place = questionPlace(question);
  const supporting =
    isNew || question.answeredAt === undefined ? place : `${place} · ${formatMonthDay(question.answeredAt)}에 들은 답`;

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={isNew ? '사범님 답 적기' : '사범님 답 고치기'}
      height="hug"
      purpose={isDirty ? 'form' : 'info'}
    >
      <VStack gap={4} padding={4}>
        <VStack gap={1}>
          <Text type="supporting">{supporting}</Text>
          <Heading level={2}>{question.text}</Heading>
        </VStack>
        <TextArea
          label="사범님 답"
          value={value}
          onChange={setValue}
          rows={4}
          maxLength={ANSWER_MAX}
          hasAutoFocus={isNew}
          ref={fieldRef}
          placeholder="들은 대로 적어요. 짧아도 돼요"
          width="100%"
        />
        {isNew ? (
          <VStack gap={2}>
            <Button
              label="답 저장"
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={next === ''}
              onClick={once(() => onAnswer(question.id, next))}
            />
            <Button
              label="답 없이 목록에서 빼기"
              variant="secondary"
              size="lg"
              width="100%"
              onClick={once(() => onSkip(question.id))}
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
                isDisabled={next === '' || next === question.answer}
                onClick={once(() => onSave(question.id, next))}
              />
              <Button label="그대로 둘게요" variant="ghost" size="lg" width="100%" onClick={onClose} />
            </VStack>
            <HStack>
              <Button label="답 지우기" variant="destructive" size="lg" onClick={once(() => onDelete(question.id))} />
            </HStack>
          </VStack>
        )}
      </VStack>
    </BottomSheet>
  );
}
