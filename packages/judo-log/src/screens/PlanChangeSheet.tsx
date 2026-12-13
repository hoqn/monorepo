import { useEffect, useState } from 'react';
import { useUnsavedInput } from '../lib/unsaved-input';
import { VStack } from '@astryxdesign/core/VStack';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Icon } from '@astryxdesign/core/Icon';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { SparringPlan } from '../types';
import { MOMENT_LABEL, nextMoment, previousMoment } from '../lib/plan';

interface PlanChangeSheetProps {
  isOpen: boolean;
  plan: SparringPlan | undefined;
  /** 미리 조립한 후보 문장. 빈 칸이 남으면 순간 이름만 보인다 */
  nextDescription: string | null;
  easierDescription: string | null;
  onClose: () => void;
  onNext: () => void;
  onEasier: () => void;
  onRedo: () => void;
  onEditSentence: (sentence: string) => void;
  onPlanOff: () => void;
}

/**
 * 「바꾸기」 시트(설계 4-3). 사용자가 사다리를 직접 넘기거나 되돌리는 곳이다.
 * 판정 조건을 채우지 않아도 넘길 수 있다. 앱은 제안만 하고 막지 않는다.
 */
export default function PlanChangeSheet({
  isOpen,
  plan,
  nextDescription,
  easierDescription,
  onClose,
  onNext,
  onEasier,
  onRedo,
  onEditSentence,
  onPlanOff,
}: PlanChangeSheetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(plan?.sentence ?? '');
  // 열린 동안은 새 버전으로 바꾸지 않는다(고치던 문장, lib/unsaved-input.ts)
  useUnsavedInput(isOpen);

  useEffect(() => {
    if (isOpen) {
      setIsEditing(false);
      setDraft(plan?.sentence ?? '');
    }
  }, [isOpen, plan?.sentence]);

  const moment = plan?.moment;
  const next = moment !== undefined ? nextMoment(moment) : null;
  const back = moment !== undefined ? previousMoment(moment) : null;
  const chevron = <Icon icon="chevronRight" color="secondary" />;

  return (
    <BottomSheet
      isOpen={isOpen && plan !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={isEditing ? '문장 고치기' : '목표 바꾸기'}
      height="hug"
      // 목록은 고르는 메뉴라 끌어 닫히게(info), 문장을 고치는 동안만 입력을 지킨다(form). 디자인 라운드 6, 3-5
      purpose={isEditing ? 'form' : 'info'}
    >
      {isEditing ? (
        <VStack gap={3} padding={4}>
          <Heading level={2}>문장 고치기</Heading>
          <TextArea
            label="목표 문장"
            value={draft}
            onChange={setDraft}
            rows={2}
            size="lg"
            description="대련 중에 떠올릴 수 있게 짧게요"
            hasAutoFocus
          />
          <Button
            label="이대로 갈게요"
            variant="primary"
            size="lg"
            width="100%"
            isDisabled={draft.trim() === ''}
            onClick={() => onEditSentence(draft)}
          />
        </VStack>
      ) : (
        <VStack gap={2} padding={4}>
          <Heading level={2}>목표 바꾸기</Heading>
          <List hasDividers>
            {next !== null ? (
              <ListItem
                label="다음 순간으로"
                description={nextDescription ?? MOMENT_LABEL[next]}
                endContent={chevron}
                onClick={onNext}
              />
            ) : null}
            {easierDescription !== null || back !== null ? (
              <ListItem
                label="한 단계 쉽게"
                description={easierDescription ?? (back !== null ? MOMENT_LABEL[back] : undefined)}
                endContent={chevron}
                onClick={onEasier}
              />
            ) : null}
            <ListItem label="처음부터 다시 고르기" endContent={chevron} onClick={onRedo} />
            <ListItem label="문장만 고치기" endContent={chevron} onClick={() => setIsEditing(true)} />
            <ListItem label="이번 주는 목표 없이" description="다음 주에 다시 물어볼게요" onClick={onPlanOff} />
          </List>
        </VStack>
      )}
    </BottomSheet>
  );
}
