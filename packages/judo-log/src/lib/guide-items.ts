import type { GuideSectionKey, TechniqueGuide } from '../data/guide-types';
import { createTermMarker, type TermSegment } from './glance';

/**
 * 자세히 탭에서 낱말 밑줄을 다시 세는 단위인 「항목」(3차 써 보기 Z씨 결정 7). `screens/Guide.tsx`의 `item()`과 같은 규칙:
 * 점 하나 · 단계 하나 · 핵심 감각 카드 · 무너뜨리기 방향 · 신호/실전 상황/되치기/실수/연습 한 줄(제목과 본문을 합쳐) · 연결 설명 하나.
 * 안전 high 기술은 안전 칸 대신 위 노란 카드가 받는 쪽 단계를 보여 주지만, 여기서는 칸 글을 그대로 센다.
 */
export interface GuideItem {
  section: GuideSectionKey;
  texts: string[];
}

export function guideItems(guide: TechniqueGuide): GuideItem[] {
  const one = (section: GuideSectionKey, ...texts: string[]): GuideItem => ({ section, texts: texts.filter((t) => t !== '') });
  return [
    ...guide.safety.forUke.map((x) => one('safety', x)),
    ...guide.safety.forTori.map((x) => one('safety', x)),
    ...(guide.cue !== null ? [one('entry', `「${guide.cue.phrase}」`, guide.cue.detail)] : []),
    ...(guide.entry.kuzushi !== null ? [one('entry', guide.entry.kuzushi)] : []),
    ...guide.entry.steps.map((x) => one('entry', x)),
    ...guide.entry.keyPoints.map((x) => one('entry', x)),
    ...guide.triggers.map((t) => one('situations', `「${t.phrase}」`, t.detail)),
    ...guide.situations.map((s) => one('situations', s.when, s.why)),
    ...guide.combinations.map((c) => one('combinations', c.how)),
    ...guide.counters.map((c) => one('counters', c.name, c.howToAvoid)),
    ...guide.mistakes.map((m) => one('mistakes', m.mistake, m.fix)),
    ...guide.soloDrills.map((d) => one('solo', d.name, d.how, d.safety)),
  ];
}

/** 항목 하나를 새 표시기로 나눈다: 그 항목 안에서 처음 나온 곳만 용어 */
export function markItem(texts: string[]): TermSegment[][] {
  const mark = createTermMarker();
  return texts.map((t) => mark(t));
}
