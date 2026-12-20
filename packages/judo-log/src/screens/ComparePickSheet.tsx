import { useMemo, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import type { Technique } from '../types';
import { CATEGORY_LABEL, TECHNIQUES, byId, searchTechniques } from '../data/techniques';
import { josa } from '../lib/josa';
import { similarTechniques } from '../lib/similar-names';
import type { PickCandidates } from '../lib/compare-pick';

/** 검색 결과는 몇 개까지 */
const HITS_MAX = 8;

function Rows({ list, onPick }: { list: Technique[]; onPick: (id: string) => void }) {
  return (
    <Card padding={0} elevation="low">
      <List hasDividers>
        {list.map((t) => (
          <ListItem
            key={t.id}
            label={t.ko}
            description={`${t.jp} · ${CATEGORY_LABEL[t.category]}`}
            endContent={<Icon icon="chevronRight" color="secondary" />}
            onClick={() => onPick(t.id)}
          />
        ))}
      </List>
    </Card>
  );
}

function Section({ title, list, onPick }: { title: string; list: Technique[]; onPick: (id: string) => void }) {
  if (list.length === 0) return null;
  return (
    <VStack gap={2}>
      <Text type="label">{title}</Text>
      <Rows list={list} onPick={onPick} />
    </VStack>
  );
}

const techs = (ids: readonly string[]) => ids.map(byId).filter((t): t is Technique => t !== undefined);

/**
 * 「다른 기술과 비교」 고르기 시트 본문(10차 써 보기 1, PO 결정). 아무 기술이나 골라 나란히 보기로 간다.
 * 찾기 칸이 비어 있으면 오늘 기록한 기술 → 최근 본 기술(둘 다 없으면 입문 기술). 찾으면 결과, 없으면 비슷한 이름.
 * 찾기 칸에 저절로 커서를 두지 않는다(폰에서 키보드가 올라와 위 목록을 가린다).
 */
export default function ComparePickSheet({
  tech,
  candidates,
  onPick,
}: {
  tech: Technique;
  candidates: PickCandidates;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const others = useMemo(() => TECHNIQUES.filter((t) => t.id !== tech.id), [tech.id]);
  const hits = useMemo(() => searchTechniques(query).filter((t) => t.id !== tech.id).slice(0, HITS_MAX), [query, tech.id]);
  const isSearching = query.trim() !== '';
  const similar = isSearching && hits.length === 0 ? similarTechniques(query, others) : [];
  const today = techs(candidates.today);
  const recent = techs(candidates.recent);
  const core = today.length + recent.length === 0 ? others.filter((t) => t.isCore === true) : [];

  return (
    <VStack gap={5} padding={4}>
      <VStack gap={1}>
        <Heading level={2}>다른 기술과 비교</Heading>
        <Text type="supporting">{josa(tech.ko, '과', '와')} 나란히 볼 기술을 골라요.</Text>
      </VStack>
      <TextInput
        label="기술 찾기"
        placeholder="밭다리 · 오소토 · osoto"
        size="lg"
        value={query}
        onChange={setQuery}
        onEnter={() => {
          const first = hits[0];
          if (first !== undefined) onPick(first.id);
        }}
        hasClear
        width="100%"
      />
      {isSearching ? (
        hits.length > 0 ? (
          <Rows list={hits} onPick={onPick} />
        ) : (
          <VStack gap={3}>
            <Text color="secondary">「{query.trim()}」에 맞는 기술이 없어요. 이름을 잘못 들었을 수도 있어요.</Text>
            <Section title="비슷한 이름" list={similar} onPick={onPick} />
          </VStack>
        )
      ) : (
        <VStack gap={4}>
          <Section title="오늘 기록한 기술" list={today} onPick={onPick} />
          <Section title="최근 본 기술" list={recent} onPick={onPick} />
          <Section title="입문 기술" list={core} onPick={onPick} />
        </VStack>
      )}
    </VStack>
  );
}
