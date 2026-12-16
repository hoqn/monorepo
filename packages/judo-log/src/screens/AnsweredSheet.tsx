import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Link } from '@astryxdesign/core/Link';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import type { InstructorQuestion } from '../types';
import { byId } from '../data/techniques';
import { formatMonthDay } from '../lib/date';
import { questionPlace } from './AnswerSheet';

/** 사범님 답은 여러 줄로 적는다. 적은 줄바꿈을 그대로 보인다 */
export const ANSWER_TEXT = { whiteSpace: 'pre-line' } as const;

interface AnsweredSheetProps {
  isOpen: boolean;
  /** 답이 적힌 질문. 새로 들은 것이 위(`answeredQuestions`) */
  questions: InstructorQuestion[];
  /** 「고치기」: 이 시트 위에 답 고치기 시트가 겹쳐 뜬다 */
  onEdit: (question: InstructorQuestion) => void;
  onClose: () => void;
}

/**
 * 홈 「들은 답 N개」 → 들은 답 시트(스펙 14 3장). 기술 없는 질문의 답도 여기서 본다.
 * 흰 카드 하나 안에 줄마다 어디 질문인지·날짜 / 질문 / 답 / 「고치기」. 길면 시트 안에서 스크롤한다.
 */
export default function AnsweredSheet({ isOpen, questions, onEdit, onClose }: AnsweredSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label="들은 답"
      height="hug"
    >
      <VStack gap={4} padding={4}>
        <Heading level={2}>들은 답</Heading>
        <Card elevation="low" padding={4}>
          <VStack gap={4}>
            {questions.map((q, i) => (
              <VStack key={q.id} gap={4}>
                {i > 0 ? <Divider /> : null}
                <VStack gap={2}>
                  <HStack gap={1} vAlign="center" wrap="wrap">
                    {q.techniqueId !== undefined ? (
                      // 기술로 가면 시트는 닫는다(시트는 화면을 옮겨도 남는다)
                      <Link href={`#/tech/${q.techniqueId}`} size="sm" color="secondary" hasUnderline onClick={onClose}>
                        {byId(q.techniqueId)?.ko ?? q.techniqueId}
                      </Link>
                    ) : (
                      <Text type="supporting">{questionPlace(q)}</Text>
                    )}
                    {q.answeredAt !== undefined ? <Text type="supporting">· {formatMonthDay(q.answeredAt)}</Text> : null}
                  </HStack>
                  <Text type="supporting">{q.text}</Text>
                  <Text style={ANSWER_TEXT}>{q.answer}</Text>
                  <HStack hAlign="end">
                    <Button label="고치기" variant="ghost" size="lg" onClick={() => onEdit(q)} />
                  </HStack>
                </VStack>
              </VStack>
            ))}
          </VStack>
        </Card>
        <Button label="닫기" variant="ghost" size="lg" width="100%" onClick={onClose} />
      </VStack>
    </BottomSheet>
  );
}
