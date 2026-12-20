import { useEffect, useRef, useState } from 'react';
import { asOwnSentence } from '../lib/own-sentence';
import { useUnsavedInput } from '../lib/unsaved-input';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card as XCard } from '@astryxdesign/core/Card';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import StepList from '../components/StepList';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import type { InstructorQuestion, OrganizeDraft, OrganizeEntry, Session, Technique } from '../types';
import FlowFrame from './FlowFrame';
import { byId, searchTechniques } from '../data/techniques';
import { advanceDraft, keepTyped, notAskedLines, resumeOrganize, techniquesToOrganize, writingDraft } from '../lib/organize';
import { diffDays, formatKoreanDate, formatMonthDay, type DateString } from '../lib/date';
import { ANSWER_TEXT } from './AnsweredSheet';
import { Reveal } from '../components/Motion';
import { useScrollTopOn } from '../components/ScrollMemory';
import { readingLine } from '../lib/name-display';
import { createTermMarker, type TermHit } from '../lib/glance';
import { TermSegments } from '../components/TermText';
import TermSheet from './TermSheet';

/** 이만큼 지난 기록이면 건너뛰어도 된다고 먼저 말한다 */
const OLD_RECORD_DAYS = 3;

interface OrganizeProps {
  session: Session;
  today: DateString;
  /** 기술 정리 뒤에 「대련 돌아보기」가 한 단계 더 있는지. 진행 「정리 1 / 3」에 센다(스펙 8-2) */
  hasReflectStep: boolean;
  /** 하던 정리. 쓰던 기술·글·앞 기술의 메모는 이 화면이 아니라 저장되는 상태가 들고 있다 */
  draft: OrganizeDraft | null;
  onChangeDraft: (draft: OrganizeDraft) => void;
  /** 다음 기술로 넘어갔을 때의 초안 */
  onNext: (draft: OrganizeDraft) => void;
  /** 건너뛰었을 때. `undo`는 되돌릴 초안, `next`는 다음 기술의 초안이거나(남았으면) 모든 답(끝났으면) */
  onSkip: (techniqueIds: string[], undo: OrganizeDraft, next: OrganizeDraft | OrganizeEntry[]) => void;
  onMatchUnknown: (noteIndex: number, techniqueId: string) => void;
  onDone: (entries: OrganizeEntry[]) => void;
  /** 표준 설명을 펼친 자리의 「영상과 설명 보기」(스펙 7-1). 쓰던 글은 초안에 남는다 */
  onOpenTechnique: (techniqueId: string) => void;
  /** 들은 사범님 답(답 적힌 질문, 새것이 위). 지금 기술에 붙은 것만 입력칸 위에 인용으로 보인다(8차 써 보기 7) */
  coachAnswers?: InstructorQuestion[];
  onExit: () => void;
}

/**
 * 이름을 몰라 자유 텍스트로 남긴 기록을 실제 기술과 맞추는 단계.
 * 정리 화면 앞에 두는 이유는, 여기서 맞춰야 그 기술도 이번 정리 대상에 들어오기 때문이다.
 */
function UnknownMatcher({ note, onMatch }: { note: string; onMatch: (techniqueId: string) => void }) {
  const [query, setQuery] = useState('');
  // 찾던 이름은 저장 전이다(정리 글은 초안으로 바로 저장된다, lib/unsaved-input.ts)
  useUnsavedInput(query.trim() !== '');
  const hits = searchTechniques(query).slice(0, 5);

  return (
    <XCard elevation="low" padding={4}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Text type="supporting">이름 없이 적어 둔 것</Text>
          <Text>{note}</Text>
        </VStack>
        <TextInput
          label="무슨 기술이었어요?"
          placeholder="밭다리 · 오소토 · osoto"
          size="lg"
          value={query}
          onChange={(value) => setQuery(value)}
          width="100%"
        />
        {hits.length > 0 ? (
          <List hasDividers density="compact">
            {hits.map((tech) => (
              <ListItem key={tech.id} label={tech.ko} description={tech.jp} onClick={() => onMatch(tech.id)} />
            ))}
          </List>
        ) : null}
      </VStack>
    </XCard>
  );
}

/** 인용한 사범님 답: 표준 설명 안쪽과 같은 왼쪽 2px 세로줄 + 12px 들여쓰기 */
const QUOTE = {
  ...ANSWER_TEXT,
  paddingInlineStart: 'var(--spacing-3)',
  borderInlineStart: 'calc(var(--border-width) * 2) solid var(--color-border)',
} as const;

/** 정리 글에 사범님 답을 옮겨 쓴다. 비었으면 그대로, 적은 게 있으면 다음 줄에 */
export function withCoachAnswer(memo: string, answer: string): string {
  const head = memo.trimEnd();
  return head === '' ? answer : `${head}\n${answer}`;
}

/**
 * 이 기술에 들은 사범님 답(8차 써 보기 7, PO 결정 3). 그 말을 문장으로 옮기고 싶은데 들은 답을 다시 열어야 했다.
 * 입력칸 위에 인용으로, 「이 말 옮겨 쓰기」로 입력칸에 넣는다. 이미 옮겼으면 「옮겨 썼어요」로 눌리지 않는다.
 * 표준 설명과 달리 접지 않는다: 표준 설명은 베껴 쓰면 떠올리기 연습이 사라지지만, 사범님 답은 내가 들은 말이다
 */
function CoachQuote({ question: q, memo, onCopy }: { question: InstructorQuestion; memo: string; onCopy: () => void }) {
  const answer = q.answer ?? '';
  // 옮길 때 전언 말투를 떼므로(「…하라고 하심」 → 「…하기」) 그 꼴이 들어 있어도 옮긴 것이다
  const isCopied = answer !== '' && (memo.includes(answer) || memo.includes(asOwnSentence(answer)));
  return (
    <XCard elevation="low" padding={4}>
      <VStack gap={2}>
        <Text type="label">
          {q.answeredAt !== undefined ? `사범님 답 · ${formatMonthDay(q.answeredAt)}` : '사범님 답'}
        </Text>
        <Text type="supporting">{q.text}</Text>
        <Text style={QUOTE}>{answer}</Text>
        <HStack hAlign="end">
          <Button
            label={isCopied ? '옮겨 썼어요' : '이 말 옮겨 쓰기'}
            variant="secondary"
            size="lg"
            isDisabled={isCopied}
            onClick={onCopy}
          />
        </HStack>
      </VStack>
    </XCard>
  );
}

/** 펼친 표준 설명 왼쪽 2px 세로줄 + 12px 들여쓰기 */
const FOLDED_INSIDE = {
  paddingInlineStart: 'var(--spacing-3)',
  borderInlineStart: 'calc(var(--border-width) * 2) solid var(--color-border)',
} as const;

/**
 * 표준 설명. 기술마다 새로 그려져(key) 다음 기술에서는 다시 접힌 채로 시작한다.
 * 용어집에 있는 낱말(「오금」 등)은 상세 자세히처럼 항목(단계 하나·실수 줄·설명)마다 처음 나온 곳에 점선 밑줄, 누르면 풀이 시트(복습 흐름 8).
 * 시트의 「용어 전체 보기」는 두지 않는다: 흐름 안에서 용어 화면으로 나가지 않게.
 */
function StandardGuide({
  tech,
  hasMemo,
  onOpenTechnique,
}: {
  tech: Technique;
  hasMemo: boolean;
  onOpenTechnique: (techniqueId: string) => void;
}) {
  // 표준 설명은 기본으로 접혀 있다. 먼저 보여주면 베껴 쓰고 끝나서 인출 연습이 사라진다.
  // 같은 이유로 한 글자라도 쓰기 전에는 열리지 않는다. Collapsible의 기본값은 열림이라 isOpen을 직접 쥔다.
  // 이 기본값을 true로 바꾸지 말 것.
  const [isStandardOpen, setIsStandardOpen] = useState(false);
  const [term, setTerm] = useState<TermHit | null>(null);
  const marked = (text: string) => <TermSegments segments={createTermMarker()(text)} onOpenTerm={setTerm} />;

  // 상세로 가는 길(스펙 7-1). 표준 설명과 같은 조건(한 글자라도 쓴 뒤)에서만 보인다
  const openDetail = (
    <Button label="영상과 설명 보기" variant="ghost" size="lg" width="100%" onClick={() => onOpenTechnique(tech.id)} />
  );

  if (tech.steps.length === 0 && tech.description === undefined) {
    return (
      <VStack gap={2}>
        <Text type="supporting">아직 표준 설명이 없어요. 사범님께 배운 대로 적으면 그게 카드가 돼요.</Text>
        {hasMemo ? openDetail : null}
      </VStack>
    );
  }

  const trigger = isStandardOpen
    ? '표준 설명 접기'
    : hasMemo
      ? '다 적었으면 표준 설명과 맞춰 보기'
      : '적고 나면 표준 설명과 맞춰 볼 수 있어요';

  return (
    <>
      <Collapsible
        isOpen={isStandardOpen}
        isDisabled={!hasMemo && !isStandardOpen}
        onOpenChange={setIsStandardOpen}
        trigger={<Text type="label">{trigger}</Text>}
      >
        <Reveal preset="drop" when="show">
          <VStack gap={2}>
            {/* 상자 없이 왼쪽 세로줄로 「접힌 안쪽」임만 보인다(스펙 11 2-3) */}
            <VStack gap={4} style={FOLDED_INSIDE}>
              {tech.steps.length > 0 ? (
                <StepList steps={tech.steps.map((step) => ({ key: step, label: marked(step) }))} />
              ) : null}
              {tech.mistakes.length > 0 ? (
                <VStack gap={1}>
                  <Text type="supporting">자주 하는 실수</Text>
                  <Text size="sm">{marked(tech.mistakes.join(' · '))}</Text>
                </VStack>
              ) : null}
              {tech.description !== undefined ? <Text size="sm">{marked(tech.description)}</Text> : null}
            </VStack>
            {openDetail}
          </VStack>
        </Reveal>
      </Collapsible>
      <TermSheet hit={term} onClose={() => setTerm(null)} />
    </>
  );
}

export default function Organize({
  session,
  today,
  hasReflectStep,
  draft,
  onChangeDraft,
  onNext,
  onSkip,
  onMatchUnknown,
  onDone,
  onOpenTechnique,
  coachAnswers = [],
  onExit,
}: OrganizeProps) {
  const { techniqueId, memo, done, position, total, isLast, isMatchSkipped } = resumeOrganize(session, draft);
  const tech: Technique | undefined = byId(techniqueId ?? '');
  /** 들어올 때 본 첫 기술. FlowFrame이 본문을 이미 움직여 주므로 옆 움직임을 겹치지 않는다 */
  const [firstTechniqueId] = useState(techniqueId);
  // 한 번 정리한 기록(기술을 더해 「정리 전」으로 돌아간 것 포함)은 이름 맞추기를 이미 물었다(스펙 8-5)
  const isMatchStep =
    session.unknownNotes.length > 0 &&
    !isMatchSkipped &&
    session.organizedAt === undefined &&
    session.organizedTechniqueIds === undefined;
  // 다음 기술(주소는 그대로)은 맨 위에서 시작한다
  useScrollTopOn(isMatchStep ? 'match' : (techniqueId ?? ''));
  /** 「이 말 옮겨 쓰기」 뒤 입력칸에 커서를 끝에 둔다(9차 써 보기 3). 글이 바뀐 다음 그려진 뒤에 */
  const memoRef = useRef<HTMLTextAreaElement>(null);
  const [caretToEnd, setCaretToEnd] = useState(false);
  useEffect(() => {
    if (!caretToEnd) return;
    setCaretToEnd(false);
    const el = memoRef.current;
    if (el === null) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
    el.scrollTop = el.scrollHeight;
  }, [caretToEnd, memo]);

  // 건너뛴 기술을 나중에 적을 때(이미 정리한 기록)는 이름 맞추기를 한 번 지나왔다
  if (isMatchStep) {
    const skipMatch = () => {
      // 이름을 아는 기술이 하나도 없으면 정리할 것이 없으니 여기서 끝낸다. 적어 둔 글은 기록에 남는다.
      if (total === 0) onDone([]);
      else onNext({ ...writingDraft(session, draft, { techniqueId: techniqueId ?? '', memo, done }), isMatchSkipped: true });
    };
    return (
      <FlowFrame
        onExit={onExit}
        status={formatKoreanDate(session.date)}
        actions={
          <Button label="모르겠어요, 넘어갈게요" variant="secondary" size="lg" width="100%" onClick={skipMatch} />
        }
      >
        <VStack gap={5}>
          <VStack gap={1}>
            <Heading level={1}>먼저 이름부터 맞춰요</Heading>
            <Text color="secondary">이름 없이 적어 둔 게 {session.unknownNotes.length}개 있어요. 찾아서 누르면 맞춰져요.</Text>
          </VStack>
          {session.unknownNotes.map((note, i) => (
            <UnknownMatcher key={note} note={note} onMatch={(id) => onMatchUnknown(i, id)} />
          ))}
        </VStack>
      </FlowFrame>
    );
  }

  if (tech === undefined) {
    return (
      <FlowFrame
        onExit={onExit}
        actions={<Button label="이번 주로" variant="primary" size="lg" width="100%" onClick={onExit} />}
      >
        <EmptyState title="정리할 기술이 없어요" />
      </FlowFrame>
    );
  }

  const hasMemo = memo.trim() !== '';
  const steps = total + (hasReflectStep ? 1 : 0);
  const writing = writingDraft(session, draft, { techniqueId: tech.id, memo, done });

  const advance = () => {
    const all = [...done, { techniqueId: tech.id, memo: memo.trim() }];
    if (isLast) onDone(all);
    else onNext(advanceDraft(session, draft, all));
  };

  const skip = (techniqueIds: string[]) => {
    const all = [...done, ...techniqueIds.map((id): OrganizeEntry => ({ techniqueId: id, memo: null }))];
    // 적던 글은 초안에 남겨 「건너뛴 기술 적기」로 돌아오면 그대로 있게 한다(스펙 8-5)
    onSkip(techniqueIds, writing, all.length >= total ? all : advanceDraft(session, keepTyped(writing), all));
  };

  return (
    <FlowFrame
      onExit={onExit}
      // 끝이 몇 단계 뒤인지 늘 보이게: 돌아보기까지 세고, 지금 기술 이름을 붙인다(스펙 8-2·8-3)
      status={`정리 ${position} / ${steps} · ${tech.ko}`}
      progress={{ value: position, max: steps, label: '정리 진행' }}
      actions={
        // 적은 게 있으면 「다음」만 둔다: 오른쪽 아래 「이 기술은 건너뛰기」가 헷갈렸다(복습 흐름 4). 비어 있으면 「기억 안 나요」
        <HStack gap={2} vAlign="center">
          <Button
            label={!isLast ? '다음 기술' : hasReflectStep ? '다음' : '정리 끝내기'}
            variant="primary"
            size="lg"
            width="100%"
            isDisabled={!hasMemo}
            onClick={advance}
          />
          {hasMemo ? null : (
            <Button label="기억 안 나요" variant="secondary" size="lg" onClick={() => skip([tech.id])} />
          )}
        </HStack>
      }
    >
      {/* 기술이 바뀌면 복습 카드처럼 오른쪽에서 짧게 들어온다. 없으면 건너뛴 것이 티가 안 난다. */}
      <Reveal key={tech.id} preset="next" isEnabled={position > 1 && tech.id !== firstTechniqueId}>
        <VStack gap={5}>
          {position === 1 && diffDays(session.date, today) >= OLD_RECORD_DAYS ? (
            <HStack hAlign="between" vAlign="center" gap={2}>
              <Text type="supporting">기억 안 나는 건 건너뛰어도 돼요</Text>
              {total > 1 ? (
                <Button
                  label="모두 건너뛰기"
                  variant="secondary"
                  size="lg"
                  onClick={() => skip(techniquesToOrganize(session))}
                />
              ) : null}
            </HStack>
          ) : null}

          {/* 이 기록에서 이번에 묻지 않는 기술(전에 정리했거나 건너뛴 것). 첫 기술에서만(복습 흐름 5) */}
          {position === 1
            ? notAskedLines(session).map((line) => (
                <Text key={line} type="supporting">
                  {line}
                </Text>
              ))
            : null}

          {/* 정리 화면은 여유가 있어서, 일본어 읽기를 자연스럽게 눈에 익히는 몇 안 되는 자리다. 한자는 숨긴다(기술 찾아보기 2차 4) */}
          <VStack gap={1}>
            <Text type="supporting">
              {session.date === today ? '오늘 배운 기술' : `${formatKoreanDate(session.date)}에 배운 기술`}
            </Text>
            <Heading level={1}>{tech.ko}</Heading>
            <Text type="supporting">{readingLine(tech)}</Text>
          </VStack>

          {coachAnswers
            .filter((q) => q.techniqueId === tech.id && q.answer !== undefined)
            .map((q) => (
              <CoachQuote
                key={q.id}
                question={q}
                memo={memo}
                onCopy={() => {
                  // 끝의 전언 말투를 떼어 내 문장으로 넣고(9차 써 보기 3), 고칠 수 있게 커서를 끝에 둔다
                  onChangeDraft({ ...writing, memo: withCoachAnswer(memo, asOwnSentence(q.answer ?? '')) });
                  setCaretToEnd(true);
                }}
              />
            ))}

          <TextArea
            ref={memoRef}
            label="기억나는 대로 적어 봐요"
            description="어떻게 잡고, 어디로 밀고, 발은 어디에. 여기 쓴 문장이 그대로 복습 카드가 돼요."
            placeholder="예: 깃을 당기면서 오른발을 깊게 디뎠어요"
            value={memo}
            onChange={(value) => onChangeDraft({ ...writing, memo: value })}
            rows={6}
            width="100%"
          />

          <StandardGuide tech={tech} hasMemo={hasMemo} onOpenTechnique={onOpenTechnique} />
        </VStack>
      </Reveal>
    </FlowFrame>
  );
}
