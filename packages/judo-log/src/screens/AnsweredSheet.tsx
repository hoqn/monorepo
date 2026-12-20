import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import type { InstructorQuestion } from '../types';
import { byId } from '../data/techniques';
import { formatMonthDay } from '../lib/date';
import { questionPlace } from './AnswerSheet';

/** 사범님 답은 여러 줄로 적는다. 적은 줄바꿈을 그대로 보인다 */
export const ANSWER_TEXT = { whiteSpace: 'pre-line' } as const;

interface AnsweredSheetProps {
  isOpen: boolean;
  /** 홈 「뺀 질문 N개」 줄로 열었으면 뺀 질문 묶음을 펼친 채로(8차 써 보기 8) */
  isSkippedOpen?: boolean;
  /** 답이 적힌 질문. 새로 들은 것이 위(`answeredQuestions`) */
  questions: InstructorQuestion[];
  /** 「답 없이 목록에서 빼기」로 뺀 질문. 새로 뺀 것이 위(`skippedQuestions`, 7차 써 보기 9) */
  skipped: InstructorQuestion[];
  /** 「고치기」: 이 시트 위에 답 고치기 시트가 겹쳐 뜬다 */
  onEdit: (question: InstructorQuestion) => void;
  /** 뺀 질문 「다시 담기」: 「사범님께 물을 것」으로 되돌린다 */
  onReopen: (question: InstructorQuestion) => void;
  /** 기술 이름을 눌러 기술 상세로 갈 때. 상세가 「들은 답」 카드로 스크롤한다(7차 써 보기 4). 주소는 링크가 바꾼다 */
  onOpenTechnique: (techniqueId: string) => void;
  onClose: () => void;
}

/** 줄 위 작은 글: 기술(누르면 그 기술 상세) 또는 「내 질문」「대련 목표」 · 날짜 */
function PlaceLine({
  question: q,
  onOpenTechnique,
}: {
  question: InstructorQuestion;
  onOpenTechnique: (techniqueId: string) => void;
}) {
  const techniqueId = q.techniqueId;
  return (
    <HStack gap={1} vAlign="center" wrap="wrap">
      {techniqueId !== undefined ? (
        // 기술로 가면 시트는 닫는다(시트는 화면을 옮겨도 남는다). 작은 회색 밑줄 글은 누르는 건지 몰랐다(9차 써 보기 7):
        // 테두리 단추 「안오금띄기 보기 ›」로, 누르는 높이 44
        <Button
          label={`${byId(techniqueId)?.ko ?? techniqueId} 보기`}
          href={`#/tech/${techniqueId}`}
          variant="secondary"
          size="lg"
          endContent={<Icon icon="chevronRight" color="secondary" />}
          onClick={() => onOpenTechnique(techniqueId)}
        />
      ) : (
        <Text type="supporting">{questionPlace(q)}</Text>
      )}
      {q.answeredAt !== undefined ? <Text type="supporting">· {formatMonthDay(q.answeredAt)}</Text> : null}
    </HStack>
  );
}

/**
 * 홈 「들은 답 N개」 → 들은 답 시트(스펙 14 3장). 기술 없는 질문의 답도 여기서 본다.
 * 흰 카드 하나 안에 줄마다 어디 질문인지·날짜 / 질문 / 답 / 「고치기」. 길면 시트 안에서 스크롤한다.
 * 그 아래 「뺀 질문 N개」 접힌 묶음: 「답 없이 목록에서 빼기」로 뺀 질문을 다시 보고 「다시 담기」(7차 써 보기 9).
 */
export default function AnsweredSheet({
  isOpen,
  isSkippedOpen = false,
  questions,
  skipped,
  onEdit,
  onReopen,
  onOpenTechnique,
  onClose,
}: AnsweredSheetProps) {
  const skippedRows = (
    <VStack gap={4}>
      {skipped.map((q, i) => (
        <VStack key={q.id} gap={4}>
          {i > 0 ? <Divider /> : null}
          <VStack gap={2}>
            {/* 뺀 질문은 상세에 「들은 답」 카드가 없다. 맨 위로 가고 시트만 닫는다 */}
            <PlaceLine question={q} onOpenTechnique={onClose} />
            <Text>{q.text}</Text>
            <HStack hAlign="end">
              <Button label="다시 담기" variant="secondary" size="lg" onClick={() => onReopen(q)} />
            </HStack>
          </VStack>
        </VStack>
      ))}
    </VStack>
  );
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
        {questions.length > 0 ? (
          <Card elevation="low" padding={4}>
            <VStack gap={4}>
              {questions.map((q, i) => (
                <VStack key={q.id} gap={4}>
                  {i > 0 ? <Divider /> : null}
                  <VStack gap={2}>
                    <PlaceLine question={q} onOpenTechnique={onOpenTechnique} />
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
        ) : null}
        {/* 뺀 질문(7차 써 보기 9): 들은 답 아래 접힌 묶음. 들은 답이 없으면 이것뿐이라 펼쳐 둔다 */}
        {skipped.length > 0 ? (
          <Collapsible
            key={`${questions.length > 0 ? 'with-answers' : 'alone'}-${isSkippedOpen ? 'focus' : ''}`}
            defaultIsOpen={questions.length === 0 || isSkippedOpen}
            trigger={<Text type="label">뺀 질문 {skipped.length}개</Text>}
          >
            <Card elevation="low" padding={4}>
              {skippedRows}
            </Card>
          </Collapsible>
        ) : null}
        <Button label="닫기" variant="ghost" size="lg" width="100%" onClick={onClose} />
      </VStack>
    </BottomSheet>
  );
}
