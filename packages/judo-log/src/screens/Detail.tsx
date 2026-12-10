import { Suspense, lazy, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Banner } from '@astryxdesign/core/Banner';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Token } from '@astryxdesign/core/Token';
import type { Technique, TechniqueNote } from '../types';
import { CATEGORY_LABEL, groupOf } from '../data/techniques';
import { GUIDE_SAFETY_LEVEL } from '../data/guide-index';
import { formatKoreanDate } from '../lib/date';
import VideoPlayer from '../components/VideoPlayer';
import TechniqueMark from './TechniqueMark';
import type { AskProps } from './Guide';

// 가이드 본문(원본 JSON 포함)은 가이드가 있는 기술을 열 때만 불러온다. 첫 화면 번들에서 뺀다.
const loadGuide = () => import('./Guide');
const GuideSafetyTop = lazy(() => loadGuide().then((m) => ({ default: m.GuideSafetyTop })));
const GuideSummary = lazy(() => loadGuide().then((m) => ({ default: m.GuideSummary })));
const GuideBody = lazy(() => loadGuide().then((m) => ({ default: m.GuideBody })));

/** 기술 목록이 떠 있을 때 미리 불러 두면 상세를 열 때 기다리지 않는다. */
export function preloadGuide(): void {
  void loadGuide();
}

interface DetailProps extends AskProps {
  tech: Technique;
  reps: number;
  notes: TechniqueNote[];
  autoplayVideo: boolean;
  onOpenTechnique: (id: string) => void;
}

/**
 * 기술 상세.
 *
 * 가이드가 있는 기술(16개): 이름 → [안전 high면 받는 쪽 단계] → 영상(자동 재생) → 요약 → [가이드 | 내 메모 | 이력].
 * 가이드가 없는 기술(33개): 이름 → 영상 → 설명 → [내 메모 | 표준 | 이력] (예전 그대로).
 *
 * 가이드가 있으면 「표준」 탭을 두지 않는다. `techniques.ts`의 짧은 표준 단계(9개 기술)와 출처가 달린 가이드 단계가
 * 같은 화면에 둘 다 있으면 무엇을 믿을지 헷갈린다. 표준 단계는 정리 화면과 「순서」 카드에서 그대로 쓴다.
 */
export default function Detail({
  tech,
  reps,
  notes,
  autoplayVideo,
  onOpenTechnique,
  isQueued,
  onToggleQuestion,
}: DetailProps) {
  const level = GUIDE_SAFETY_LEVEL[tech.id];
  const hasGuide = level !== undefined;
  const [tab, setTab] = useState(hasGuide ? '가이드' : '내 메모');
  const latest = notes[0];
  const isJointLock = tech.category === 'kansetsu-waza';
  const ask = { isQueued, onToggleQuestion };

  return (
    <VStack gap={5}>
      <HStack gap={3} vAlign="center">
        <TechniqueMark tech={tech} isLarge />
        <VStack gap={1}>
          <Heading level={1}>{tech.ko}</Heading>
          <Text type="supporting">
            {tech.kanji} · {tech.jp} · {tech.romaji}
          </Text>
        </VStack>
      </HStack>

      <HStack gap={2} wrap="wrap">
        <Token label={`${groupOf(tech.category)} · ${CATEGORY_LABEL[tech.category]}`} />
        {tech.aliases.length > 0 ? <Token label={`도장에선 「${tech.aliases[0]}」`} /> : null}
        {tech.isCore === true ? <Token label="입문 먼저" color="blue" /> : null}
        {reps > 0 ? <Token label={`연습 ${reps}회`} color="green" /> : null}
      </HStack>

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

      {/* 안전 high: 영상보다 위에 노란 머리 + 한 줄 요약(기획서 「새 기능 5」 안전 우선 표시). 누르면 받는 쪽 단계.
          자리표시는 접힌 카드 높이(버튼 높이의 2.5배쯤)와 맞춰, 가이드 덩어리가 늦게 와도 영상이 밀려 내려가지 않게 한다. */}
      {level === 'high' ? (
        <Suspense fallback={<Skeleton height="calc(var(--size-element-lg) * 2.5)" />}>
          <GuideSafetyTop tech={tech} />
        </Suspense>
      ) : null}

      {tech.nameNote !== undefined ? (
        <Banner status="info" collapsible={false} title="이름 확인이 필요해요" description={tech.nameNote} />
      ) : null}

      {tech.videoId !== undefined ? (
        <VideoPlayer videoId={tech.videoId} title={`${tech.ko} 시연 영상`} autoplay={autoplayVideo} />
      ) : null}

      {hasGuide ? (
        <Suspense fallback={tech.description !== undefined ? <Text>{tech.description}</Text> : null}>
          <GuideSummary tech={tech} />
        </Suspense>
      ) : tech.description !== undefined ? (
        <Text>{tech.description}</Text>
      ) : null}

      <TabList value={tab} onChange={setTab} layout="fill">
        {hasGuide ? <Tab value="가이드" label="가이드" /> : null}
        <Tab value="내 메모" label="내 메모" />
        {hasGuide ? null : <Tab value="표준" label="표준" />}
        <Tab value="이력" label="이력" />
      </TabList>

      {tab === '가이드' && hasGuide ? (
        <Suspense fallback={<Skeleton height="calc(var(--size-element-lg) * 4)" />}>
          <GuideBody tech={tech} onOpenTechnique={onOpenTechnique} {...ask} />
        </Suspense>
      ) : null}

      {tab === '내 메모' ? (
        latest === undefined ? (
          <Text color="secondary">아직 없어요. 도장에서 배우고 정리하면 내가 쓴 문장이 여기 남아요.</Text>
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
          <VStack gap={1}>
            <Text color="secondary">아직 확인된 설명이 없어요.</Text>
            <Text type="supporting">
              출처를 확인한 기술부터 가이드를 채우고 있어요. 그동안 사범님께 배운 대로 내 메모에 적으면 그게 카드가 돼요.
            </Text>
          </VStack>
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
          <VideoPlayer videoId={tech.escapeVideoId} title={`${tech.ko} 탈출법 영상`} autoplay={false} />
        </VStack>
      ) : null}
    </VStack>
  );
}
