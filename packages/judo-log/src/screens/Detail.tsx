import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Token } from '@astryxdesign/core/Token';
import type { Technique, TechniqueNote } from '../types';
import { CATEGORY_LABEL, groupOf } from '../data/techniques';
import { formatKoreanDate } from '../lib/date';
import VideoPlayer from '../components/VideoPlayer';

interface DetailProps {
  tech: Technique;
  reps: number;
  notes: TechniqueNote[];
  onBack: () => void;
}

/** 기술 상세. 영상(눌러서 재생) → 이름 → 설명 → 내 메모 / 표준 / 이력. */
export default function Detail({ tech, reps, notes, onBack }: DetailProps) {
  const [tab, setTab] = useState('내 메모');
  const latest = notes[0];
  const isJointLock = tech.category === 'kansetsu-waza';

  return (
    <VStack gap={4}>
      <HStack>
        <Button label="기술" variant="ghost" size="lg" icon={<Icon icon="chevronLeft" />} onClick={onBack} />
      </HStack>

      {tech.videoId !== undefined ? <VideoPlayer videoId={tech.videoId} title={`${tech.ko} 시연 영상`} /> : null}

      {tech.isForbidden === true ? (
        <Banner
          status="warning"
          collapsible={false}
          title="현재 시합에서 금지된 기술이에요"
          description="눈으로만 익히고 따라 하지 마세요."
        />
      ) : isJointLock ? (
        <Banner
          status="warning"
          collapsible={false}
          title="관절을 다치기 쉬운 기술이에요"
          description="반드시 지도자의 지도 아래에서만 연습하세요."
        />
      ) : null}

      {/* 한국어 → 한자 → 일본어 발음 → 로마자 순. 일본어는 보조 표기다. */}
      <VStack gap={1}>
        <Heading level={1}>{tech.ko}</Heading>
        <Text type="supporting">
          {tech.kanji} · {tech.jp} · {tech.romaji}
        </Text>
        <Text type="supporting">
          {groupOf(tech.category)} · {CATEGORY_LABEL[tech.category]}
          {tech.aliases.length > 0 ? ` · 도장에선 「${tech.aliases[0]}」` : ''}
        </Text>
      </VStack>

      {tech.nameNote !== undefined ? (
        <Banner status="info" collapsible={false} title="이름 확인이 필요해요" description={tech.nameNote} />
      ) : null}

      {reps > 0 ? (
        <HStack gap={2} wrap="wrap">
          <Token label={`연습 ${reps}회`} />
        </HStack>
      ) : null}

      {tech.description !== undefined ? <Text>{tech.description}</Text> : null}

      <TabList value={tab} onChange={setTab} layout="fill">
        <Tab value="내 메모" label="내 메모" />
        <Tab value="표준" label="표준" />
        <Tab value="이력" label="이력" />
      </TabList>

      {tab === '내 메모' ? (
        latest === undefined ? (
          <Text color="secondary">아직 없어요</Text>
        ) : (
          <VStack gap={1}>
            <Text>{latest.memo}</Text>
            <Text type="supporting">{formatKoreanDate(latest.date)}에 쓴 거예요</Text>
          </VStack>
        )
      ) : null}

      {tab === '표준' ? (
        tech.steps.length > 0 ? (
          <VStack gap={4}>
            <List listStyle="decimal" density="compact">
              {tech.steps.map((step) => (
                <ListItem key={step} label={step} />
              ))}
            </List>
            <List hasDividers header={<Text type="label">자주 하는 실수</Text>}>
              {tech.mistakes.map((mistake) => (
                <ListItem key={mistake} label={mistake} />
              ))}
            </List>
          </VStack>
        ) : (
          // 표준 설명은 공신력 있는 출처 기반으로만 싣는다. 없으면 없다고 말한다.
          <Text color="secondary">아직 표준 설명이 없어요. 사범님께 배운 대로 내 메모에 적으면 그게 카드가 돼요.</Text>
        )
      ) : null}

      {/* 3개월 전 메모와 지금 메모를 나란히 보면 성장이 체감된다 — 재방문 이유 */}
      {tab === '이력' ? (
        <List hasDividers>
          {notes.length > 0 ? (
            notes.map((note) => (
              <ListItem key={`${note.date}-${note.memo}`} label={note.memo} description={formatKoreanDate(note.date)} />
            ))
          ) : (
            <ListItem label="아직 없어요" isDisabled />
          )}
        </List>
      ) : null}

      {tech.escapeVideoId !== undefined ? (
        <VStack gap={2}>
          <Heading level={2}>이 누르기에서 빠져나오려면</Heading>
          <Text type="supporting">눌린 쪽에서 어떻게 빠져나오는지 보여 주는 영상이에요.</Text>
          <VideoPlayer videoId={tech.escapeVideoId} title={`${tech.ko} 탈출법 영상`} />
        </VStack>
      ) : null}
    </VStack>
  );
}
