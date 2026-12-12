import { Children, type ReactNode } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible';
import { Divider } from '@astryxdesign/core/Divider';
import { Token } from '@astryxdesign/core/Token';
import type { DefenseKind } from '../data/defense-types';
import { DEFENSE_FILE, defenseFor, defenseSources } from '../data/defense-guides';
import { createGlosser } from '../lib/term-gloss';
import { Reveal } from '../components/Motion';
import SourceLinks from './SourceLinks';

const KIND: Record<DefenseKind, { label: string; color: 'blue' | 'orange' | 'gray' }> = {
  evade: { label: '피하기', color: 'blue' },
  block: { label: '막기', color: 'blue' },
  posture: { label: '자세', color: 'gray' },
  avoid: { label: '하지 말 것', color: 'orange' },
};

/** 거는 쪽 설명을 뒤집어 읽은 것에 늘 붙는 표시 */
export function UnconfirmedToken() {
  return <Token label="사범님 확인 전" color="orange" size="sm" />;
}

function Source({ ids }: { ids: string[] }) {
  return <SourceLinks sources={defenseSources(ids)} />;
}

function Items({ children }: { children: ReactNode }) {
  return (
    <VStack gap={3}>
      {Children.toArray(children).map((child, i) => (
        <VStack key={i} gap={3}>
          {i > 0 ? <Divider /> : null}
          {child}
        </VStack>
      ))}
    </VStack>
  );
}

const EMPTY = <Text color="secondary">아직 확인된 자료가 없어요</Text>;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Collapsible value={title} trigger={<Text type="label">{title}</Text>}>
      <Reveal preset="drop" when="show">
        {children}
      </Reveal>
    </Collapsible>
  );
}

/**
 * 「상대가 공격해 올 때」 칸 아래의 근거(막는 법 자료). 전부 접혀 있고, 고르는 칩이 먼저다.
 * 문장은 원본(`docs/content/defense-guides.json`) 그대로다. 없는 칸은 숨기지 않고 비었다고 말한다.
 *
 * 되치기 칸은 **내가** 거는 기술이다. 기술 상세의 「되치기」(상대가 내 기술을 되치는 것)와 방향이 반대라 제목에 적는다.
 */
export default function DefenseNotes({ techniqueId }: { techniqueId: string }) {
  const guide = defenseFor(techniqueId);
  const gloss = createGlosser();

  return (
    <VStack gap={2}>
      <CollapsibleGroup type="multiple" hasDividers density="spacious" defaultValue={[]}>
        {guide !== undefined ? (
          <>
            <Section title="알아채는 신호">
              <Items>
                {guide.signals.map((s) => (
                  <VStack key={s.signal} gap={1}>
                    {s.basis === 'mirrored' ? (
                      <HStack>
                        <UnconfirmedToken />
                      </HStack>
                    ) : null}
                    <Text weight="bold">{gloss(s.signal)}</Text>
                    <Text>{gloss(s.detail)}</Text>
                    <Source ids={s.sourceIds} />
                  </VStack>
                ))}
              </Items>
            </Section>
            <Section title="막는 법 · 피하는 법">
              <Items>
                {guide.defenses.map((d) => (
                  <VStack key={d.how} gap={1}>
                    <HStack>
                      <Token label={KIND[d.kind].label} color={KIND[d.kind].color} size="sm" />
                    </HStack>
                    <Text>{gloss(d.how)}</Text>
                    {d.caution !== null ? <Text color="secondary">주의 · {gloss(d.caution)}</Text> : null}
                    <Source ids={d.sourceIds} />
                  </VStack>
                ))}
                {guide.followUpsAgainstMe.map((f) => (
                  <VStack key={f.name} gap={1}>
                    <HStack>
                      <Token label="상대가 이어 거는 기술" color="orange" size="sm" />
                    </HStack>
                    <Text weight="bold">{f.name}</Text>
                    <Text>{gloss(f.note)}</Text>
                    <Source ids={f.sourceIds} />
                  </VStack>
                ))}
              </Items>
            </Section>
            <Section title="낙법으로 받을 때 · 안전">
              <VStack gap={3}>
                {[
                  { title: '이럴 땐 막지 말고 낙법', items: guide.safety.ukemiWhen },
                  { title: '입문자는 여기까지', items: guide.safety.beginnerLimits },
                  { title: '다치는 경우', items: guide.safety.injuryPatterns },
                ].map(({ title, items }) => (
                  <VStack key={title} gap={1}>
                    <Text weight="bold">{title}</Text>
                    {items.map((item) => (
                      <Text key={item}>{gloss(item)}</Text>
                    ))}
                  </VStack>
                ))}
                <Source ids={guide.safety.sourceIds} />
              </VStack>
            </Section>
            <Section title="피한 뒤 내가 거는 되치기">
              {guide.counters.length === 0 ? (
                EMPTY
              ) : (
                <Items>
                  {guide.counters.map((c) => (
                    <VStack key={c.name} gap={1}>
                      <Text weight="bold">{c.name}</Text>
                      <Text>{gloss(c.how)}</Text>
                      <Source ids={c.sourceIds} />
                    </VStack>
                  ))}
                </Items>
              )}
            </Section>
          </>
        ) : null}
        <Section title="어떤 기술이든, 막을 때 원칙">
          <Items>
            {DEFENSE_FILE.common.map((c) => (
              <VStack key={c.id} gap={1}>
                <Text weight="bold">{c.topic}</Text>
                <Text>{gloss(c.rule)}</Text>
                <Source ids={c.sourceIds} />
              </VStack>
            ))}
          </Items>
        </Section>
      </CollapsibleGroup>
      {guide !== undefined ? (
        <Text type="supporting">공개 자료에서 옮긴 내용이고, 오른쪽 맞잡기끼리 기준이에요</Text>
      ) : null}
    </VStack>
  );
}
