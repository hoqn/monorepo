import { useState, type ComponentProps, type ReactNode } from 'react';
import { currentEntryKey } from '../lib/router';
import { openSections, openSectionsKey } from '../lib/scroll-memory';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Token } from '@astryxdesign/core/Token';
import type { Technique } from '../types';
import type { GuideSectionKey, TechniqueGuide } from '../data/guide-types';
import { GUIDE_SECTION_LABEL } from '../data/guide-types';
import {
  collectSources,
  guideFor,
  isSectionEmpty,
  questionsBySection,
  sourceShortName,
  splitUkeStages,
} from '../data/technique-guides';
import { byId } from '../data/techniques';
import { josa } from '../lib/josa';
import { glossGuide } from '../lib/term-gloss';
import { createTermMarker, hideHanjaInParens, termsIn, type TermHit } from '../lib/glance';
import TermText from '../components/TermText';
import GlanceCard from './GlanceCard';
import { Reveal } from '../components/Motion';
import SourceLinks from './SourceLinks';
import { stageOf } from '../lib/compare-pick';
import { PlayIcon } from '../components/MediaIcons';

/**
 * 기술 가이드 화면 조각들. 상세(`Detail.tsx`)가 `React.lazy`로 불러온다. 가이드 원본(JSON 약 117KB)이
 * 이 모듈과 같은 덩어리에 묶여 첫 화면 번들에서 빠진다.
 *
 * 위계(입문자가 압도되지 않게)
 * - 안전 high 기술은 한눈에 카드 바로 아래, 「자세히」 탭(하는 법)보다 위에 받는 쪽 단계(`GuideSafetyTop`, 스펙 7-2).
 *   그 질문(「몇 단계까지 해도 돼요?」)은 노란 카드를 길게 만들지 않도록 자세히 탭의 「안전」 칸에 둔다.
 * - 가이드 탭: 「들어가는 법」만 펼치고(핵심 감각 → 무너뜨리기 방향 → 단계 → 핵심 포인트), 나머지 칸은 접어서
 *   제목 옆에 몇 가지인지(또는 「비어 있어요」)만 보인다. 칸 순서는 안전 → 들어가는 법 → 실전 상황·신호 → 연결 →
 *   되치기 → 흔한 실수 → 혼자 하는 연습.
 * - 비어 있는 칸도 숨기지 않는다. 「아직 확인된 자료가 없어요」와 그 자리의 사범님께 물을 질문을 둔다.
 * - 항목마다 출처 이름이 링크로 붙는다. 사범님 지도(kind=instructor)는 「사범님 지도」 표시로 구분하고 맨 앞에 둔다.
 *
 * 문장은 원본 그대로다. 표시용으로만 「(걸지 말아야 할 때)」 같은 앞 괄호를 떼어 표시(Token)로 옮긴다.
 */

export interface AskProps {
  /** 지금 「사범님께 물을 것」에 담겨 있는지 */
  isQueued: (techniqueId: string, text: string) => boolean;
  onToggleQuestion: (techniqueId: string, text: string, next: boolean) => void;
}

interface GuideProps extends AskProps {
  tech: Technique;
  onOpenTechnique: (id: string) => void;
  /** 본문의 용어(점선 밑줄)를 누르면 풀이 시트(기술 찾아보기 2차 3) */
  onOpenTerm: (hit: TermHit) => void;
  /** 「들어가는 법」 칸(상세가 보이는지 지켜보다 영상을 화면 위에 붙인다, 10차 써 보기 5) */
  onStepsArea?: (el: HTMLElement | null) => void;
  /** 이 기술 영상에 단계 자리가 있는 단계 머리말(무너뜨리기·짓기·걸기). 그 단계 옆에 「영상에서 보기」 */
  videoStepLabels?: readonly string[];
  onShowInVideo?: (label: string) => void;
}

/**
 * 표시용 가이드: 용어 데이터에 있는 일본어 용어를 이 화면에서 처음 나올 때만 괄호로 풀어 준다(7라운드, `lib/term-gloss`).
 * 원본은 그대로다. 안전 카드·요약·본문이 같은 사본을 써야 「처음」이 한 화면 기준이 되어 기술마다 한 번 만든다.
 */
const displayed = new Map<string, TechniqueGuide | undefined>();
function displayGuide(techniqueId: string): TechniqueGuide | undefined {
  if (!displayed.has(techniqueId)) {
    const raw = guideFor(techniqueId);
    displayed.set(techniqueId, raw === undefined ? undefined : glossGuide(withoutHanja(raw)));
  }
  return displayed.get(techniqueId);
}

/**
 * 괄호 속 한자·가나를 숨긴 표시용 사본(스펙 7-2). 한자는 이름 줄에 이미 있다. 질문(`askInstructor`)은
 * 「사범님께 물을 것」 비교에 원문을 쓰므로 그대로 둔다(질문에는 한자가 없다, 테스트가 본다).
 */
function withoutHanja(guide: TechniqueGuide): TechniqueGuide {
  const h = hideHanjaInParens;
  const list = (items: string[]) => items.map(h);
  return {
    ...guide,
    summary: h(guide.summary),
    glance: h(guide.glance),
    safety: { ...guide.safety, forUke: list(guide.safety.forUke), forTori: list(guide.safety.forTori) },
    cue: guide.cue === null ? null : { ...guide.cue, phrase: h(guide.cue.phrase), detail: h(guide.cue.detail) },
    entry: {
      ...guide.entry,
      kuzushi: guide.entry.kuzushi === null ? null : h(guide.entry.kuzushi),
      steps: list(guide.entry.steps),
      keyPoints: list(guide.entry.keyPoints),
    },
    triggers: guide.triggers.map((t) => ({ ...t, phrase: h(t.phrase), detail: h(t.detail) })),
    situations: guide.situations.map((x) => ({ ...x, when: h(x.when), why: h(x.why) })),
    combinations: guide.combinations.map((c) => ({ ...c, name: h(c.name), how: h(c.how) })),
    counters: guide.counters.map((c) => ({ ...c, name: h(c.name), howToAvoid: h(c.howToAvoid) })),
    mistakes: guide.mistakes.map((m) => ({ ...m, mistake: h(m.mistake), fix: h(m.fix) })),
    soloDrills: guide.soloDrills.map((d) => ({ ...d, name: h(d.name), how: h(d.how), safety: h(d.safety) })),
    gaps: list(guide.gaps),
  };
}

/**
 * 낱말 풀이 칩에 쓸 용어: 이 기술의 한 줄·핵심 감각·요약·단계 순으로 처음 나온 것(원본 글에서 찾는다).
 * 비교 시트도 한 줄을 쓰므로 함께 내보낸다.
 */
export function guideTerms(techniqueId: string): TermHit[] {
  const raw = guideFor(techniqueId);
  if (raw === undefined) return [];
  return termsIn([raw.glance, raw.cue?.phrase ?? '', raw.summary, ...raw.entry.steps]);
}

/**
 * 한눈에 카드(스펙 7-2): 한 줄 + 핵심 감각 + 낱말 풀이 칩. 영상 바로 아래, 안전 줄보다 위.
 * 낱말을 누르면 상세의 풀이 시트가 뜬다(`onOpenTerm`).
 */
export function GuideGlance({ tech, onOpenTerm }: { tech: Technique; onOpenTerm: (hit: TermHit) => void }) {
  const guide = displayGuide(tech.id);
  if (guide === undefined) return null;
  return <GlanceCard line={guide.glance} cue={guide.cue?.phrase} terms={guideTerms(tech.id)} onOpenTerm={onOpenTerm} />;
}

/* ───────────── 작은 조각 ───────────── */

/** 「(걸지 말아야 할 때) …」의 앞 괄호를 떼어 표시로 옮긴다. 문장 자체는 그대로. */
const LEADING_TAG = /^\(([^)]+)\)\s*/;

function splitTag(text: string): { tag: string | null; rest: string } {
  const m = LEADING_TAG.exec(text);
  return m === null ? { tag: null, rest: text } : { tag: m[1] ?? null, rest: text.slice(m[0].length) };
}

function SourceLine({ ids }: { ids: string[] }) {
  return <SourceLinks sources={collectSources(ids)} />;
}

/** 번호 붙은 줄. ListItem의 label은 한 줄로 잘려서 긴 문장에는 Text를 쓴다. */
function Numbered({ items, render = (item) => <Text>{item}</Text> }: { items: string[]; render?: (item: string) => ReactNode }) {
  return (
    <VStack gap={2}>
      {items.map((item, i) => (
        <HStack key={item} gap={2} vAlign="start">
          <Text weight="bold" hasTabularNumbers>
            {i + 1}
          </Text>
          {render(item)}
        </HStack>
      ))}
    </VStack>
  );
}

function Bullets({ items, render = (item) => <Text>{item}</Text> }: { items: string[]; render?: (item: string) => ReactNode }) {
  return (
    <VStack gap={2}>
      {items.map((item) => (
        <HStack key={item} gap={2} vAlign="start">
          <Text color="secondary">·</Text>
          {render(item)}
        </HStack>
      ))}
    </VStack>
  );
}

/** 한 항목: 제목(굵게) · 본문 · 출처. */
function Item({
  title,
  tag,
  tagColor = 'gray',
  children,
  ids,
  end,
}: {
  /** 글이면 굵게. 용어를 표시한 글(`TermText`)이면 그대로 */
  title: ReactNode;
  tag?: string | null;
  tagColor?: 'gray' | 'red' | 'blue' | 'green';
  children?: ReactNode;
  ids: string[];
  end?: ReactNode;
}) {
  return (
    <VStack gap={1}>
      {tag !== undefined && tag !== null ? (
        <HStack>
          <Token label={tag} size="sm" color={tagColor} />
        </HStack>
      ) : null}
      {typeof title === 'string' ? <Text weight="semibold">{title}</Text> : title}
      {children}
      <SourceLine ids={ids} />
      {end}
    </VStack>
  );
}

function ItemList({ children }: { children: ReactNode[] }) {
  return (
    <VStack gap={4}>
      {children.map((child, i) => (
        <VStack key={i} gap={4}>
          {i > 0 ? <Divider /> : null}
          {child}
        </VStack>
      ))}
    </VStack>
  );
}

/**
 * 원본에 질문이 없는 빈 칸에 둘 질문 틀. 앱이 쓰는 문구라 기술 설명이 아니다(「지어내지 않는다」의 대상 밖).
 * 원본 질문들과 같은 말투로 맞췄다.
 */
function fallbackQuestion(key: GuideSectionKey, ko: string): string {
  switch (key) {
    case 'safety':
      return `${josa(ko, '을', '를')} 배울 때 안전하게 받는 법을 알려 주실 수 있어요?`;
    case 'entry':
      return `${josa(ko, '은', '는')} 어떻게 들어가요?`;
    case 'situations':
      return `${josa(ko, '은', '는')} 대련에서 언제 걸면 잘 들어가요?`;
    case 'combinations':
      return `${josa(ko, '이', '가')} 막히면 다음에 뭘로 이어 가요?`;
    case 'counters':
      return `${josa(ko, '을', '를')} 걸 때 상대가 받아치는 기술이 있어요?`;
    case 'mistakes':
      return `${ko} 할 때 입문자가 자주 하는 실수가 뭐예요?`;
    case 'solo':
      return `${josa(ko, '을', '를')} 집에서 혼자 연습하는 방법이 있어요?`;
  }
}

/** 「사범님께 물어보기」 묶음. 질문마다 「물어볼 목록에 담기」. */
function AskBlock({
  tech,
  questions,
  isQueued,
  onToggleQuestion,
}: AskProps & { tech: Technique; questions: string[] }) {
  if (questions.length === 0) return null;
  return (
    <Card padding={3}>
      <VStack gap={3}>
        <Text type="label">사범님께 물어보기</Text>
        {questions.map((q) => {
          const queued = isQueued(tech.id, q);
          return (
            <VStack key={q} gap={2}>
              <Text>{q}</Text>
              <HStack>
                <ToggleButton
                  label={queued ? '물어볼 목록에 있어요' : '물어볼 목록에 담기'}
                  size="lg"
                  isPressed={queued}
                  icon={queued ? <Icon icon="check" /> : undefined}
                  onPressedChange={(next) => onToggleQuestion(tech.id, q, next)}
                >
                  {queued ? '물어볼 목록에 있어요' : '물어볼 목록에 담기'}
                </ToggleButton>
              </HStack>
            </VStack>
          );
        })}
      </VStack>
    </Card>
  );
}

function Empty() {
  return <Text color="secondary">아직 확인된 자료가 없어요</Text>;
}

/* ───────────── 안전 한 줄 카드 (high) ───────────── */

/**
 * 안전 high 기술의 노란 카드(한눈에 카드 바로 아래). normal이면 아무것도 그리지 않는다.
 *
 * 5라운드: 맨 위에서 눈에 띄되 첫 화면을 다 먹지 않게, 노란 머리 아래 「무엇이 몇 개 있는지」 한 줄만 보인다.
 * 그 줄을 누르면 받는 쪽 단계가 바로 나오고 나머지 주의는 그 아래 다시 접혀 있다(4라운드 위계 그대로).
 * 펼쳐 두지 않았던 4라운드에는 밭다리후리기에서 영상이 첫 화면(375×812) 밖으로 밀렸다(`r5-before-detail-osoto-top.png`).
 */
export function GuideSafetyTop({ tech }: { tech: Technique }) {
  const guide = displayGuide(tech.id);
  if (guide === undefined || guide.safety.level !== 'high') return null;
  const { stages, notes } = splitUkeStages(guide.safety.forUke);
  // 단계가 따로 없는 기술(허리후리기·허벅다리걸기)은 받는 쪽 주의 자체를 펼친다.
  const shown = stages.length > 0 ? stages : notes;
  const folded = stages.length > 0 ? notes : [];
  const tori = guide.safety.forTori.length;
  const summary =
    stages.length > 0
      ? `받는 쪽 낙법 ${stages.length}단계 · 주의 ${folded.length + tori}가지`
      : `받는 쪽 주의 ${shown.length}가지 · 거는 쪽 주의 ${tori}가지`;

  // Banner 자체의 접기 단추는 작은 아이콘뿐이라(손가락 표적이 작고 무엇을 펼치는지 말하지 않는다) 쓰지 않는다.
  // 노란 머리는 늘 보이고, 그 아래 한 줄 전체가 펼치기 단추다.
  return (
    <Banner status="warning" collapsible={false} title="받는 쪽 안전부터 봐요">
      <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">{summary}</Text>}>
        <Reveal preset="drop" when="show">
          <VStack gap={4}>
            <VStack gap={2}>
              <Text type="label">{stages.length > 0 ? '받는 쪽 낙법 단계' : '받는 쪽'}</Text>
              {stages.length > 0 ? <Numbered items={shown} /> : <Bullets items={shown} />}
            </VStack>
            <CollapsibleGroup type="multiple" hasDividers density="compact">
              {folded.length > 0 ? (
                <Collapsible
                  value="uke"
                  defaultIsOpen={false}
                  trigger={<Text type="label">받는 쪽 주의 {folded.length}가지</Text>}
                >
                  <Reveal preset="drop" when="show">
                    <Bullets items={folded} />
                  </Reveal>
                </Collapsible>
              ) : null}
              <Collapsible value="tori" defaultIsOpen={false} trigger={<Text type="label">거는 쪽 주의 {tori}가지</Text>}>
                <Reveal preset="drop" when="show">
                  <Bullets items={guide.safety.forTori} />
                </Reveal>
              </Collapsible>
            </CollapsibleGroup>
            <SourceLine ids={guide.safety.sourceIds} />
          </VStack>
        </Reveal>
      </Collapsible>
    </Banner>
  );
}

/** 「자세히」 탭의 첫 문단. 가이드의 요약(출처 있는 문장). */
export function GuideSummary({ tech }: { tech: Technique }) {
  const guide = displayGuide(tech.id);
  if (guide === undefined) return null;
  return <Text>{guide.summary}</Text>;
}

/* ───────────── 가이드 탭 본문 ───────────── */

function sectionMeta(guide: TechniqueGuide, key: GuideSectionKey, asks: number): string {
  // 비어 있는 묶음의 수는 가이드가 준비한 질문 수다. 「물어볼 것 2」는 내 질문 수로 읽혀 「질문 예시」로(7차 써 보기 5)
  if (isSectionEmpty(guide, key)) return asks > 0 ? `비어 있어요 · 질문 예시 ${asks}` : '비어 있어요';
  const count = {
    safety: guide.safety.forUke.length + guide.safety.forTori.length,
    entry: guide.entry.steps.length,
    situations: guide.situations.length,
    combinations: guide.combinations.length,
    counters: guide.counters.length,
    mistakes: guide.mistakes.length,
    solo: guide.soloDrills.length,
  }[key];
  const unit = key === 'entry' ? '단계' : '가지';
  return `${count}${unit}`;
}

function SectionTrigger({ label, meta }: { label: string; meta: string }) {
  return (
    <HStack gap={2} vAlign="center" wrap="wrap">
      <Heading level={3}>{label}</Heading>
      <Text type="supporting">{meta}</Text>
    </HStack>
  );
}

/** 처음 펼친 섹션: 들어가는 법만 */
const DEFAULT_OPEN = ['entry'];

export function GuideBody({
  tech,
  isQueued,
  onToggleQuestion,
  onOpenTechnique,
  onOpenTerm,
  onStepsArea,
  videoStepLabels = [],
  onShowInVideo,
}: GuideProps) {
  // 펼친 섹션은 기록 칸마다 기억한다(기술 찾아보기 2차 5, 스크롤 자리와 같은 방식). 뒤로 오면 그 칸에서 펼쳐 둔 대로
  const [memoryKey] = useState(() => openSectionsKey(currentEntryKey(), tech.id));
  const [open, setOpen] = useState<string[]>(() => openSections.get(memoryKey) ?? DEFAULT_OPEN);
  const changeOpen = (next: string | string[]) => {
    const list = Array.isArray(next) ? next : [next];
    openSections.set(memoryKey, list);
    setOpen(list);
  };
  const guide = displayGuide(tech.id);
  if (guide === undefined) return null;
  /**
   * 용어는 **항목마다** 처음 나온 곳에 점선 밑줄(3차 써 보기 Z씨 결정 7, 2026-12-15. 그 전엔 섹션마다).
   * 항목 = 점 하나 · 단계 하나 · 신호/실전 상황/연결/되치기/실수/연습 한 줄(제목과 본문을 합쳐) · 핵심 감각 카드 · 무너뜨리기 방향.
   * 항목을 나누는 규칙은 `lib/guide-items.ts` `guideItems`와 같다(`term-marks.test.ts`가 그 규칙으로 본다). 바꾸면 둘 다 바꾼다.
   * `item()`을 부를 때마다 새 항목이고, 같은 항목의 글은 화면 순서대로 같은 표시기로 부른다.
   */
  const item = () => {
    const mark = createTermMarker();
    return (text: string, props: Omit<ComponentProps<typeof TermText>, 'segments' | 'onOpenTerm'> = {}) => (
      <TermText segments={mark(text)} onOpenTerm={onOpenTerm} {...props} />
    );
  };
  const oneItem = (text: string) => item()(text);
  const oneItemSecondary = (text: string) => item()(text, { color: 'secondary' });
  const cueText = item();
  const asks = questionsBySection(guide);
  const ask = { isQueued, onToggleQuestion };
  /** 빈 칸에는 원본 질문, 없으면 질문 틀 하나를 둔다. */
  const asksFor = (key: GuideSectionKey) =>
    asks[key].length === 0 && isSectionEmpty(guide, key) ? [fallbackQuestion(key, tech.ko)] : asks[key];

  const isHigh = guide.safety.level === 'high';
  /** 단계마다 그 머리말의 영상 자리가 있으면 처음 나온 단계에만 「영상에서 보기」(「짓기 1」「짓기 2」는 짓기 1에만) */
  const videoButtonAt = new Map<number, string>();
  if (onShowInVideo !== undefined) {
    const seen = new Set<string>();
    guide.entry.steps.forEach((step, i) => {
      const stage = stageOf(step);
      if (stage === undefined || seen.has(stage) || !videoStepLabels.includes(stage)) return;
      seen.add(stage);
      videoButtonAt.set(i, stage);
    });
  }

  const body: Record<GuideSectionKey, ReactNode> = {
    safety: (
      <VStack gap={4}>
        {guide.safety.forUke.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">받는 쪽</Text>
            <Bullets items={guide.safety.forUke} render={oneItem} />
          </VStack>
        ) : null}
        {guide.safety.forTori.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">거는 쪽</Text>
            <Bullets items={guide.safety.forTori} render={oneItem} />
          </VStack>
        ) : null}
        <SourceLine ids={guide.safety.sourceIds} />
      </VStack>
    ),
    entry: (
      <VStack gap={4} ref={onStepsArea}>
        {guide.cue !== null ? (
          <Card padding={4}>
            <VStack gap={1}>
              <Text type="label">핵심 감각</Text>
              {cueText(`「${guide.cue.phrase}」`, { type: 'large', weight: 'bold' })}
              {cueText(guide.cue.detail)}
              <SourceLine ids={guide.cue.sourceIds} />
            </VStack>
          </Card>
        ) : (
          <Card padding={4}>
            <VStack gap={1}>
              <Text type="label">핵심 감각</Text>
              <Empty />
            </VStack>
          </Card>
        )}
        {guide.entry.kuzushi !== null ? (
          <VStack gap={1}>
            <Text type="label">무너뜨리기 방향</Text>
            {oneItem(guide.entry.kuzushi)}
          </VStack>
        ) : null}
        {guide.entry.steps.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">단계</Text>
            <Numbered
              items={guide.entry.steps}
              render={(step) => {
                const stage = videoButtonAt.get(guide.entry.steps.indexOf(step));
                if (stage === undefined || onShowInVideo === undefined) return oneItem(step);
                return (
                  <VStack gap={1}>
                    {oneItem(step)}
                    <HStack>
                      <Button
                        label={`${stage} 영상에서 보기`}
                        variant="ghost"
                        size="lg"
                        icon={<Icon icon={PlayIcon} />}
                        onClick={() => onShowInVideo(stage)}
                      >
                        영상에서 보기
                      </Button>
                    </HStack>
                  </VStack>
                );
              }}
            />
          </VStack>
        ) : null}
        {guide.entry.keyPoints.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">핵심 포인트</Text>
            <Bullets items={guide.entry.keyPoints} render={oneItem} />
          </VStack>
        ) : null}
        <SourceLine ids={guide.entry.sourceIds} />
      </VStack>
    ),
    situations: (
      <VStack gap={4}>
        {guide.triggers.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">신호 · 이럴 때 걸어요</Text>
            <ItemList>
              {guide.triggers.map((t) => {
                const say = item();
                return (
                  <Item key={t.phrase} title={say(`「${t.phrase}」`, { weight: 'semibold' })} ids={t.sourceIds}>
                    {say(t.detail, { color: 'secondary' })}
                  </Item>
                );
              })}
            </ItemList>
          </VStack>
        ) : null}
        {guide.situations.length > 0 ? (
          <VStack gap={2}>
            <Text type="label">실전 상황</Text>
            <ItemList>
              {guide.situations.map((s) => {
                const { tag, rest } = splitTag(s.when);
                const say = item();
                return (
                  <Item
                    key={s.when}
                    title={say(rest, { weight: 'semibold' })}
                    tag={tag}
                    tagColor="gray"
                    ids={s.sourceIds}
                  >
                    {/* 출처가 가르치는 문장으로 말하지 않은 칸은 원본에서 비워 두었다(빈 글은 그리지 않는다) */}
                    {s.why !== '' ? say(s.why, { color: 'secondary' }) : null}
                  </Item>
                );
              })}
            </ItemList>
          </VStack>
        ) : null}
      </VStack>
    ),
    combinations: (
      <ItemList>
        {guide.combinations.map((c) => {
          const other = byId(c.toTechniqueId);
          const otherKo = other?.ko ?? c.toTechniqueId;
          const [from, to] = c.direction === 'to' ? [tech.ko, otherKo] : [otherKo, tech.ko];
          return (
            <Item
              key={`${c.direction}-${c.toTechniqueId}`}
              title={`${from} → ${to}`}
              tag={c.direction === 'to' ? '여기서 이어 가기' : '여기로 이어 오기'}
              tagColor="blue"
              ids={c.sourceIds}
              end={
                other !== undefined ? (
                  <HStack>
                    <Button
                      label={`${otherKo} 보기`}
                      variant="secondary"
                      size="lg"
                      onClick={() => onOpenTechnique(other.id)}
                    />
                  </HStack>
                ) : null
              }
            >
              {oneItemSecondary(c.how)}
            </Item>
          );
        })}
      </ItemList>
    ),
    counters: (
      <ItemList>
        {guide.counters.map((c) => {
          const by = c.byTechniqueId === null ? undefined : byId(c.byTechniqueId);
          const say = item();
          return (
            <Item
              key={c.name}
              title={say(c.name, { weight: 'semibold' })}
              ids={c.sourceIds}
              end={
                by !== undefined ? (
                  <HStack>
                    <Button
                      label={`${by.ko} 보기`}
                      variant="secondary"
                      size="lg"
                      onClick={() => onOpenTechnique(by.id)}
                    />
                  </HStack>
                ) : null
              }
            >
              {/* 피하는 법 출처가 없으면 원본이 비어 있다. 이 칸의 「사범님께 물어보기」가 대신한다 */}
              {c.howToAvoid !== '' ? say(c.howToAvoid, { color: 'secondary' }) : null}
            </Item>
          );
        })}
      </ItemList>
    ),
    mistakes: (
      <ItemList>
        {guide.mistakes.map((m) => {
          const { tag, rest } = splitTag(m.mistake);
          const say = item();
          return (
            <Item key={m.mistake} title={say(rest, { weight: 'semibold' })} tag={tag} ids={m.sourceIds}>
              {say(m.fix, { color: 'secondary' })}
            </Item>
          );
        })}
      </ItemList>
    ),
    solo: (
      <ItemList>
        {guide.soloDrills.map((d) => {
          const say = item();
          return (
            <Item key={d.name} title={say(d.name, { weight: 'semibold' })} tag={d.where} tagColor={d.where === '집' ? 'green' : 'gray'} ids={d.sourceIds}>
              {say(d.how, { color: 'secondary' })}
              <HStack gap={1} vAlign="start">
                <Icon icon="warning" size="sm" color="secondary" />
                {say(d.safety, { type: 'supporting' })}
              </HStack>
            </Item>
          );
        })}
      </ItemList>
    ),
  };

  const keys: GuideSectionKey[] = (
    ['safety', 'entry', 'situations', 'combinations', 'counters', 'mistakes', 'solo'] as GuideSectionKey[]
);

  const allSources = collectSources([
    guide.safety.sourceIds,
    guide.entry.sourceIds,
    guide.cue?.sourceIds ?? [],
    ...guide.triggers.map((x) => x.sourceIds),
    ...guide.situations.map((x) => x.sourceIds),
    ...guide.combinations.map((x) => x.sourceIds),
    ...guide.counters.map((x) => x.sourceIds),
    ...guide.mistakes.map((x) => x.sourceIds),
    ...guide.soloDrills.map((x) => x.sourceIds),
  ].flat());

  return (
    <VStack gap={4}>
      <Text type="supporting">오른쪽 맞잡기 기준이에요. 사범님 지도와 다르면 사범님 말을 따라요.</Text>

      <CollapsibleGroup type="multiple" hasDividers value={open} onChange={changeOpen}>
        {keys.map((key) => {
          const questions = asksFor(key);
          const empty = isSectionEmpty(guide, key);
          return (
            <Collapsible
              key={key}
              value={key}
              trigger={
                <SectionTrigger
                  label={GUIDE_SECTION_LABEL[key]}
                  meta={key === 'safety' && isHigh ? '위 노란 카드' : sectionMeta(guide, key, asks[key].length)}
                />
              }
            >
              <Reveal preset="drop" when="show">
                <VStack gap={4}>
                  {key === 'safety' && isHigh ? (
                    // 안전 high는 받는 쪽 단계가 한눈에 카드 아래 노란 카드에 있다. 여기엔 질문만 둔다.
                    <Text color="secondary">받는 쪽 단계와 주의는 위 노란 카드에 접혀 있어요.</Text>
                  ) : empty && key !== 'entry' ? (
                    <Empty />
                  ) : (
                    body[key]
                  )}
                  <AskBlock tech={tech} questions={questions} {...ask} />
                </VStack>
              </Reveal>
            </Collapsible>
          );
        })}
      </CollapsibleGroup>

      <Collapsible defaultIsOpen={false} trigger={<Text type="label">출처 전체 {allSources.length}개 · {guide.status}</Text>}>
        <Reveal preset="drop" when="show">
          <VStack gap={3}>
            {allSources.map((s) =>
              s.kind === 'instructor' ? (
                <VStack key={s.id} gap={1}>
                  <HStack gap={2} vAlign="center">
                    <Token label="사범님 지도" size="sm" color="green" />
                    <Text weight="semibold">{s.instructor}</Text>
                  </HStack>
                  <Text type="supporting">
                    {[s.dojo, s.date].filter((v) => v !== undefined).join(' · ')}
                  </Text>
                  <Text>{s.note}</Text>
                </VStack>
              ) : (
                // 줄 제목은 짧은 이름(발행처), 긴 원 제목은 아래 작은 글씨 한 줄 말줄임(스펙 7-2, S씨)
                <VStack key={s.id} gap={1}>
                  <Link href={s.url} target="_blank" isExternalLink>
                    {sourceShortName(s)}
                  </Link>
                  {/* 원 제목은 출처를 찾아갈 근거라 그대로(괄호 속 한자도). 한 줄로 줄인다 */}
                  <Text type="supporting" maxLines={1}>
                    {s.title}
                  </Text>
                  <Text type="supporting">{s.accessed} 확인</Text>
                </VStack>
              ),
            )}
          </VStack>
        </Reveal>
      </Collapsible>
    </VStack>
  );
}
