import { useMemo, useState } from 'react';
import { useUnsavedInput } from '../lib/unsaved-input';
import { DateInput } from '@astryxdesign/core/DateInput';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Card } from '@astryxdesign/core/Card';
import { Banner } from '@astryxdesign/core/Banner';
import type { Session, SparringPlan, Technique } from '../types';
import { CORE_TECHNIQUES, byId, searchTechniques } from '../data/techniques';
import { formatKoreanDate } from '../lib/date';
import { organizeSubject } from '../lib/organize';
import { answerSummary, type PlanAnswer } from '../lib/plan';
import type { Loss, MemoRef } from '../lib/records';
import PlanAnswerChips, { EMPTY_CHIPS, answerFromChips, chipsFromAnswer, type PlanChipState } from './PlanChips';
import ConfirmSheet from './ConfirmSheet';
import MemoEditSheet from './MemoEditSheet';
import { APP_TOKENS } from '../design-tokens';

interface QuickLogProps {
  isOpen: boolean;
  /** 기록할 날짜. 「어제 다녀왔어요?」에서 오면 그 수련일이다. 고치기면 그 기록의 날짜 */
  date: string;
  today: string;
  /** 최근에 태그한 기술 — 칩 맨 앞에 둔다 */
  recentTechniqueIds: string[];
  /**
   * 최근 기록보다 앞에 둘 기술(8차 써 보기 6): 열린 물을 것·들은 답이 붙은 기술, 최근 본 기술 순. 질문까지 적은 기술이
   * 목록에 없어 「목록에 없어요」로 찾아야 했다
   */
  priorityTechniqueIds?: string[];
  /**
   * 저장 화면(8차 써 보기 1). 있으면 시트가 「오늘 배운 ○○, 지금 정리할까요?」로 바뀐다. 새 기록만
   */
  saved?: SavedInfo | null;
  /** 저장 화면 「지금 정리하기」 */
  onOrganizeNow?: () => void;
  /**
   * 그날의 대련 계획(그날 활성이던 것). 있으면 계획 칩 하나를 같은 시트에서 받는다(설계 11-3, U4).
   * 날짜를 바꾸면 그날 계획으로 다시 정한다(스펙 2)
   */
  planFor: (date: string) => SparringPlan | undefined;
  /** 저장한 기록이면 고치기(스펙 2). 기록마다 `key`를 달리해 처음 값을 다시 읽는다 */
  record?: Session;
  /** 고치기: 그 기록의 그날 계획 답 */
  initialAnswer?: PlanAnswer | null;
  /** 고치기: 기술을 `next`만 남기면 잃는 메모·카드 */
  lossOf?: (next: string[]) => Loss;
  /** 새 기록: 그날 이미 남긴 기록이 있는가 */
  hasRecordOn: (date: string) => boolean;
  /** 새 기록: 그날 기록이 있을 때 「그 기록 고치기」(고치기 시트로 바꾼다, 스펙 8-5) */
  onEditRecordOn?: (date: string) => void;
  /** 새 기록에서 날짜를 바꾸면 주소(`?date=`)도 바꾼다 */
  onChangeDate: (date: string) => void;
  onSave: (
    techniqueIds: string[],
    unknownNotes: string[],
    date: string,
    answer: PlanAnswer | null,
    plan: SparringPlan | undefined,
    /** 「오늘은 대련 안 했어요」(스펙 8-5). 그날 목표가 있을 때만 true가 된다 */
    noSparring: boolean,
  ) => void;
  onDelete?: () => void;
  /** 고치기: 이 기록을 정리하며 적은 말(스펙 8-5 「적은 말 고치기」) */
  memos?: MemoRef[];
  onEditMemo?: (ref: MemoRef, memo: string) => void;
  /** 「건너뛴 기술 적기」 */
  onWriteSkipped?: () => void;
  onClose: () => void;
}

const MAX_CHIPS = 8;

/** 저장 화면에 보일 것 */
export interface SavedInfo {
  session: Session;
  /** 맨 위 「저장했어요」 옆 한 줄(「목표대로 해 봤어요」, 「복귀 첫 수련이에요」). 없으면 null */
  note: string | null;
  /** 이 기록 정리 시간 어림 */
  minutes: number;
  /** 이 기록 말고 정리 전인 기록 수. 「지난 기록 N개는 이어서 정리해요」 */
  otherPending: number;
}

/**
 * 빠른 기록 시트. 탈의실에서 키보드 없이 끝나야 한다(설계 P1).
 * 0단계: 칩(최근 + 입문 공통 기술)으로 고르고, 없으면 「목록에 없어요」로 검색·자유 입력을 연다.
 * 대련 계획이 있으면 같은 시트 아래에 「어디까지 갔어요?」 칩 하나(관찰 계획이면 「어디서 하얘졌어요?」)를 받는다(U4).
 * 화면·단계를 늘리지 않는다: 고르지 않아도 저장되고, 고르면 그 한 탭으로 그 수련의 루프가 닫힌다.
 */
export default function QuickLog({
  isOpen,
  date: dateProp,
  today,
  recentTechniqueIds,
  priorityTechniqueIds = [],
  saved = null,
  onOrganizeNow,
  planFor,
  record,
  initialAnswer = null,
  lossOf,
  hasRecordOn,
  onEditRecordOn,
  onChangeDate,
  onSave,
  onDelete,
  onWriteSkipped,
  memos = [],
  onEditMemo,
  onClose,
}: QuickLogProps) {
  const isEdit = record !== undefined;
  // 시트가 열린 동안은 앱을 잠깐 내려도 새 버전으로 바꾸지 않는다(고른 칩·적은 말이 저장 전이다, lib/unsaved-input.ts)
  useUnsavedInput(isOpen);
  const [picked, setPicked] = useState<string[]>(record?.techniqueIds ?? []);
  // 고치기: 그 기록의 기술을 칩 맨 앞에 눌린 채로
  const [extra, setExtra] = useState<Technique[]>(() =>
    (record?.techniqueIds ?? []).map(byId).filter((t): t is Technique => t !== undefined),
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [unknownNotes, setUnknownNotes] = useState<string[]>(record?.unknownNotes ?? []);
  const [editDate, setEditDate] = useState(record?.date ?? dateProp);
  const date = isEdit ? editDate : dateProp;
  const plan = planFor(date);
  const initialPlanId = record !== undefined ? planFor(record.date)?.id : undefined;
  /** 칩은 어느 계획의 답인지와 함께 쥔다. 날짜를 바꿔 계획이 달라지면 빈 칩이 된다(스펙 2) */
  const [chipState, setChipState] = useState<{ planId: string | undefined; chips: PlanChipState }>(() => ({
    planId: initialPlanId,
    chips: chipsFromAnswer(initialAnswer),
  }));
  const planChips = plan !== undefined && chipState.planId === plan.id ? chipState.chips : EMPTY_CHIPS;
  const setPlanChips = (chips: PlanChipState) => setChipState({ planId: plan?.id, chips });
  /** 「오늘은 대련 안 했어요」. 고르면 다른 대련 칩은 감추고 답은 남기지 않는다(스펙 8-5) */
  const [noSparring, setNoSparring] = useState(record?.noSparring === true);
  /** 고치기: 그날 대련의 답이 있으면 한 줄로 접어 둔다(스펙 8-5) */
  const [isAnswerOpen, setIsAnswerOpen] = useState(!isEdit || (initialAnswer === null && record?.noSparring !== true));
  /** 고치는 중인 적은 말. 닫으면 시트를 내리므로 열 때마다 처음 글로 시작한다 */
  const [memoTarget, setMemoTarget] = useState<MemoRef | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'save'; loss: Loss } | null>(null);

  /**
   * 칩 목록. 물을 것·들은 답이 붙은 기술과 최근 본 기술 → 최근 기록 → 입문 공통 기술에서 8개(8차 써 보기 6).
   * 「목록에 없어요」로 고른 기술(고치기면 그 기록의 기술)은 그 앞에 **더한다**: 전에는 8개 안에서 자리를 차지해 다른 기술을 밀어냈다
   */
  const base = useMemo(() => {
    const ids = [...priorityTechniqueIds, ...recentTechniqueIds];
    const merged = [...ids.map(byId).filter((t): t is Technique => t !== undefined), ...CORE_TECHNIQUES];
    const seen = new Set<string>();
    return merged
      .filter((t) => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      })
      .slice(0, MAX_CHIPS);
    // 시트를 연 동안 칩 자리가 바뀌지 않게, 열 때의 값으로 정한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, recentTechniqueIds]);
  const chips = useMemo(() => {
    const added = new Set(extra.map((t) => t.id));
    return [...extra, ...base.filter((t) => !added.has(t.id))];
  }, [base, extra]);

  const hits = useMemo(() => searchTechniques(query).slice(0, 6), [query]);

  const reset = () => {
    // 고치기 시트는 기록마다 새로 그려지므로(key) 비우지 않는다
    if (isEdit) return;
    setPicked([]);
    setExtra([]);
    setIsSearchOpen(false);
    setQuery('');
    setUnknownNotes([]);
    setChipState({ planId: undefined, chips: EMPTY_CHIPS });
    setNoSparring(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const toggle = (id: string, isPressed: boolean) =>
    setPicked((prev) => (isPressed ? [...prev.filter((p) => p !== id), id] : prev.filter((p) => p !== id)));

  const pickFromSearch = (tech: Technique) => {
    setExtra((prev) => (prev.some((t) => t.id === tech.id) ? prev : [tech, ...prev]));
    toggle(tech.id, true);
    setQuery('');
  };

  const addUnknown = () => {
    const note = query.trim();
    if (note === '') return;
    setUnknownNotes((prev) => [...prev, note]);
    setQuery('');
  };

  const isToday = date === today;
  const hasSomething = picked.length > 0 || unknownNotes.length > 0;
  const didNotSpar = plan !== undefined && noSparring;
  const answer = plan !== undefined && !didNotSpar ? answerFromChips(plan, planChips) : null;
  /** 고치기: 처음 값과 다른가. 원래대로 되돌려 놓으면 다시 false */
  const isChanged =
    record !== undefined &&
    (date !== record.date ||
      !sameSet(picked, record.techniqueIds) ||
      unknownNotes.join('\n') !== record.unknownNotes.join('\n') ||
      didNotSpar !== (record.noSparring === true) ||
      JSON.stringify(answer) !== JSON.stringify(plan?.id === initialPlanId ? initialAnswer : null));
  /**
   * 고른 것이 하나라도 있으면 손가락 실수(아래로 끌기·바깥 누르기)로 닫히지 않게 `form`, 아무것도 없으면 `info`로
   * 끌어 닫을 수 있게 둔다(디자인 라운드 6, 3-5). 손잡이가 보이는데 안 끌리던 문제. 끌기·속도·고무줄은 Astryx 시트가 한다.
   * 고치기는 바꾼 것이 있을 때만 `form`.
   */
  const isDirty = isEdit
    ? isChanged || query.trim() !== ''
    : hasSomething || planChips !== EMPTY_CHIPS || noSparring || query.trim() !== '';
  const skipped = (record?.skippedTechniqueIds ?? []).filter((id) => picked.includes(id));
  /** 그날 기록이 있다. 다시 열어 저장하면 하나 더 생기던 문제: 고치기를 먼저 권하고 저장은 「따로 하나 더」로(스펙 8-5) */
  const hasSameDay = !isEdit && hasRecordOn(date);

  const save = () => {
    onSave(picked, unknownNotes, date, answer, plan, didNotSpar);
    reset();
  };
  const trySave = () => {
    const loss = lossOf?.(picked);
    if (loss !== undefined && loss.memos > 0) setConfirm({ kind: 'save', loss });
    else save();
  };
  const tryDelete = () => {
    const loss = lossOf?.([]);
    if (loss !== undefined && loss.memos > 0) setConfirm({ kind: 'delete', loss });
    else onDelete?.();
  };

  // 저장 화면(8차 써 보기 1). 같은 시트가 바뀐다: 닫혔다 다시 뜨지 않고, 엄지 자리 큰 단추가 「지금 정리하기」다
  if (saved !== null && !isEdit) {
    const day = saved.session.date === today ? '오늘' : `${formatKoreanDate(saved.session.date)}에`;
    return (
      <BottomSheet
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        label="빠른 기록"
        height="tall"
        purpose="info"
      >
        <Layout
          height="fill"
          content={
            <LayoutContent padding={4}>
              <VStack gap={2} paddingBlock={4}>
                <HStack gap={2} vAlign="center">
                  <Icon icon="check" color="accent" />
                  <Text weight="bold">{saved.note === null ? '저장했어요' : `저장했어요 · ${saved.note}`}</Text>
                </HStack>
                <Heading level={1} style={{ fontSize: APP_TOKENS.homeTitleSize }}>
                  {`${day} 배운 ${organizeSubject(saved.session)}, 지금 정리할까요?`}
                </Heading>
                <Text color="secondary">기억이 생생할 때 적으면 그 문장이 그대로 복습 카드가 돼요.</Text>
                {saved.otherPending > 0 ? (
                  <Text type="supporting">{`밀린 지난 기록 ${saved.otherPending}개는 이어서 정리해요`}</Text>
                ) : null}
              </VStack>
            </LayoutContent>
          }
          footer={
            <LayoutFooter label="정리" hasDivider>
              <VStack gap={2}>
                <Button
                  label={`지금 정리하기 · 약 ${saved.minutes}분`}
                  variant="primary"
                  size="lg"
                  width="100%"
                  onClick={onOrganizeNow}
                />
                <Button label="나중에" variant="secondary" size="lg" width="100%" onClick={close} />
              </VStack>
            </LayoutFooter>
          }
        />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      label={isEdit ? '기록 고치기' : '빠른 기록'}
      height="tall"
      purpose={isDirty ? 'form' : 'info'}
    >
      {/* 저장 버튼은 시트 아래(엄지 자리)에 고정한다. 칩을 고르는 동안 버튼이 칩 바로 밑에서 오르내리지 않고,
          화면 아래 절반이 비지 않는다(5라운드). Dock·흐름의 행동 버튼과 같은 자리다. */}
      <Layout
        height="fill"
        content={
          <LayoutContent padding={4}>
            <VStack gap={4}>
              {/* 날짜 칸은 휴대폰에서 기기 선택기가 열린다. 그때 칸 글자에 요일이 없어 제목에 요일을 둔다(스펙 2).
                  감싼 줄에 위아래 여백이 없으면 칸의 위 테두리가 시트 손잡이에 잘린다. */}
              <HStack hAlign="between" vAlign="center" gap={2} paddingBlock={1}>
                <Button label={isEdit ? '닫기' : '나중에'} variant="ghost" size="lg" onClick={close} />
                <DateInput
                  label="수련한 날"
                  isLabelHidden
                  size="lg"
                  width={APP_TOKENS.quickLogDateWidth}
                  max={today as ISODateString}
                  weekStartsOn="mon"
                  format={formatKoreanDate}
                  value={date as ISODateString}
                  onChange={(value) => {
                    if (value === undefined || value > today) return;
                    if (isEdit) setEditDate(value);
                    else onChangeDate(value);
                  }}
                />
              </HStack>

              {isEdit ? (
                <Heading level={2}>{`${formatKoreanDate(date)} 기록`}</Heading>
              ) : (
                <VStack gap={2}>
                  {/* 흐름의 첫 질문이 화면 주인공: 홈 첫 카드 제목과 같은 크기(스펙 11 2-1) */}
                  <Heading level={1} style={{ fontSize: APP_TOKENS.homeTitleSize }}>
                    {isToday ? '오늘 뭐 배웠어요?' : `${formatKoreanDate(date)}에 뭐 배웠어요?`}
                  </Heading>
                  <Text color="secondary">기억나는 기술만 눌러요. 없어도 남길 수 있어요.</Text>
                </VStack>
              )}

              {hasSameDay ? (
                <Banner status="info" title="이날 기록이 있어요" collapsible={false}>
                  {onEditRecordOn !== undefined ? (
                    <HStack>
                      <Button label="그 기록 고치기" variant="primary" size="lg" onClick={() => onEditRecordOn(date)} />
                    </HStack>
                  ) : null}
                </Banner>
              ) : null}

              <HStack gap={2} wrap="wrap">
                {chips.map((tech) => (
                  <ToggleButton
                    key={tech.id}
                    label={tech.ko}
                    size="lg"
                    isPressed={picked.includes(tech.id)}
                    onPressedChange={(isPressed) => toggle(tech.id, isPressed)}
                  />
                ))}
              </HStack>

              {isSearchOpen ? (
                <VStack gap={2}>
                  <TextInput
                    label="기술 찾기"
                    placeholder="안다리 · 오우치 · ouchi"
                    size="lg"
                    value={query}
                    onChange={(value) => setQuery(value)}
                    onEnter={() => {
                      const first = hits[0];
                      if (first !== undefined) pickFromSearch(first);
                      else addUnknown();
                    }}
                    hasClear
                    hasAutoFocus
                    width="100%"
                  />
                  {hits.length > 0 ? (
                    <List hasDividers>
                      {hits.map((tech) => (
                        <ListItem key={tech.id} label={tech.ko} description={tech.jp} onClick={() => pickFromSearch(tech)} />
                      ))}
                    </List>
                  ) : query.trim() !== '' ? (
                    // 입문자는 기술 이름을 모르는 상태다. 이게 없으면 기록 자체를 포기한다.
                    <VStack gap={2}>
                      <Text type="supporting">
                        찾는 기술이 없어요. 「발로 상대 발을 걸었음」처럼 적어 두면 정리할 때 맞춰 드릴게요.
                      </Text>
                      <Button label="이대로 담기" variant="secondary" size="lg" width="100%" onClick={addUnknown} />
                    </VStack>
                  ) : null}
                </VStack>
              ) : (
                <HStack>
                  <Button
                    label="목록에 없어요"
                    variant="secondary"
                    size="lg"
                    icon={<Icon icon="search" />}
                    onClick={() => setIsSearchOpen(true)}
                  />
                </HStack>
              )}

              {unknownNotes.length > 0 ? (
                <List hasDividers header={<Text type="label">이름 없이 담은 것</Text>}>
                  {unknownNotes.map((note, i) => (
                    <ListItem
                      key={`${note}-${i}`}
                      label={note}
                      endContent={
                        <Button
                          label="빼기"
                          variant="ghost"
                          size="lg"
                          onClick={() => setUnknownNotes((prev) => prev.filter((_, j) => j !== i))}
                        />
                      }
                    />
                  ))}
                </List>
              ) : null}

              {plan !== undefined ? (
                // 대련 묶음은 흰 카드 하나(스펙 11 2-1)
                <Card elevation="low" padding={4}>
                  {/* 고치기의 대련 칩은 그날 목표의 답이다. 다음 대련 목표로 읽히지 않게 「그날 대련」(스펙 8-5) */}
                  {isEdit && !isAnswerOpen ? (
                    <VStack gap={1}>
                      <Text type="label">그날 대련</Text>
                      <HStack hAlign="between" vAlign="center" gap={2}>
                        <Text>{didNotSpar ? '대련 안 했어요' : answer !== null ? answerSummary(plan, answer) : '답하지 않았어요'}</Text>
                        <Button label="고치기" variant="ghost" size="lg" onClick={() => setIsAnswerOpen(true)} />
                      </HStack>
                    </VStack>
                  ) : (
                    <VStack gap={3}>
                      {isEdit ? <Text type="label">그날 대련</Text> : null}
                      {plan.kind === 'moment' ? (
                        <VStack gap={1}>
                          <Text type="supporting">{isEdit ? '그날 목표' : '이번 목표'}</Text>
                          <Text type="large" textWrap="balance">
                            {plan.sentence}
                          </Text>
                        </VStack>
                      ) : null}
                      {/* 대련이 없던 날을 고를 칩. 맨 앞에 두고, 고르면 다른 칩은 감춘다(스펙 8-5) */}
                      <HStack gap={2} wrap="wrap">
                        <ToggleButton
                          label={isToday && !isEdit ? '오늘은 대련 안 했어요' : '이날은 대련 안 했어요'}
                          size="lg"
                          isPressed={noSparring}
                          onPressedChange={setNoSparring}
                        />
                      </HStack>
                      {noSparring ? (
                        <Text type="supporting">목표는 다음 대련으로 넘어가요</Text>
                      ) : (
                        <PlanAnswerChips plan={plan} value={planChips} onChange={setPlanChips} isPast={isEdit || !isToday} />
                      )}
                    </VStack>
                  )}
                </Card>
              ) : null}

              {isEdit && skipped.length > 0 ? (
                <List>
                  <ListItem
                    label="건너뛴 기술 적기"
                    description={skipped.map((id) => byId(id)?.ko ?? id).join(', ')}
                    endContent={<Icon icon="chevronRight" color="secondary" />}
                    onClick={onWriteSkipped}
                  />
                </List>
              ) : null}

              {isEdit && memos.length > 0 && onEditMemo !== undefined ? (
                <List hasDividers header={<Text type="label">적은 말 고치기</Text>}>
                  {memos.map((m) => (
                    <ListItem
                      key={`${m.techniqueId}-${m.memo}`}
                      label={byId(m.techniqueId)?.ko ?? m.techniqueId}
                      description={m.memo}
                      endContent={<Icon icon="chevronRight" color="secondary" />}
                      onClick={() => setMemoTarget(m)}
                    />
                  ))}
                </List>
              ) : null}

              {/* 아래에 붙은 「저장」과 헷갈리지 않게 본문 맨 끝에, 전체 폭이 아닌 크기로 둔다 */}
              {isEdit ? (
                <HStack>
                  <Button label="이 기록 지우기" variant="destructive" size="lg" onClick={tryDelete} />
                </HStack>
              ) : null}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter label="기록 저장" hasDivider>
            {isEdit ? (
              // 기술을 모두 빼도 저장할 수 있다: 다녀온 것만 남은 기록(스펙 3)
              <Button label="저장" variant="primary" size="lg" width="100%" isDisabled={!isChanged} onClick={trySave} />
            ) : (
              // 늘 눌린다. 아무것도 안 골랐으면 하는 일을 그대로 말하고 secondary로 둔다(스펙 3)
              <Button
                label={
                  hasSameDay
                    ? '따로 하나 더 남기기'
                    : hasSomething
                      ? `저장 · ${picked.length + unknownNotes.length}개`
                      : answer !== null || didNotSpar
                        ? '저장'
                        : '다녀온 것만 남기기'
                }
                // 그날 기록이 있으면 「그 기록 고치기」가 먼저다(스펙 8-5)
                variant={!hasSameDay && (hasSomething || answer !== null || didNotSpar) ? 'primary' : 'secondary'}
                size="lg"
                width="100%"
                onClick={save}
              />
            )}
          </LayoutFooter>
        }
      />
      {memoTarget !== null ? (
        <MemoEditSheet
          isOpen
          techniqueName={byId(memoTarget.techniqueId)?.ko ?? memoTarget.techniqueId}
          memo={memoTarget.memo}
          date={memoTarget.date}
          onSave={(memo) => {
            onEditMemo?.(memoTarget, memo);
            setMemoTarget(null);
          }}
          onClose={() => setMemoTarget(null)}
        />
      ) : null}
      <ConfirmSheet
        isOpen={confirm !== null}
        title={confirm?.kind === 'save' ? '뺀 기술의 메모도 지울까요?' : '이 기록을 지울까요?'}
        body={confirm !== null ? lossLine(confirm.loss) : ''}
        confirmLabel={confirm?.kind === 'save' ? '지우고 저장' : '지우기'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const kind = confirm?.kind;
          setConfirm(null);
          if (kind === 'save') save();
          else onDelete?.();
        }}
      />
    </BottomSheet>
  );
}

function sameSet(a: string[], b: string[]): boolean {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
}

/** 확인 시트 문장. 카드가 0장이면 카드를 말하지 않는다 */
export function lossLine(loss: Loss): string {
  return loss.cards > 0
    ? `여기서 쓴 메모 ${loss.memos}개와 카드 ${loss.cards}장도 함께 사라져요.`
    : `여기서 쓴 메모 ${loss.memos}개도 함께 사라져요.`;
}
