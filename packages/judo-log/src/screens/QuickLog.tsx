import { useMemo, useState } from 'react';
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
import type { SparringPlan, Technique } from '../types';
import { CORE_TECHNIQUES, byId, searchTechniques } from '../data/techniques';
import { formatKoreanDate } from '../lib/date';
import type { PlanAnswer } from '../lib/plan';
import PlanAnswerChips, { EMPTY_CHIPS, answerFromChips, type PlanChipState } from './PlanChips';

interface QuickLogProps {
  isOpen: boolean;
  /** 기록할 날짜. 「어제 다녀왔어요?」에서 오면 그 수련일이다. */
  date: string;
  today: string;
  /** 최근에 태그한 기술 — 칩 맨 앞에 둔다 */
  recentTechniqueIds: string[];
  /** 그 수련의 대련 계획(그날 활성이던 것). 있으면 계획 칩 하나를 같은 시트에서 받는다(설계 11-3, U4) */
  plan?: SparringPlan;
  onSave: (techniqueIds: string[], unknownNotes: string[], date: string, answer: PlanAnswer | null) => void;
  onClose: () => void;
}

const MAX_CHIPS = 8;

/**
 * 빠른 기록 시트. 탈의실에서 키보드 없이 끝나야 한다(설계 P1).
 * 0단계: 칩(최근 + 입문 공통 기술)으로 고르고, 없으면 「목록에 없어요」로 검색·자유 입력을 연다.
 * 대련 계획이 있으면 같은 시트 아래에 「어디까지 갔어요?」 칩 하나(관찰 계획이면 「어디서 하얘졌어요?」)를 받는다(U4).
 * 화면·단계를 늘리지 않는다: 고르지 않아도 저장되고, 고르면 그 한 탭으로 그 수련의 루프가 닫힌다.
 */
export default function QuickLog({ isOpen, date, today, recentTechniqueIds, plan, onSave, onClose }: QuickLogProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [extra, setExtra] = useState<Technique[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [unknownNotes, setUnknownNotes] = useState<string[]>([]);
  const [planChips, setPlanChips] = useState<PlanChipState>(EMPTY_CHIPS);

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
    setPicked([]);
    setExtra([]);
    setIsSearchOpen(false);
    setQuery('');
    setUnknownNotes([]);
    setPlanChips(EMPTY_CHIPS);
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
  /**
   * 고른 것이 하나라도 있으면 손가락 실수(아래로 끌기·바깥 누르기)로 닫히지 않게 `form`, 아무것도 없으면 `info`로
   * 끌어 닫을 수 있게 둔다(디자인 라운드 6, 3-5). 손잡이가 보이는데 안 끌리던 문제. 끌기·속도·고무줄은 Astryx 시트가 한다.
   */
  const isDirty = hasSomething || planChips !== EMPTY_CHIPS || query.trim() !== '';

  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      label="빠른 기록"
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
              <HStack hAlign="between" vAlign="center">
                <Button label="나중에" variant="ghost" size="lg" onClick={close} />
                <Text type="supporting">{formatKoreanDate(date)}</Text>
              </HStack>

              <VStack gap={1}>
                <Heading level={2}>{isToday ? '오늘 뭐 배웠어요?' : `${formatKoreanDate(date)}에 뭐 배웠어요?`}</Heading>
                <Text color="secondary">배운 기술을 모두 눌러요. 정리는 나중에 해요.</Text>
              </VStack>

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
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter label="기록 저장" hasDivider>
            <Button
              label={hasSomething ? `저장 · ${picked.length + unknownNotes.length}개` : '기술을 하나 이상 골라요'}
              variant="primary"
              size="lg"
              width="100%"
              isDisabled={!hasSomething}
              onClick={() => {
                onSave(picked, unknownNotes, date, plan !== undefined ? answerFromChips(plan, planChips) : null);
                reset();
              }}
            />
          </LayoutFooter>
        }
      />
    </BottomSheet>
  );
}
