import { useMemo, useState } from 'react';
import { DateInput } from '@astryxdesign/core/DateInput';
import type { ISODateString } from '@astryxdesign/core/Calendar';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Divider } from '@astryxdesign/core/Divider';
import type { Session, SparringPlan, Technique } from '../types';
import { CORE_TECHNIQUES, byId, searchTechniques } from '../data/techniques';
import { formatKoreanDate } from '../lib/date';
import type { PlanAnswer } from '../lib/plan';
import type { Loss } from '../lib/records';
import PlanAnswerChips, { EMPTY_CHIPS, answerFromChips, chipsFromAnswer, type PlanChipState } from './PlanChips';
import ConfirmSheet from './ConfirmSheet';

interface QuickLogProps {
  isOpen: boolean;
  /** 기록할 날짜. 「어제 다녀왔어요?」에서 오면 그 수련일이다. 고치기면 그 기록의 날짜 */
  date: string;
  today: string;
  /** 최근에 태그한 기술 — 칩 맨 앞에 둔다 */
  recentTechniqueIds: string[];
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
  /** 새 기록에서 날짜를 바꾸면 주소(`?date=`)도 바꾼다 */
  onChangeDate: (date: string) => void;
  onSave: (
    techniqueIds: string[],
    unknownNotes: string[],
    date: string,
    answer: PlanAnswer | null,
    plan: SparringPlan | undefined,
  ) => void;
  onDelete?: () => void;
  /** 「건너뛴 기술 적기」 */
  onWriteSkipped?: () => void;
  onClose: () => void;
}

const MAX_CHIPS = 8;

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
  planFor,
  record,
  initialAnswer = null,
  lossOf,
  hasRecordOn,
  onChangeDate,
  onSave,
  onDelete,
  onWriteSkipped,
  onClose,
}: QuickLogProps) {
  const isEdit = record !== undefined;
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
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'save'; loss: Loss } | null>(null);

  const chips = useMemo(() => {
    const recent = recentTechniqueIds.map(byId).filter((t): t is Technique => t !== undefined);
    const merged = [...extra, ...recent, ...CORE_TECHNIQUES];
    const seen = new Set<string>();
    return merged
      .filter((t) => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      })
      .slice(0, Math.max(MAX_CHIPS, extra.length));
  }, [recentTechniqueIds, extra]);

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
  const answer = plan !== undefined ? answerFromChips(plan, planChips) : null;
  /** 고치기: 처음 값과 다른가. 원래대로 되돌려 놓으면 다시 false */
  const isChanged =
    record !== undefined &&
    (date !== record.date ||
      !sameSet(picked, record.techniqueIds) ||
      unknownNotes.join('\n') !== record.unknownNotes.join('\n') ||
      JSON.stringify(answer) !== JSON.stringify(plan?.id === initialPlanId ? initialAnswer : null));
  /**
   * 고른 것이 하나라도 있으면 손가락 실수(아래로 끌기·바깥 누르기)로 닫히지 않게 `form`, 아무것도 없으면 `info`로
   * 끌어 닫을 수 있게 둔다(디자인 라운드 6, 3-5). 손잡이가 보이는데 안 끌리던 문제. 끌기·속도·고무줄은 Astryx 시트가 한다.
   * 고치기는 바꾼 것이 있을 때만 `form`.
   */
  const isDirty = isEdit ? isChanged || query.trim() !== '' : hasSomething || planChips !== EMPTY_CHIPS || query.trim() !== '';
  const skipped = (record?.skippedTechniqueIds ?? []).filter((id) => picked.includes(id));
  const isSameDayWarning = !isEdit && hasRecordOn(date);

  const save = () => {
    onSave(picked, unknownNotes, date, answer, plan);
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
                  width="11rem"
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
                <VStack gap={1}>
                  <Heading level={2}>{isToday ? '오늘 뭐 배웠어요?' : `${formatKoreanDate(date)}에 뭐 배웠어요?`}</Heading>
                  <Text color="secondary">기억나는 기술만 눌러요. 없어도 남길 수 있어요.</Text>
                  {isSameDayWarning ? (
                    <Text type="supporting">이날 남긴 기록이 이미 있어요. 저장하면 하나 더 생겨요.</Text>
                  ) : null}
                </VStack>
              )}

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
                <>
                  <Divider />
                  <VStack gap={3}>
                    {plan.kind === 'moment' ? (
                      <VStack gap={1}>
                        <Text type="supporting">이번 계획</Text>
                        <Text type="large" textWrap="balance">
                          {plan.sentence}
                        </Text>
                      </VStack>
                    ) : null}
                    <PlanAnswerChips plan={plan} value={planChips} onChange={setPlanChips} />
                  </VStack>
                </>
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
                label={hasSomething ? `저장 · ${picked.length + unknownNotes.length}개` : answer !== null ? '저장' : '다녀온 것만 남기기'}
                variant={hasSomething || answer !== null ? 'primary' : 'secondary'}
                size="lg"
                width="100%"
                onClick={save}
              />
            )}
          </LayoutFooter>
        }
      />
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
