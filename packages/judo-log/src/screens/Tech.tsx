import { useMemo, useState, type ReactNode } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Token } from '@astryxdesign/core/Token';
import type { Technique, TechniqueCategory, TechniqueNote } from '../types';
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  TECHNIQUES,
  byId,
  groupOf,
  normalizeForSearch,
  searchTechniques,
} from '../data/techniques';
import { TERMS } from '../data/terms';
import { FUNDAMENTALS } from '../data/fundamentals';
import { RECENT_VIEWS_SHOWN } from '../lib/recent-views';
import TechniqueMark, { type MarkKind } from './TechniqueMark';
import { APP_TOKENS } from '../design-tokens';
import { CATEGORY_ICON } from '../components/CategoryIcons';
import { recordCountLabel } from '../lib/name-display';
import { similarTechniques, unknownNameQuestion } from '../lib/similar-names';
import { Button } from '@astryxdesign/core/Button';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';

interface TechProps {
  /** Dock의 검색창 값. 비어 있지 않으면 검색 결과를 보여 준다. */
  query: string;
  /** 상세를 연 기술 ID, 최근이 앞(스펙 7-1). 앞의 4개만 보인다 */
  recentViews: string[];
  reps: Record<string, number>;
  notes: Record<string, TechniqueNote[]>;
  onOpenTechnique: (id: string) => void;
  onOpenBasics: () => void;
  onOpenGlossary: () => void;
  /** 검색 결과의 용어. 용어 화면을 그 용어가 펼쳐진 채로 연다(S씨 써 보기 1) */
  onOpenTerm: (id: string) => void;
  /** 검색 결과가 없을 때 「「○○」가 뭔지 여쭤보기」가 물을 것에 있는지(10차 써 보기 2) */
  isUnknownQueued?: (text: string) => boolean;
  /** 그 질문을 기술 없이 담기/빼기 */
  onToggleUnknown?: (text: string, next: boolean) => void;
  /** 목록 표식 비교용(3라운드). 기본은 픽토그램. */
  markKind?: MarkKind;
}

/**
 * 탐색 축(3라운드). 49개를 한 줄로 늘어놓던 것을 입문자가 찾는 순서로 나눈다.
 * - 내 기술: 기록한 적 있는 것. 가장 자주 다시 찾는다.
 * - 입문: `isCore`. 처음 몇 달 도장에서 배우는 15개.
 * - 메치기 / 굳히기: 서서 / 바닥. 그 안은 분류 8종으로 묶고, 시합 금지 기술은 맨 아래에 따로 둔다.
 */
type View = 'mine' | 'core' | '메치기' | '굳히기';

/** 상세에 다녀와도 고른 축이 남도록 모듈에 기억해 둔다(화면 상태일 뿐, 저장하지 않는다). */
let lastView: View | null = null;

/** 다음에 기술 화면을 열 때 「입문」 축으로(「처음이에요」 카드의 「배운 기술 찾아보기」, 스펙 8-4) */
export function openCoreViewNext(): void {
  lastView = 'core';
}

/** 기술 카드(스펙 10 2-3): 이름 18px 700 남색, 줄 높이 최소 72px */
const TECH_NAME = {
  fontSize: APP_TOKENS.techNameSize,
  fontWeight: 'var(--font-weight-bold)',
  color: 'var(--color-text-accent)',
} as const;
const TECH_CARD_ROW = { minHeight: APP_TOKENS.techCardMinHeight } as const;

/**
 * 기술 하나 = 카드 하나(스펙 10 2-3). 카드 사이 12px, 그림자 low, 카드 전체가 한 단추(ListItem).
 */
function TechniqueCards({ children }: { children: ReactNode[] }) {
  return (
    <VStack gap={3}>
      {children.map((row, i) => (
        <Card key={i} padding={0} elevation="low">
          <List>{row}</List>
        </Card>
      ))}
    </VStack>
  );
}

function TechniqueRow({
  tech,
  onOpen,
  end,
  markKind,
  showCore = false,
  showMark = true,
}: {
  tech: Technique;
  onOpen: (id: string) => void;
  end?: string;
  markKind: MarkKind;
  showCore?: boolean;
  /** 분류 섹션 안에서는 같은 픽토그램이 줄마다 반복되므로 끄고, 섹션 제목에 한 번만 둔다(4라운드). */
  showMark?: boolean;
}) {
  return (
    <ListItem
      startContent={showMark ? <TechniqueMark tech={tech} kind={markKind} /> : undefined}
      label={tech.ko}
      labelStyle={TECH_NAME}
      style={TECH_CARD_ROW}
      description={`${tech.jp} · ${CATEGORY_LABEL[tech.category]}`}
      endContent={
        <HStack gap={2} vAlign="center">
          {/* 기록 수와 꼬리표는 위아래로 쌓는다. 옆으로 두면 320에서 「기록 12번」+「시합 금지」가 이름 칸이 일곱 글자도 안 들어가게 좁아져 이름이 글자 단위로 끊겼다 */}
          {end !== undefined || (showCore && tech.isCore === true) || tech.isForbidden === true ? (
            <VStack gap={1} hAlign="end">
              {end !== undefined ? <Text type="supporting">{end}</Text> : null}
              {showCore && tech.isCore === true ? <Token label="입문" size="sm" /> : null}
              {tech.isForbidden === true ? <Token label="시합 금지" size="sm" color="red" /> : null}
            </VStack>
          ) : null}
          <Icon icon="chevronRight" color="secondary" />
        </HStack>
      }
      onClick={() => onOpen(tech.id)}
    />
  );
}

function CategorySection({
  title,
  category,
  list,
  onOpen,
  markKind,
  showCore,
  note,
}: {
  title: string;
  /** 있으면 섹션 제목 앞에 그 분류 픽토그램을 한 번 두고, 줄마다 반복하지 않는다. */
  category?: TechniqueCategory;
  list: Technique[];
  onOpen: (id: string) => void;
  markKind: MarkKind;
  showCore: boolean;
  note?: string;
}) {
  if (list.length === 0) return null;
  return (
    <VStack gap={3}>
      <HStack hAlign="between" vAlign="center">
        <HStack gap={2} vAlign="center">
          {category !== undefined ? <Icon icon={CATEGORY_ICON[category]} color="secondary" /> : null}
          <Heading level={3}>{title}</Heading>
        </HStack>
        <Text type="supporting">{list.length}개</Text>
      </HStack>
      {note !== undefined ? <Text type="supporting">{note}</Text> : null}
      <TechniqueCards>
        {list.map((t) => (
          <TechniqueRow key={t.id} tech={t} onOpen={onOpen} markKind={markKind} showCore={showCore} />
        ))}
      </TechniqueCards>
    </VStack>
  );
}

/** 분류 순서대로 묶는다. 시합 금지 기술은 빼서 따로 돌려준다. */
function byCategory(list: Technique[]): { sections: Array<[TechniqueCategory, Technique[]]>; forbidden: Technique[] } {
  const allowed = list.filter((t) => t.isForbidden !== true);
  return {
    sections: CATEGORY_ORDER.map((c) => [c, allowed.filter((t) => t.category === c)] as [TechniqueCategory, Technique[]]),
    forbidden: list.filter((t) => t.isForbidden === true),
  };
}

/**
 * 「기술」 목적지. 검색, 기본기·용어 바로 가기, 탐색 축(내 기술 · 입문 · 메치기 · 굳히기).
 * 검색창은 Dock에 있다(이 목적지의 주 행동이 검색이라서, 설계 3-3).
 */
export default function Tech({
  query,
  recentViews,
  reps,
  notes,
  onOpenTechnique,
  onOpenBasics,
  onOpenGlossary,
  onOpenTerm,
  isUnknownQueued,
  onToggleUnknown,
  markKind = 'pictogram',
}: TechProps) {
  const needle = normalizeForSearch(query);
  const mine = TECHNIQUES.filter((t) => (reps[t.id] ?? 0) > 0 || (notes[t.id]?.length ?? 0) > 0).sort(
    (a, b) => (reps[b.id] ?? 0) - (reps[a.id] ?? 0),
  );
  const [view, setViewState] = useState<View>(() => lastView ?? (mine.length > 0 ? 'mine' : 'core'));
  const setView = (next: View) => {
    lastView = next;
    setViewState(next);
  };

  const results = useMemo(() => {
    if (needle === '') return null;
    const terms = TERMS.filter((t) =>
      [t.term, t.japanese ?? '', t.romaji ?? '', ...(t.aliases ?? [])].some((name) => normalizeForSearch(name).includes(needle)),
    );
    const basics = FUNDAMENTALS.filter((f) =>
      [f.koreanName, f.japaneseName ?? '', f.romaji, ...f.segments.flatMap((s) => [s.koreanName, s.romaji])].some(
        (name) => normalizeForSearch(name).includes(needle),
      ),
    );
    return { techniques: searchTechniques(query), terms, basics };
  }, [needle, query]);

  if (results !== null) {
    const isEmpty = results.techniques.length + results.terms.length + results.basics.length === 0;
    if (isEmpty) {
      /*
       * 찾는 기술이 없을 때(10차 써 보기 2): 앱에 없는 건지 잘못 들은 건지 모른다. 비슷한 이름 후보 → 「사범님께 물을 것에 담기」.
       * 후보가 없으면 그 줄은 없다. 담은 질문은 기술 없이 담긴다(「이번 주」 물을 것)
       */
      const similar = similarTechniques(query, TECHNIQUES);
      const ask = unknownNameQuestion(query);
      const queued = isUnknownQueued?.(ask) ?? false;
      return (
        <VStack gap={6}>
          <EmptyState
            title={`「${query.trim()}」에 맞는 기술이 없어요`}
            description="이름을 잘못 들었을 수도 있어요. 한국어, 도장에서 부르는 말, 일본어 발음, 로마자, 한자로 찾아져요."
          />
          {similar.length > 0 ? (
            <VStack gap={3}>
              <Heading level={3}>비슷한 이름</Heading>
              <TechniqueCards>
                {similar.map((t) => (
                  <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} markKind={markKind} showCore />
                ))}
              </TechniqueCards>
            </VStack>
          ) : null}
          {onToggleUnknown !== undefined ? (
            <Card padding={4} elevation="low">
              <VStack gap={2}>
                <Text type="label">사범님께 물어보기</Text>
                <Text>{ask}</Text>
                <HStack>
                  {queued ? (
                    <ToggleButton
                      label="물을 것에 있어요"
                      size="lg"
                      isPressed
                      icon={<Icon icon="check" />}
                      onPressedChange={(next) => onToggleUnknown(ask, next)}
                    >
                      물을 것에 있어요
                    </ToggleButton>
                  ) : (
                    <Button label="사범님께 물을 것에 담기" variant="secondary" size="lg" onClick={() => onToggleUnknown(ask, true)} />
                  )}
                </HStack>
              </VStack>
            </Card>
          ) : null}
        </VStack>
      );
    }
    return (
      <VStack gap={8}>
        {results.techniques.length > 0 ? (
          <VStack gap={3}>
            <Heading level={3}>기술 {results.techniques.length}</Heading>
            <TechniqueCards>
              {results.techniques.map((t) => (
                <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} markKind={markKind} />
              ))}
            </TechniqueCards>
          </VStack>
        ) : null}
        {results.basics.length > 0 ? (
          <VStack gap={3}>
            <Heading level={3}>기본기</Heading>
            <Card padding={0} elevation="low">
              <List hasDividers>
                {results.basics.map((f) => (
                  <ListItem
                    key={f.id}
                    label={f.koreanName}
                    description={f.segments.map((s) => s.koreanName).join(' · ')}
                    endContent={<Icon icon="chevronRight" color="secondary" />}
                    onClick={onOpenBasics}
                  />
                ))}
              </List>
            </Card>
          </VStack>
        ) : null}
        {results.terms.length > 0 ? (
          <VStack gap={3}>
            <Heading level={3}>용어</Heading>
            <Card padding={0} elevation="low">
              <List hasDividers>
                {results.terms.map((t) => (
                  <ListItem
                    key={t.id}
                    label={t.term}
                    description={t.shortDefinition}
                    endContent={<Icon icon="chevronRight" color="secondary" />}
                    onClick={() => onOpenTerm(t.id)}
                  />
                ))}
              </List>
            </Card>
          </VStack>
        ) : null}
      </VStack>
    );
  }

  const core = TECHNIQUES.filter((t) => t.isCore === true);
  const scoped = view === 'core' ? core : view === 'mine' ? mine : TECHNIQUES.filter((t) => groupOf(t.category) === view);
  const { sections, forbidden } = byCategory(scoped);
  const viewed = recentViews
    .map(byId)
    .filter((t): t is Technique => t !== undefined)
    .slice(0, RECENT_VIEWS_SHOWN);

  return (
    <VStack gap={8}>
      {/* 최근 본 기술(스펙 7-1). 하나도 없으면 줄 자체가 없다. 목록과 같은 카드를 세로로(스펙 10 2-3) */}
      {viewed.length > 0 ? (
        <VStack gap={3}>
          <Heading level={3}>최근 본 기술</Heading>
          <TechniqueCards>
            {viewed.map((t) => (
              <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} markKind={markKind} showCore />
            ))}
          </TechniqueCards>
        </VStack>
      ) : null}
      {/* 길 안내 칸. 320에서 설명이 두 줄로 꺾여도 칸이 첫 화면을 덜 먹게 안쪽 여백 12px(스펙 13 6) */}
      <Grid columns={2} gap={3}>
        <ClickableCard label="기본기 보기" padding={3} elevation="low" onClick={onOpenBasics}>
          <VStack gap={1}>
            <Heading level={4}>기본기</Heading>
            <Text type="supporting">낙법 · 예법 · 기본 움직임</Text>
          </VStack>
        </ClickableCard>
        <ClickableCard label="용어 보기" padding={3} elevation="low" onClick={onOpenGlossary}>
          <VStack gap={1}>
            <Heading level={4}>용어</Heading>
            <Text type="supporting">도장에서 듣는 말 {TERMS.length}개</Text>
          </VStack>
        </ClickableCard>
      </Grid>

      <VStack gap={4}>
        <SegmentedControl label="기술 보기" value={view} onChange={(v) => setView(v as View)} layout="fill" size="lg">
          <SegmentedControlItem value="mine" label="내 기술" />
          <SegmentedControlItem value="core" label="입문" />
          <SegmentedControlItem value="메치기" label="메치기" />
          <SegmentedControlItem value="굳히기" label="굳히기" />
        </SegmentedControl>

        {view === 'mine' ? (
          mine.length > 0 ? (
            <TechniqueCards>
              {mine.map((t) => (
                <TechniqueRow
                  key={t.id}
                  tech={t}
                  onOpen={onOpenTechnique}
                  end={recordCountLabel(reps[t.id], 'row') ?? undefined}
                  markKind={markKind}
                />
              ))}
            </TechniqueCards>
          ) : (
            <EmptyState
              isCompact
              title="아직 기록한 기술이 없어요"
              description="도장에 다녀와서 기록하면 배운 기술이 여기에 모여요. 그동안은 「입문」부터 봐요."
            />
          )
        ) : (
          <VStack gap={8}>
            {view === 'core' ? (
              <Text type="supporting">처음 몇 달 동안 도장에서 먼저 배우는 기술이에요.</Text>
            ) : null}
            {sections.map(([category, list]) => (
              <CategorySection
                key={category}
                title={CATEGORY_LABEL[category]}
                category={category}
                list={list}
                onOpen={onOpenTechnique}
                markKind={markKind}
                showCore={view !== 'core'}
              />
            ))}
            <CategorySection
              title="시합 금지"
              note="지금 규정에서 금지된 기술이에요. 눈으로만 익혀요."
              list={forbidden}
              onOpen={onOpenTechnique}
              markKind={markKind}
              showCore={false}
            />
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}
