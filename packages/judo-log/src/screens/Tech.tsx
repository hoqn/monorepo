import { useMemo, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Token } from '@astryxdesign/core/Token';
import type { Technique, TechniqueCategory, TechniqueNote } from '../types';
import { CATEGORY_LABEL, CATEGORY_ORDER, TECHNIQUES, normalizeForSearch, searchTechniques } from '../data/techniques';
import { TERMS } from '../data/terms';
import { FUNDAMENTALS } from '../data/fundamentals';

interface TechProps {
  /** Dock의 검색창 값. 비어 있지 않으면 검색 결과를 보여 준다. */
  query: string;
  reps: Record<string, number>;
  notes: Record<string, TechniqueNote[]>;
  onOpenTechnique: (id: string) => void;
  onOpenBasics: () => void;
  onOpenGlossary: () => void;
}

function techniqueDescription(t: Technique): string {
  return `${t.jp} · ${CATEGORY_LABEL[t.category]}`;
}

function TechniqueRow({ tech, onOpen, end }: { tech: Technique; onOpen: (id: string) => void; end?: string }) {
  return (
    <ListItem
      label={tech.ko}
      description={techniqueDescription(tech)}
      endContent={
        end !== undefined ? (
          <Text type="supporting">{end}</Text>
        ) : tech.isForbidden === true ? (
          <Token label="시합 금지" size="sm" />
        ) : undefined
      }
      onClick={() => onOpen(tech.id)}
    />
  );
}

/**
 * 「기술」 목적지. 검색, 내 기술 서랍, 기본기·용어, 전체 사전.
 * 검색창은 Dock에 있다(이 목적지의 주 행동이 검색이라서, 설계 3-3).
 */
export default function Tech({ query, reps, notes, onOpenTechnique, onOpenBasics, onOpenGlossary }: TechProps) {
  const [category, setCategory] = useState<TechniqueCategory | 'all'>('all');
  const needle = normalizeForSearch(query);

  const results = useMemo(() => {
    if (needle === '') return null;
    const terms = TERMS.filter((t) =>
      [t.term, t.japanese ?? '', t.romaji ?? ''].some((name) => normalizeForSearch(name).includes(needle)),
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
      return (
        <EmptyState
          title="찾는 기술이 없어요"
          description="한국어, 도장에서 부르는 말, 일본어, 로마자, 한자 모두로 찾아져요. 다른 이름으로도 찾아보세요."
        />
      );
    }
    return (
      <VStack gap={5}>
        {results.techniques.length > 0 ? (
          <List hasDividers header={<Text type="label">기술 {results.techniques.length}</Text>}>
            {results.techniques.map((t) => (
              <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} />
            ))}
          </List>
        ) : null}
        {results.basics.length > 0 ? (
          <List hasDividers header={<Text type="label">기본기</Text>}>
            {results.basics.map((f) => (
              <ListItem
                key={f.id}
                label={f.koreanName}
                description={f.segments.map((s) => s.koreanName).join(' · ')}
                endContent={<Icon icon="chevronRight" />}
                onClick={onOpenBasics}
              />
            ))}
          </List>
        ) : null}
        {results.terms.length > 0 ? (
          <List hasDividers header={<Text type="label">용어</Text>}>
            {results.terms.map((t) => (
              <ListItem
                key={t.id}
                label={t.term}
                description={t.shortDefinition}
                endContent={<Icon icon="chevronRight" />}
                onClick={onOpenGlossary}
              />
            ))}
          </List>
        ) : null}
      </VStack>
    );
  }

  const mine = TECHNIQUES.filter((t) => (reps[t.id] ?? 0) > 0 || (notes[t.id]?.length ?? 0) > 0).sort(
    (a, b) => (reps[b.id] ?? 0) - (reps[a.id] ?? 0),
  );
  const listed = TECHNIQUES.filter((t) => category === 'all' || t.category === category);

  return (
    <VStack gap={5}>
      {mine.length > 0 ? (
        <List hasDividers header={<Text type="label">내 기술 {mine.length}</Text>}>
          {mine.map((t) => (
            <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} end={`${reps[t.id] ?? 0}회`} />
          ))}
        </List>
      ) : (
        <VStack gap={1}>
          <Text type="label">내 기술</Text>
          <Text color="secondary">아직 비어 있어요. 도장에 다녀와서 기록하면 여기부터 채워져요.</Text>
        </VStack>
      )}

      <List hasDividers header={<Text type="label">기본과 용어</Text>}>
        <ListItem
          label="기본기"
          description="낙법 · 예법 · 기본 움직임"
          endContent={<Icon icon="chevronRight" />}
          onClick={onOpenBasics}
        />
        <ListItem
          label="용어"
          description={`도장에서 자주 듣는 말 ${TERMS.length}개`}
          endContent={<Icon icon="chevronRight" />}
          onClick={onOpenGlossary}
        />
      </List>

      <VStack gap={2}>
        <HStack hAlign="between" vAlign="center">
          <Text type="label">전체 기술</Text>
          <Text type="supporting">{listed.length}개</Text>
        </HStack>
        <TabList value={category} onChange={(v) => setCategory(v as TechniqueCategory | 'all')} overflow="auto">
          <Tab value="all" label="전체" />
          {CATEGORY_ORDER.map((c) => (
            <Tab key={c} value={c} label={CATEGORY_LABEL[c]} />
          ))}
        </TabList>
        <List hasDividers>
          {listed.map((t) => (
            <TechniqueRow key={t.id} tech={t} onOpen={onOpenTechnique} />
          ))}
        </List>
      </VStack>
    </VStack>
  );
}
