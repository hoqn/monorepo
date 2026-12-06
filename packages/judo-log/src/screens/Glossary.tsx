import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { TERMS } from '../data/terms';
import { TERM_CATEGORY_LABEL, type TermCategory } from '../data/glossary-types';

const CATEGORIES = Object.keys(TERM_CATEGORY_LABEL) as TermCategory[];

interface GlossaryProps {
  onBack: () => void;
}

/** 용어. judo 사전 앱의 GlossaryPage를 옮겼다. 검색은 Dock의 기술 검색이 용어까지 찾는다. */
export default function Glossary({ onBack }: GlossaryProps) {
  const [category, setCategory] = useState<TermCategory | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const listed = TERMS.filter((t) => category === 'all' || t.category === category);

  return (
    <VStack gap={4}>
      <HStack>
        <Button label="기술" variant="ghost" size="lg" icon={<Icon icon="chevronLeft" />} onClick={onBack} />
      </HStack>

      <VStack gap={1}>
        <Heading level={1}>용어</Heading>
        <Text type="supporting">도장에서 자주 듣지만 낯선 말이에요. 누르면 자세한 설명이 나와요.</Text>
      </VStack>

      <TabList value={category} onChange={(v) => setCategory(v as TermCategory | 'all')} overflow="auto">
        <Tab value="all" label="전체" />
        {CATEGORIES.map((c) => (
          <Tab key={c} value={c} label={TERM_CATEGORY_LABEL[c]} />
        ))}
      </TabList>

      <List hasDividers>
        {listed.map((term) => {
          const isOpen = openId === term.id;
          const origin = [term.japanese, term.romaji].filter((v) => v !== undefined).join(' · ');
          return (
            <ListItem
              key={term.id}
              label={term.term}
              description={
                <VStack gap={1}>
                  {origin !== '' ? <Text type="supporting">{origin}</Text> : null}
                  <Text>{term.shortDefinition}</Text>
                  {isOpen ? <Text color="secondary">{term.longDefinition}</Text> : null}
                </VStack>
              }
              endContent={<Icon icon={isOpen ? 'chevronDown' : 'chevronRight'} />}
              onClick={() => setOpenId(isOpen ? null : term.id)}
            />
          );
        })}
      </List>
    </VStack>
  );
}
