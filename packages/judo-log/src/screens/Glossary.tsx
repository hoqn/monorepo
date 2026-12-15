import { useEffect, useRef, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card } from '@astryxdesign/core/Card';
import { List } from '@astryxdesign/core/List';
import ListItem from '../components/ListItem';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { TERMS } from '../data/terms';
import { TERM_CATEGORY_LABEL, type TermCategory } from '../data/glossary-types';

const CATEGORIES = Object.keys(TERM_CATEGORY_LABEL) as TermCategory[];

/**
 * 용어. judo 사전 앱의 GlossaryPage를 옮겼다. 검색은 Dock의 기술 검색이 용어까지 찾는다.
 *
 * 4라운드: 분류 9개를 가로 TabList로 두면 375폭에서 오른쪽이 잘려 뒤쪽 분류가 안 보였다(3라운드 잔여).
 * 기술 화면처럼 분류마다 섹션(제목 + 개수)으로 묶어 한 번에 훑어 내려가게 바꿨다. 37개라 한 화면 스크롤로 충분하다.
 */
/** 용어 이름 16px 700(스펙 10 2-5) */
const TERM_NAME = { fontWeight: 'var(--font-weight-bold)' } as const;

/** 다음에 용어 화면을 열 때 펼쳐 보일 용어(기술 검색의 용어 결과, S씨 써 보기 1). 한 번 쓰면 지운다. 화면 상태일 뿐 저장하지 않는다 */
let focusNext: string | null = null;

/** 검색 결과에서 용어를 누르면: 용어 화면을 그 용어가 펼쳐진 채로, 그 줄이 보이게 연다 */
export function openTermNext(id: string): void {
  focusNext = id;
}

export default function Glossary() {
  const [focusId] = useState(() => {
    const id = focusNext;
    focusNext = null;
    return id;
  });
  const [openId, setOpenId] = useState<string | null>(focusId);
  const focusRef = useRef<HTMLLIElement>(null);
  // 화면을 옮기면 App이 본문을 맨 위로 올린다(useScreenScroll, 레이아웃 효과). 그 뒤 다음 프레임에 그 줄을 가운데로
  useEffect(() => {
    if (focusId === null) return undefined;
    const frame = requestAnimationFrame(() => focusRef.current?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [focusId]);

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>용어</Heading>
        <Text type="supporting">도장에서 자주 듣지만 낯선 말이에요. 누르면 자세한 설명이 나와요.</Text>
      </VStack>

      {CATEGORIES.map((category) => {
        const listed = TERMS.filter((t) => t.category === category);
        if (listed.length === 0) return null;
        return (
          <VStack key={category} gap={3}>
            <HStack hAlign="between" vAlign="center">
              {/* 묶음 제목은 위계 2(20px 700, 스펙 10 2-5) */}
              <Heading level={3}>{TERM_CATEGORY_LABEL[category]}</Heading>
              <Text type="supporting">{listed.length}개</Text>
            </HStack>
            <Card padding={0} elevation="low">
              <List hasDividers>
                {listed.map((term) => {
                  const isOpen = openId === term.id;
                  const origin = [term.japanese, term.romaji].filter((v) => v !== undefined).join(' · ');
                  return (
                    <ListItem
                      key={term.id}
                      ref={term.id === focusId ? focusRef : undefined}
                      data-term-id={term.id}
                      label={term.term}
                      labelStyle={TERM_NAME}
                      description={
                        <VStack gap={1}>
                          {origin !== '' ? <Text type="supporting">{origin}</Text> : null}
                          <Text type="supporting">{term.shortDefinition}</Text>
                          {isOpen ? <Text color="secondary">{term.longDefinition}</Text> : null}
                        </VStack>
                      }
                      endContent={<Icon icon={isOpen ? 'chevronDown' : 'chevronRight'} color="secondary" />}
                      onClick={() => setOpenId(isOpen ? null : term.id)}
                    />
                  );
                })}
              </List>
            </Card>
          </VStack>
        );
      })}
    </VStack>
  );
}
