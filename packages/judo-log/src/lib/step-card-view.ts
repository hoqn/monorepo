import { useEffect, useState } from 'react';
import type { Card, Technique } from '../types';
import { GUIDE_SAFETY_LEVEL } from '../data/guide-index';
import { hideHanjaInParens } from './glance';
import { josa } from './josa';

/**
 * 「단계」 카드(저장값 type '순서')를 보일 때의 앞면·뒷면(10차 써 보기 4, PO 결정).
 *
 * 기술 화면 「들어가는 법」은 출처 달린 가이드 단계(무너뜨리기 → 짓기 → 걸기)인데, 카드는 `techniques.ts`의 짧은 표준 단계라
 * 단계 수도 순서도 달랐다(안다리후리기: 화면 3단계, 카드 4단계). 가이드가 있는 기술은 카드도 가이드 단계를 쓴다.
 * 저장된 카드는 고치지 않는다(앞면 「…를 4단계로」도 그대로). 보일 때마다 여기서 다시 만든다 → 예전 카드도 다음 표시부터 맞는다.
 */
export interface StepCardView {
  front: string;
  steps: string[];
}

export function stepCardFrontText(ko: string, count: number): string {
  return `${josa(ko, '을', '를')} ${count}단계로 떠올려 보세요`;
}

/** `guideSteps`가 undefined면 가이드가 없는 기술(표준 단계 그대로) */
export function stepCardView(tech: Technique, guideSteps: readonly string[] | undefined): StepCardView {
  const steps = guideSteps !== undefined && guideSteps.length > 0 ? guideSteps.map(hideHanjaInParens) : tech.steps;
  return { front: stepCardFrontText(tech.ko, steps.length), steps };
}

type GuidesModule = typeof import('../data/technique-guides');
let loaded: GuidesModule | null = null;
let loading: Promise<GuidesModule> | null = null;

/** 가이드 원문(약 117KB)은 상세와 같은 덩어리로 늦게 받는다. 복습·미리 보기도 단계 카드가 있으면 받는다 */
export function loadGuides(): Promise<GuidesModule> {
  if (loading === null) {
    loading = import('../data/technique-guides').then((m) => {
      loaded = m;
      return m;
    });
  }
  return loading;
}

/**
 * 이 카드의 화면 꼴. 단계 카드가 아니면 null. 가이드가 있는 기술인데 아직 원문을 받기 전이면 `isLoading`(자리표시를 둔다,
 * 받기 전 표준 단계를 잠깐 보이면 「4단계」가 「3단계」로 바뀌어 보인다)
 */
export function useStepCardView(card: Card | undefined, tech: Technique | undefined): StepCardView | 'loading' | null {
  const isStep = card?.type === '순서' && tech !== undefined;
  const hasGuide = isStep && GUIDE_SAFETY_LEVEL[tech.id] !== undefined;
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!hasGuide || loaded !== null) return undefined;
    let alive = true;
    void loadGuides().then(() => {
      if (alive) setTick((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [hasGuide]);
  if (!isStep) return null;
  if (!hasGuide) return stepCardView(tech, undefined);
  if (loaded === null) return 'loading';
  return stepCardView(tech, loaded.guideFor(tech.id)?.entry.steps);
}
