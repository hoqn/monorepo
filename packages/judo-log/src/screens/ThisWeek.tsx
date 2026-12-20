import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Banner } from '@astryxdesign/core/Banner';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Token } from '@astryxdesign/core/Token';
import { Link } from '@astryxdesign/core/Link';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { APP_TOKENS } from '../design-tokens';
import type { InstructorQuestion, Session } from '../types';
import { byId } from '../data/techniques';
import type { Queue } from '../lib/scheduler';
import { estimateOrganizeMinutes, reviewDescription, type DockPlan, type PrimaryAction } from '../lib/primary-action';
import { Reveal } from '../components/Motion';
import { MOMENT_LABEL } from '../lib/plan';
import { organizeCount, organizeLead } from '../lib/organize';
import { dojoDayCopy, type DojoDayKind } from '../lib/dojo-day';
import { questionListPref } from '../lib/question-list-pref';
import { followMainToElement, scrollMainToElement } from '../components/ScrollMemory';
import {
  addDays,
  formatDaysAhead,
  formatKoreanDate,
  formatShortDate,
  nextTrainingDate,
  startOfWeek,
  weekdayLabel,
  weekdayOf,
} from '../lib/date';

interface ThisWeekProps {
  today: string;
  plan: DockPlan;
  queue: Queue;
  sessions: Session[];
  /** 정리하면 먼저 나올 기록(`organizeOrder`의 첫 것: 오늘 기록 → 밀린 지난 기록, 8차 써 보기 1) */
  organizeNext: Session | undefined;
  trainingWeekdays: number[];
  saveFailed: boolean;
  onAction: (action: PrimaryAction) => void;
  onLogToday: () => void;
  /** 저장한 기록 고치기(스펙 2). 지난 기록 줄과 「오늘 기록 고치기」 */
  onEditRecord: (sessionId: string) => void;
  onOpenSettings: () => void;
  onDownloadBackup: () => void;
  /** 「사범님께 물을 것」 중 답을 아직 못 들은 것. 새로 담은 것이 위(`newestFirst`) */
  questions: InstructorQuestion[];
  /** 「답 들었어요」: 답 적기 시트를 연다(스펙 14 2-1) */
  onAnswerQuestion: (question: InstructorQuestion) => void;
  /** 답이 적힌 질문 수. 하나라도 있으면 「들은 답 N개」 단추가 생긴다(스펙 14 3장) */
  answeredCount: number;
  /** 「답 없이 목록에서 빼기」로 뺀 질문 수. 답은 없고 이것만 있으면 단추가 「뺀 질문 N개」(7차 써 보기 9) */
  skippedCount: number;
  onOpenAnswered: () => void;
  /** 「뺀 질문 N개」 줄(8차 써 보기 8). 들은 답 시트를 뺀 질문을 펼친 채로 연다 */
  onOpenSkipped: () => void;
  /** 「질문 적기」: 내 말로 적는 시트를 연다(스펙 12) */
  onWriteQuestion: () => void;
  /** 내 질문(origin 'mine')의 「고치기」 */
  onEditQuestion: (question: InstructorQuestion) => void;
  /**
   * 질문을 담거나 고칠 때마다 1씩 는다. 바뀌면 접혀 있던 「사범님께 물을 것」을 펼친다
   * (6차 써 보기: 적고 나서도 접힌 채라 방금 적은 질문이 안 보였다).
   */
  questionRevealSignal: number;
  /** 맨 위 「대련 계획」 카드(`PlanCard`) */
  planCard: ReactNode;
  /** 리듬 자리 문구(`rhythmLabel`). 기록이 없으면 null(스펙 4) */
  rhythmLabel: string | null;
  /** 지난주 하나만 비고 이번 주에 아직 안 갔다: 리듬 줄이 이번 주 카드로 올라온다 */
  isLastWeekOpen: boolean;
  /** 이번 주가 쉬는 주 */
  isRestWeek: boolean;
  /** 밀린 카드 문장을 감출 때(쉬는 주·복귀 중·복귀한 주) */
  hideDeferred: boolean;
  /** 리듬 시트에 볼 것이 있는가(`canOpenRhythm`). 없으면 「지난 기록」 옆 리듬은 누를 수 없는 보조 글자 */
  canOpenRhythm: boolean;
  onOpenRhythm: () => void;
  /** 「도장 가는 날」 카드(`dojoDayOf`). 안 띄울 날이거나 그날 닫았으면 null */
  dojoDay: DojoDayKind | null;
  /** 잠금 화면 알림을 눌러 들어왔다(`#/?open=questions`). 물을 것을 펼치고 `onOpenQuestionsHandled`로 주소를 되돌린다 */
  isOpenQuestionsRequest?: boolean;
  onOpenQuestionsHandled?: () => void;
  /** 카드 「닫기」: 그날은 다시 안 보인다 */
  onDismissDojoDay: () => void;
}

/** 「사범님께 물을 것」에서 바로 보이는 줄 수. 나머지는 접는다. */
/**
 * 할 일 줄 머리 칸(스펙 13 3). 점·달력·체크 모두 폭 20px 칸 가운데, 높이는 제목 한 줄이라 둘째 줄 옆이 아니라 제목 옆에 선다.
 * 끝 화살표도 같은 칸 높이로 제목 줄에 맞춘다(줄은 `style={TOP_ALIGNED}`).
 */
const TODO_HEAD: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 'var(--spacing-5)',
  height: 'calc(var(--text-label-size) * var(--text-label-leading))',
};
/** 줄 머리·끝을 제목 줄에 맞춘다(Astryx Item `align="start"`와 같은 값. ListItem 타입에는 그 속성이 없다) */
const TOP_ALIGNED: CSSProperties = { alignItems: 'flex-start' };
/** 지금 할 일: 남색 채운 원 10px */
const NOW_DOT: CSSProperties = { width: APP_TOKENS.todoDot, height: APP_TOKENS.todoDot, backgroundColor: 'var(--color-accent)' };
/** 다음 할 일: 테두리만 있는 원 10px. 「먼저 이것」이 색과 꼴 둘 다로 갈린다 */
const NEXT_DOT: CSSProperties = {
  width: APP_TOKENS.todoDot,
  height: APP_TOKENS.todoDot,
  boxSizing: 'border-box',
  backgroundColor: 'transparent',
  borderStyle: 'solid',
  borderWidth: APP_TOKENS.todoDotRing,
  borderColor: 'var(--color-border-emphasized)',
};
/** 「지금 할 일」 제목만 600, 나머지 400 */
const NOW_LABEL: CSSProperties = { fontWeight: 'var(--font-weight-semibold)' };
const REST_LABEL: CSSProperties = { fontWeight: 'var(--font-weight-normal)' };

/** 이번 주 카드의 할 일·알림 줄. 머리(점·아이콘)와 끝 화살표를 제목 줄에 맞춘다 */
function TodoRow({
  head,
  isNow = false,
  label,
  description,
  onClick,
}: {
  head: ReactNode;
  isNow?: boolean;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <ListItem
      style={TOP_ALIGNED}
      startContent={<span style={TODO_HEAD}>{head}</span>}
      label={label}
      labelStyle={isNow ? NOW_LABEL : REST_LABEL}
      description={description}
      endContent={
        <span style={TODO_HEAD}>
          <Icon icon="chevronRight" color="secondary" />
        </span>
      }
      onClick={onClick}
    />
  );
}

const VISIBLE_QUESTIONS = 3;

/** 지난 기록에서 바로 보이는 주 수. 나머지는 「더 보기」로 접는다(라운드 6에 2 → 1: 가장 덜 급한 덩어리). */
const VISIBLE_WEEKS = 1;

function techniqueNames(session: Session): string {
  return namesOf(session.techniqueIds, session.unknownNotes.length);
}

function namesOf(techniqueIds: string[], unknown: number): string {
  const named = techniqueIds.map((id) => byId(id)?.ko ?? id);
  if (named.length === 0) return unknown > 0 ? `이름 못 붙인 것 ${unknown}개` : '출석만 남겼어요';
  return unknown > 0 ? `${named.join(', ')} 외 ${unknown}개` : named.join(', ');
}


/** 지난 기록을 월요일 시작 주 단위로 묶는다. 최근 주가 위. */
function groupByWeek(sessions: Session[]): Array<{ weekStart: string; sessions: Session[] }> {
  const groups = new Map<string, Session[]>();
  [...sessions]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .forEach((s) => {
      const key = startOfWeek(s.date);
      groups.set(key, [...(groups.get(key) ?? []), s]);
    });
  return [...groups.entries()].map(([weekStart, list]) => ({ weekStart, sessions: list }));
}

/**
 * 「지금 할 일」 한 줄. Dock 버튼 문구(「정리하기 · 약 5분」)만으로는 무엇을 하는지 안 보여서,
 * 여기서 대상(어느 날 기록, 어떤 기술)과 걸리는 시간을 풀어 쓴다.
 */
function describe(
  action: PrimaryAction,
  pending: Session | undefined,
  today: string,
): { label: string; description: string } {
  switch (action.kind) {
    case 'organize':
      return {
        label: '정리하기',
        description:
          pending === undefined
            ? `약 ${action.minutes}분`
            : // 걸리는 시간을 앞에: 줄이 좁아 끝이 말줄임될 때 시간이 먼저 잘렸다(라운드 6)
              // 어느 날 것인지는 Dock 버튼과 같은 말(「오늘 · 어깨로메치기」, 8차 써 보기 1). 시간도 그 기록 몫이다
              `약 ${estimateOrganizeMinutes(organizeCount(pending))}분 · ${organizeLead(pending, today)}`,
      };
    case 'review':
      if (action.planCard === 'only') return { label: '목표 떠올리기', description: '30초 · 눈 감고 세 번 그려 봐요' };
      return {
        label: `복습 ${action.count}장`,
        description: reviewDescription(action),
      };
    case 'resume':
      return { label: action.label, description: '하던 자리부터 이어서 봐요' };
    case 'checkin':
      return { label: action.label, description: '다녀왔으면 기록하고, 아니면 넘어가요' };
    case 'log':
      return { label: action.label, description: '배운 기술을 30초 만에 남겨요' };
    case 'edit':
      return { label: action.label, description: '' };
    case 'plan':
      return { label: '대련 목표 정하기', description: '약 1분 · 다음 대련에서 잡을 순간 하나' };
  }
}

/**
 * 「이번 주」. 한 주가 한 화면이다(설계 P3).
 * 위에서부터: 대련 계획(6라운드) → 이번 주 카드(띠·할 일·다음 수련) → 사범님께 물을 것(질문이 있으면 펼침, 접으면 기억) → 지난 기록.
 * 수련 목표·8주 리듬은 아직 없다(1단계).
 */
export default function ThisWeek({
  today,
  plan,
  queue,
  sessions,
  organizeNext,
  trainingWeekdays,
  saveFailed,
  onAction,
  onLogToday,
  onEditRecord,
  onOpenSettings,
  onDownloadBackup,
  questions,
  onAnswerQuestion,
  answeredCount,
  skippedCount,
  onOpenAnswered,
  onOpenSkipped,
  onWriteQuestion,
  onEditQuestion,
  questionRevealSignal,
  planCard,
  rhythmLabel,
  isLastWeekOpen,
  isRestWeek,
  hideDeferred,
  canOpenRhythm,
  onOpenRhythm,
  dojoDay,
  isOpenQuestionsRequest = false,
  onOpenQuestionsHandled,
  onDismissDojoDay,
}: ThisWeekProps) {
  const monday = startOfWeek(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const sessionDates = new Set(sessions.map((s) => s.date));
  /** 오늘을 포함한 다음 수련일 */
  const upcoming = nextTrainingDate(today, trainingWeekdays);
  /** 오늘 다음의 수련일(완료 상태 문구용) */
  const training = nextTrainingDate(addDays(today, 1), trainingWeekdays);
  const pendingList = sessions.filter((s) => s.organizedAt === undefined);
  const pendingIds = new Set(pendingList.map((s) => s.id));
  const weeks = groupByWeek(sessions);

  /**
   * 「다녀왔어요」 진입점 정리(4라운드). 전에는 수련일에 Dock 주 버튼·「지금 할 일」 첫 줄·주간 카드 줄에 같은 일이
   * 최대 세 번 보였다. 규칙:
   * - 기록(log)·확인(checkin)은 Dock 주 버튼이 문구만으로 다 말하므로 「지금 할 일」에 다시 쓰지 않는다.
   * - 정리·복습·이어 하기는 Dock 문구로는 무엇을 하는지 안 보여서(3라운드 진단 2) 대상과 시간을 풀어 쓴 첫 줄로 남긴다.
   * - 주간 카드의 「오늘 도장 다녀왔어요」는 Dock 주 버튼이 기록이 아닐 때만(비수련일 출석) 둔다. 순위 5의 보조 버튼도 기록이다.
   * 그래서 「다녀왔어요」는 어느 순위에서든 한 곳에만 보인다.
   */
  const isDockLog = plan.primary.kind === 'log' || plan.primary.kind === 'edit';
  /** 오늘 남긴 기록. 둘이면 나중에 저장한 것(스펙 2) */
  const todaySession = sessions.filter((s) => s.date === today).at(-1);
  const todos: PrimaryAction[] = plan.isAllDone
    ? []
    : [plan.primary, ...plan.others].filter((a, i) => !(i === 0 && (a.kind === 'log' || a.kind === 'checkin')));
  // 「사범님께 물을 것」 펼침(7차 써 보기 8). 질문이 있으면 기본으로 펼치고, 접으면 그 상태를 기억한다(`lib/question-list-pref.ts`).
  // 질문을 담거나 고치면 펼친다(렌더 중 조정). 펼친 것도 기억한다: 방금 적은 질문을 본 뒤 다시 와도 펼쳐 있게
  const [isQuestionsOpen, setQuestionsOpenState] = useState(() => questionListPref.isOpen());
  const setQuestionsOpen = (isOpen: boolean) => {
    setQuestionsOpenState(isOpen);
    questionListPref.set(isOpen);
  };
  const [seenReveal, setSeenReveal] = useState(questionRevealSignal);
  if (seenReveal !== questionRevealSignal) {
    setSeenReveal(questionRevealSignal);
    setQuestionsOpenState(true);
    questionListPref.set(true);
  }
  // 잠금 화면 알림으로 들어왔다: 물을 것을 펼친다. 화면은 맨 위에서 연다(화면 이동 규칙). 「도장 가는 날」 카드와 물을 것 수가 맨 위에 있다
  useEffect(() => {
    if (!isOpenQuestionsRequest) return;
    setQuestionsOpenState(true);
    questionListPref.set(true);
    onOpenQuestionsHandled?.();
  }, [isOpenQuestionsRequest, onOpenQuestionsHandled]);
  const questionSectionRef = useRef<HTMLElement>(null);
  /** 「도장 가는 날」 카드 → 물을 것 묶음을 펼치고 그 머리를 본문 맨 위로(움직임 없이 바로, 스크롤 규칙과 같게) */
  const openQuestionList = () => {
    // 펼친 것은 기억한다(7차 써 보기 8). 이 탭도 사용자가 펼친 것
    setQuestionsOpen(true);
    const el = questionSectionRef.current;
    if (el !== null) scrollMainToElement(el);
  };
  const dojoDayCard =
    dojoDay === null ? null : (
      <DojoDayCard
        {...dojoDayCopy(dojoDay, questions.length)}
        onOpen={questions.length > 0 ? openQuestionList : onWriteQuestion}
        onDismiss={onDismissDojoDay}
      />
    );
  /**
   * 목록이 펼쳐 있으면 「질문 적기」가 목록 아래라, 거기서 담은 새 질문(맨 위 줄)이 화면 위로 밀려 안 보인다(320).
   * 담거나 고친 뒤 묶음 머리가 화면 위로 나가 있으면 머리가 보이게 내린다(7차 써 보기 8)
   */
  const isFirstReveal = useRef(true);
  useEffect(() => {
    if (isFirstReveal.current) {
      isFirstReveal.current = false;
      return;
    }
    const el = questionSectionRef.current;
    if (el === null || el.getBoundingClientRect().top >= 0) return;
    followMainToElement(() => questionSectionRef.current);
  }, [questionRevealSignal]);
  const isAfterDojo = todos.length > 0 && todos[0]?.kind !== plan.primary.kind;
  /** 계획 카드는 다녀온 기록이 생기면 그날은 안 나온다. 그래서 「다녀와서」가 아니라 가기 전에 볼 것이다 */
  const when = (action: PrimaryAction) => {
    if (!isAfterDojo) return '';
    if (action.kind === 'review' && action.planCard !== null) return plan.primary.kind === 'log' ? '가기 전에 · ' : '';
    return '다녀와서 · ';
  };

  const questionRow = (q: InstructorQuestion) => (
    <VStack key={q.id} gap={2}>
      <Text>{q.text}</Text>
      <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
        {q.techniqueId !== undefined ? (
          <Link href={`#/tech/${q.techniqueId}`} size="sm" color="secondary" hasUnderline>
            {byId(q.techniqueId)?.ko ?? q.techniqueId}
          </Link>
        ) : q.origin === 'mine' ? (
          <Text type="supporting">내 질문</Text>
        ) : (
          <Text type="supporting">{q.moment !== undefined ? `대련 목표 · ${MOMENT_LABEL[q.moment]}` : '대련 목표'}</Text>
        )}
        {/* 「고치기」는 내 말로 적은 질문만. 가이드·대련 목표 질문은 출처 있는 원문이라 고치지 않는다(스펙 12 3-2) */}
        <HStack gap={2} vAlign="center">
          {q.origin === 'mine' ? (
            <Button label="고치기" variant="ghost" size="lg" onClick={() => onEditQuestion(q)} />
          ) : null}
          <Button label="답 들었어요" variant="secondary" size="lg" onClick={() => onAnswerQuestion(q)} />
        </HStack>
      </HStack>
    </VStack>
  );

  /**
   * 「뺀 질문 N개」 줄(8차 써 보기 8, PO 결정 9). 들은 답 시트 맨 아래에만 있어서 들은 답이 없거나 그 시트를 모르면 못 찾았다.
   * 물을 것 목록 맨 아래 한 줄. 목록이 비었으면 「질문 적기」 위에. 들은 답도 없으면 아래 단추가 이미 「뺀 질문 N개」라 두지 않는다
   */
  const skippedRow =
    skippedCount > 0 && (questions.length > 0 || answeredCount > 0) ? (
      <List>
        <ListItem
          label={`뺀 질문 ${skippedCount}개`}
          description="답 없이 목록에서 뺀 질문이에요"
          endContent={<Icon icon="chevronRight" color="secondary" />}
          onClick={onOpenSkipped}
        />
      </List>
    ) : null;

  const withDividers = (list: InstructorQuestion[]) =>
    list.map((q, i) => (
      <VStack key={q.id} gap={4}>
        {i > 0 ? <Divider /> : null}
        {questionRow(q)}
      </VStack>
    ));

  /**
   * 사범님께 물을 것. 질문이 있으면 펼쳐 두고, 사용자가 접으면 접은 채로 기억한다(7차 써 보기 8. 전에는 수련일과 그다음 날만 펼쳤다).
   * 담거나 고친 뒤에는 펼친다(`questionRevealSignal`). 안쪽 「N개 더 보기」는 그대로 둔다(고친 줄이 그 안에 있을 수 있다).
   */
  const questionList = (
    <Collapsible
      isOpen={isQuestionsOpen}
      onOpenChange={setQuestionsOpen}
      trigger={
        <HStack gap={2} vAlign="center">
          <Heading level={3}>사범님께 물을 것</Heading>
          <Text type="supporting">{questions.length}개</Text>
        </HStack>
      }
    >
      <Reveal preset="drop" when="show">
        <Card padding={4} elevation="low">
          <VStack gap={4}>
            {withDividers(questions.slice(0, VISIBLE_QUESTIONS))}
            {questions.length > VISIBLE_QUESTIONS ? (
              <Collapsible
                defaultIsOpen={false}
                trigger={<Text type="label">{questions.length - VISIBLE_QUESTIONS}개 더 보기</Text>}
              >
                <Reveal preset="drop" when="show">
                  <VStack gap={4}>
                    <Divider />
                    {withDividers(questions.slice(VISIBLE_QUESTIONS))}
                  </VStack>
                </Reveal>
              </Collapsible>
            ) : null}
            {skippedRow !== null ? (
              <VStack gap={1}>
                <Divider />
                {skippedRow}
              </VStack>
            ) : null}
          </VStack>
        </Card>
      </Reveal>
    </Collapsible>
  );

  /**
   * 묶음은 늘 있다(스펙 12 3-1). 「질문 적기」는 접기 밖이라 접힌 날에도 한 번에 닿는다
   * (접기 트리거는 줄 전체가 하나의 단추라 그 안에 넣으면 단추 안 단추가 된다).
   */
  const questionSection = (
    <VStack gap={3} ref={questionSectionRef}>
      {questions.length > 0 ? (
        questionList
      ) : (
        <>
          <HStack gap={2} vAlign="center">
            <Heading level={3}>사범님께 물을 것</Heading>
          </HStack>
          <Text type="supporting">도장에서 물어볼 걸 적어 두면 수련일에 여기 펼쳐져요.</Text>
          {skippedRow}
        </>
      )}
      <HStack gap={2} wrap="wrap">
        <Button label="질문 적기" variant="secondary" size="lg" onClick={onWriteQuestion} />
        {/* 답 적힌 질문은 목록에서 빠진다. 다시 볼 곳(스펙 14 3장). 기술 없는 질문의 답도 여기서.
            「질문 적기」와 같은 테두리 단추(7차 써 보기 7). 답은 없고 뺀 질문만 있으면 그 수로(같은 시트, 7차 써 보기 9) */}
        {answeredCount > 0 || skippedCount > 0 ? (
          <Button
            label={answeredCount > 0 ? `들은 답 ${answeredCount}개` : `뺀 질문 ${skippedCount}개`}
            variant="secondary"
            size="lg"
            onClick={onOpenAnswered}
          />
        ) : null}
      </HStack>
    </VStack>
  );

  /**
   * 「이번 주」 화면은 세 층이다(디자인 라운드 6, 3-1).
   * ① 대련 계획(히어로) ② 이번 주 카드 하나: 띠 + 할 일 + 다음 수련 ③ 접힌 것: 물을 것(질문이 있으면 펼침)·지난 기록(최근 한 주).
   * 전에는 주간 카드·「지금 할 일」·물을 것·지난 기록이 각자 제목과 카드를 달고 쌓여 본문이 두 화면 가까이 됐다(본문 1282, 보이는 높이 694).
   */
  return (
    <VStack gap={8}>
      {saveFailed ? (
        <Banner
          status="error"
          title="저장 공간이 꽉 찼어요"
          description="백업을 내려받고 오래된 기록을 정리해 주세요"
          endContent={<Button label="백업 내려받기" size="lg" onClick={onDownloadBackup} />}
        />
      ) : null}

      {/* 수련일·전날 저녁에만. 물을 것을 떠올리는 일이 그날 가장 먼저라 계획 카드보다 위(질문 알림 1단계) */}
      {dojoDayCard}

      {/* 출근길·도장 가는 길에 첫 줄에서 문장을 읽고 닫을 수 있게 맨 위에 둔다(설계 4-1). */}
      {planCard}

      <Card padding={4} elevation="low">
        <VStack gap={4}>
          {/* 주간 띠. 빈 날을 칠하지 않는다(설계 P3): 다녀온 날과 수련일에만 표시한다. */}
          <Grid columns={7} gap={1}>
            {week.map((date) => {
              const went = sessionDates.has(date);
              const isTraining = trainingWeekdays.includes(weekdayOf(date));
              const isToday = date === today;
              const isPast = date < today;
              return (
                <VStack key={date} gap={1} hAlign="center">
                  <Text size="sm" color={isToday ? 'primary' : 'secondary'} weight={isToday ? 'bold' : 'normal'}>
                    {isToday ? '오늘' : weekdayLabel(weekdayOf(date))}
                  </Text>
                  <Text
                    type="large"
                    weight={isToday || went ? 'bold' : 'normal'}
                    color={went || isToday ? 'primary' : isTraining ? 'secondary' : 'disabled'}
                    hasTabularNumbers
                  >
                    {Number(date.slice(8))}
                  </Text>
                  {went ? (
                    <StatusDot
                      variant="accent"
                      label={`${formatShortDate(date)} 다녀왔어요`}
                      icon={<Icon icon="check" size="xsm" />}
                    />
                  ) : isTraining && !isRestWeek ? (
                    <StatusDot
                      variant="neutral"
                      label={isPast ? `${formatShortDate(date)} 수련일, 기록 없음` : `${formatShortDate(date)} 수련일`}
                    />
                  ) : (
                    <Text size="sm" color="disabled">
                      {' '}
                    </Text>
                  )}
                </VStack>
              );
            })}
          </Grid>

          <Divider />

          <List>
            {/*
              할 일. Dock 주 버튼과 같은 일이지만 Dock 문구만으로는 무엇을 하는지 안 보여서(3라운드 진단 2) 대상과 시간을
              풀어 쓴다. 전에는 「지금 할 일」 제목과 카드를 따로 달았다. 지금은 이번 주 카드의 첫 줄이다.
            */}
            {plan.isAllDone ? (
              <ListItem
                style={TOP_ALIGNED}
                startContent={
                  <span style={TODO_HEAD}>
                    <StatusDot variant="neutral" label="할 일 없음" />
                  </span>
                }
                label="이번 주 할 일 끝"
                description={
                  training === null
                    ? '도장에 다녀오면 기록부터 남겨요'
                    : `다음 수련은 ${weekdayLabel(weekdayOf(training))}요일, ${formatDaysAhead(today, training)}예요`
                }
              />
            ) : (
              todos.map((action, i) => {
                const { label, description } = describe(action, organizeNext, today);
                const isNow = i === 0 && action.kind === plan.primary.kind;
                return (
                  <TodoRow
                    key={action.kind}
                    isNow={isNow}
                    label={label}
                    // Dock 주 버튼이 기록·확인이면 여기 남는 일은 도장 다녀온 뒤의 일이다(전의 「다녀와서 할 일」 제목)
                    description={`${when(action)}${description}`}
                    head={
                      isNow ? (
                        <StatusDot variant="accent" label="지금 할 일" style={NOW_DOT} />
                      ) : (
                        <StatusDot variant="neutral" label="다음 할 일" style={NEXT_DOT} />
                      )
                    }
                    onClick={() => onAction(action)}
                  />
                );
              })
            )}
            {/* 오늘 정리를 끝내 큰 버튼에서 뺀 밀린 지난 기록(9차 써 보기 2). 하지 않아도 되는 일이라 보조 줄로만 */}
            {plan.laterOrganize !== undefined ? (
              <TodoRow
                head={<Icon icon="clock" color="secondary" />}
                label={`밀린 기록 ${plan.laterOrganize.count}개`}
                description={organizeNext !== undefined ? `나중에 해도 돼요 · ${organizeLead(organizeNext, today)}` : '나중에 해도 돼요'}
                onClick={() => onAction({ kind: 'organize', label: '', minutes: 0 })}
              />
            ) : null}
            {/* 지난주 하나만 비었을 때 리듬 줄이 여기로 올라온다. 쉬는 주로 둘지 정하기 가장 좋은 때다(스펙 4) */}
            {isLastWeekOpen && rhythmLabel !== null ? (
              <TodoRow
                head={<Icon icon="calendar" color="secondary" />}
                label={rhythmLabel}
                description="지난주를 쉬는 주로 둘 수 있어요"
                onClick={onOpenRhythm}
              />
            ) : null}
            {isRestWeek ? (
              <TodoRow
                head={<Icon icon="calendar" color="secondary" />}
                label="이번 주는 쉬는 주예요"
                description="다녀오면 저절로 간 주가 돼요"
                onClick={onOpenRhythm}
              />
            ) : trainingWeekdays.length === 0 ? (
              <TodoRow
                head={<Icon icon="calendar" color="secondary" />}
                label="도장 가는 요일을 알려 주세요"
                description="수련 전날 그 기술부터 복습해요. 몰라도 돼요"
                onClick={onOpenSettings}
              />
            ) : todaySession !== undefined && (upcoming === null || upcoming === today) && queue.boostedCount === 0 ? (
              // 오늘 다녀와 기록까지 남겼으면 「오늘 도장 가는 날이에요」는 이미 지난 말이다(9차 써 보기 5). 요일 바꾸기는 설정에서
              null
            ) : (
              <TodoRow
                head={<Icon icon="calendar" color="secondary" />}
                label={
                  // 맨 위 「도장 가는 날」 카드가 같은 말을 하고 있으면 여기는 요일 바꾸기 줄로만(같은 말 두 번 없이)
                  dojoDay === 'today'
                    ? '수련 요일 바꾸기'
                    : upcoming === null || upcoming === today
                      ? '오늘 도장 가는 날이에요'
                      : `다음 수련 ${formatKoreanDate(upcoming)}`
                }
                description={
                  queue.boostedCount > 0
                    ? `수련이 가까워서 카드 ${queue.boostedCount}장을 앞당겼어요`
                    : dojoDay === 'today'
                      ? '수련이 없는 날이면 여기서 바꿔요'
                      : upcoming === null || upcoming === today
                        ? '수련 요일 바꾸기'
                      : `${formatDaysAhead(today, upcoming)} · 수련 요일 바꾸기`
                }
                onClick={onOpenSettings}
              />
            )}
            {/* 비수련일 출석은 드물어서 Dock이 아니라 여기 둔다(설계 3-3). 오늘 기록이 있으면 고치기로 연다(스펙 2). */}
            {isDockLog ? null : todaySession !== undefined ? (
              <TodoRow
                head={<Icon icon="check" color="secondary" />}
                label="오늘 기록 고치기"
                description={techniqueNames(todaySession)}
                onClick={() => onEditRecord(todaySession.id)}
              />
            ) : (
              <TodoRow
                head={<Icon icon="check" color="secondary" />}
                label="오늘 도장 다녀왔어요"
                description="배운 기술을 30초 만에 남겨요"
                onClick={onLogToday}
              />
            )}
          </List>
          {queue.deferredCount > 0 && queue.cards.length > 0 && !plan.isAllDone && !hideDeferred ? (
            <Text type="supporting">
              밀린 카드가 많아서 오늘은 중요한 것부터 {queue.cards.length}장만 볼게요. 나머지 {queue.deferredCount}장은
              내일 이어서 봐요.
            </Text>
          ) : null}
        </VStack>
      </Card>

      {questionSection}

      <VStack gap={3}>
        {/* 리듬은 지난 기록을 한 줄로 요약한 것이라 제목 오른쪽에 둔다. 올라와 있으면 여기서는 감춘다(스펙 4) */}
        <HStack hAlign="between" vAlign="center">
          <Heading level={3}>지난 기록</Heading>
          {/* 누를 수 있으면 오른쪽 화살표, 없으면 보조 글자(S씨 써 보기 9: 글자 단추라 누를 수 있는지 몰랐다) */}
          {rhythmLabel !== null && !isLastWeekOpen ? (
            canOpenRhythm ? (
              <Button
                label={rhythmLabel}
                variant="ghost"
                size="lg"
                endContent={<Icon icon="chevronRight" color="secondary" />}
                onClick={onOpenRhythm}
              />
            ) : (
              <Text type="supporting">{rhythmLabel}</Text>
            )
          ) : null}
        </HStack>
        {weeks.length === 0 ? (
          // 빈 상태는 상자 없이 보조 글자로(스펙 10 2-2)
          <VStack gap={1}>
            <Text>아직 기록이 없어요</Text>
            <Text type="supporting">도장에 다녀와서 기술 이름만 톡톡 남기면 여기에 한 주씩 쌓여요</Text>
          </VStack>
        ) : (
          <VStack gap={4}>
            {weeks.slice(0, VISIBLE_WEEKS).map((group) => (
              <WeekGroup key={group.weekStart} {...group} monday={monday} pendingIds={pendingIds} onOpen={onEditRecord} />
            ))}
            {weeks.length > VISIBLE_WEEKS ? (
              <Collapsible
                defaultIsOpen={false}
                trigger={<Text type="label">이전 기록 {weeks.length - VISIBLE_WEEKS}주 더 보기</Text>}
              >
                <Reveal preset="drop" when="show">
                  <VStack gap={4}>
                    {weeks.slice(VISIBLE_WEEKS).map((group) => (
                      <WeekGroup key={group.weekStart} {...group} monday={monday} pendingIds={pendingIds} onOpen={onEditRecord} />
                    ))}
                  </VStack>
                </Reveal>
              </Collapsible>
            ) : null}
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}

/**
 * 「도장 가는 날」 카드. 이번 주 카드와 같은 꼴(카드 하나, 테두리 없이 그림자 low, 할 일 줄)이고 남색·회색만 쓴다(붉은 포인트 없음).
 * 줄 전체가 하나의 단추라 「오늘은 그만 보기」는 줄 밖 아래에 둔다(단추 안 단추를 만들지 않는다).
 */
function DojoDayCard({
  label,
  description,
  onOpen,
  onDismiss,
}: {
  label: string;
  description: string;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  return (
    <Card padding={2} elevation="low">
      <VStack gap={0}>
        <List>
          <TodoRow
            head={<Icon icon="calendar" color="accent" />}
            isNow
            label={label}
            description={description}
            onClick={onOpen}
          />
        </List>
        {/* 「닫기」는 다시 나오는지 몰라 못 눌렀다(8차 써 보기 2). 하는 일을 그대로 말한다.
            제목 오른쪽에 두면 제목이 세 줄로 잘려(9차 써 보기 6) 카드 아래 작은 글 단추로. 누르는 높이 44 그대로 */}
        <HStack hAlign="end">
          <Button label="오늘은 그만 보기" variant="ghost" size="lg" onClick={onDismiss}>
            <Text type="supporting">오늘은 그만 보기</Text>
          </Button>
        </HStack>
      </VStack>
    </Card>
  );
}

function WeekGroup({
  weekStart,
  sessions,
  monday,
  pendingIds,
  onOpen,
}: {
  weekStart: string;
  sessions: Session[];
  monday: string;
  pendingIds: Set<string>;
  onOpen: (sessionId: string) => void;
}) {
  return (
    <VStack gap={1}>
      <HStack hAlign="between" vAlign="center">
        <Text type="supporting">{weekStart === monday ? '이번 주' : `${formatShortDate(weekStart)}부터 한 주`}</Text>
      </HStack>
      <Card padding={0} elevation="low">
        <List hasDividers>
          {sessions.map((s) => (
            <ListItem
              key={s.id}
              label={formatKoreanDate(s.date)}
              description={techniqueNames(s)}
              // 줄 전체가 기록 고치기(스펙 2). 「정리 전」은 화살표 왼쪽에 그대로
              endContent={
                <HStack gap={2} vAlign="center">
                  {pendingIds.has(s.id) ? <Token label="정리 전" size="sm" /> : null}
                  <Icon icon="chevronRight" color="secondary" />
                </HStack>
              }
              onClick={() => onOpen(s.id)}
            />
          ))}
        </List>
      </Card>
    </VStack>
  );
}
