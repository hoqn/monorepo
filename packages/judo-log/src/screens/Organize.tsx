import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { Card as XCard } from '@astryxdesign/core/Card';
import { List, ListItem } from '@astryxdesign/core/List';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import type { Session, Technique } from '../types';
import FlowFrame from './FlowFrame';
import { byId, searchTechniques } from '../data/techniques';
import type { OrganizeEntry } from '../lib/use-app-state';
import { formatKoreanDate } from '../lib/date';
import { Reveal } from '../components/Motion';

interface OrganizeProps {
  session: Session;
  onMatchUnknown: (noteIndex: number, techniqueId: string) => void;
  onDone: (entries: OrganizeEntry[]) => void;
  onExit: () => void;
}

/**
 * 이름을 몰라 자유 텍스트로 남긴 기록을 실제 기술과 맞추는 단계.
 * 정리 화면 앞에 두는 이유는, 여기서 맞춰야 그 기술도 이번 정리 대상에 들어오기 때문이다.
 */
function UnknownMatcher({ note, onMatch }: { note: string; onMatch: (techniqueId: string) => void }) {
  const [query, setQuery] = useState('');
  const hits = searchTechniques(query).slice(0, 5);

  return (
    <XCard variant="muted">
      <VStack gap={3}>
        <VStack gap={1}>
          <Text type="supporting">이름 없이 적어 둔 것</Text>
          <Text>{note}</Text>
        </VStack>
        <TextInput
          label="무슨 기술이었어요?"
          placeholder="밭다리 · 오소토 · osoto"
          size="lg"
          value={query}
          onChange={(value) => setQuery(value)}
          width="100%"
        />
        {hits.length > 0 ? (
          <List hasDividers density="compact">
            {hits.map((tech) => (
              <ListItem key={tech.id} label={tech.ko} description={tech.jp} onClick={() => onMatch(tech.id)} />
            ))}
          </List>
        ) : null}
      </VStack>
    </XCard>
  );
}

export default function Organize({ session, onMatchUnknown, onDone, onExit }: OrganizeProps) {
  const [index, setIndex] = useState(0);
  const [memo, setMemo] = useState('');
  // 표준 설명은 기본으로 접혀 있다. 먼저 보여주면 베껴 쓰고 끝나서 인출 연습이 사라진다.
  // 이 기본값을 true로 바꾸지 말 것.
  const [isStandardOpen, setIsStandardOpen] = useState(false);
  const [collected, setCollected] = useState<OrganizeEntry[]>([]);

  const techniqueIds = session.techniqueIds;
  const tech: Technique | undefined = byId(techniqueIds[index] ?? '');

  if (session.unknownNotes.length > 0) {
    return (
      <FlowFrame onExit={onExit} status={formatKoreanDate(session.date)}>
        <VStack gap={5}>
          <VStack gap={1}>
            <Heading level={1}>먼저 이름부터 맞춰요</Heading>
            <Text color="secondary">이름 없이 적어 둔 게 {session.unknownNotes.length}개 있어요. 찾아서 누르면 맞춰져요.</Text>
          </VStack>
          {session.unknownNotes.map((note, i) => (
            <UnknownMatcher key={note} note={note} onMatch={(id) => onMatchUnknown(i, id)} />
          ))}
        </VStack>
      </FlowFrame>
    );
  }

  if (tech === undefined) {
    return (
      <FlowFrame
        onExit={onExit}
        actions={<Button label="이번 주로" variant="primary" size="lg" width="100%" onClick={onExit} />}
      >
        <EmptyState title="정리할 기술이 없어요" />
      </FlowFrame>
    );
  }

  const isLast = index === techniqueIds.length - 1;
  const hasStandard = tech.steps.length > 0 || tech.description !== undefined;

  const advance = () => {
    const all = [...collected, { techniqueId: tech.id, memo: memo.trim() }];
    if (isLast) {
      onDone(all);
      return;
    }
    setCollected(all);
    setIndex(index + 1);
    setMemo('');
    setIsStandardOpen(false);
  };

  return (
    <FlowFrame
      onExit={onExit}
      status={`정리 ${index + 1} / ${techniqueIds.length}`}
      progress={{ value: index + 1, max: techniqueIds.length, label: '정리 진행' }}
      actions={
        <Button
          label={isLast ? '정리 끝내기' : '다음 기술'}
          variant="primary"
          size="lg"
          width="100%"
          isDisabled={memo.trim() === ''}
          onClick={advance}
        />
      }
    >
      <VStack gap={5}>
        {/* 정리 화면은 여유가 있어서, 일본어 병기를 자연스럽게 눈에 익히는 몇 안 되는 자리다 */}
        <VStack gap={1}>
          <Text type="supporting">{formatKoreanDate(session.date)}에 배운 기술</Text>
          <Heading level={1}>{tech.ko}</Heading>
          <Text type="supporting">
            {tech.kanji} · {tech.jp}
          </Text>
        </VStack>

        <TextArea
          label="기억나는 대로 적어 봐요"
          description="어떻게 잡고, 어디로 밀고, 발은 어디에. 여기 쓴 문장이 그대로 복습 카드가 돼요."
          placeholder="예: 깃을 당기면서 오른발을 깊게 디뎠어요"
          value={memo}
          onChange={(value) => setMemo(value)}
          rows={6}
          width="100%"
        />

        {/* 표준 설명은 기본으로 접혀 있다. 먼저 보여주면 베껴 쓰고 끝나서 인출 연습이 사라진다.
              Collapsible의 기본값은 열림이라 isOpen을 직접 쥔다. isStandardOpen 기본값을 true로 바꾸지 말 것. */}
        {hasStandard ? (
          <Collapsible
            isOpen={isStandardOpen}
            onOpenChange={setIsStandardOpen}
            trigger={<Text type="label">{isStandardOpen ? '표준 설명 접기' : '다 적었으면 표준 설명과 맞춰 보기'}</Text>}
          >
            <Reveal preset="drop" when="show">
              <XCard variant="muted">
                <VStack gap={3}>
                  {tech.steps.length > 0 ? (
                    <List listStyle="decimal" density="compact">
                      {tech.steps.map((step) => (
                        <ListItem key={step} label={step} />
                      ))}
                    </List>
                  ) : null}
                  {tech.mistakes.length > 0 ? (
                    <>
                      <Divider />
                      <VStack gap={1}>
                        <Text type="supporting">자주 하는 실수</Text>
                        <Text size="sm">{tech.mistakes.join(' · ')}</Text>
                      </VStack>
                    </>
                  ) : null}
                  {tech.description !== undefined ? <Text size="sm">{tech.description}</Text> : null}
                </VStack>
              </XCard>
            </Reveal>
          </Collapsible>
        ) : (
          <Text type="supporting">아직 표준 설명이 없어요. 사범님께 배운 대로 적으면 그게 카드가 돼요.</Text>
        )}
      </VStack>
    </FlowFrame>
  );
}
