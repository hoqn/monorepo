import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import type { TermHit } from '../lib/glance';

/**
 * 한눈에 카드(스펙 7-2, `7-2` 그림). 영상 바로 아래에서 「이게 무슨 기술인지」를 한 줄로.
 * - 한 줄(`large`): 원문 어절만 뺀 것(`lib/glance.ts`)
 * - 핵심 감각: 가이드 `cue.phrase`가 있을 때만
 * - 낱말 풀이: 이 기술 글에 나오는 용어 칩 최대 4개. 누르면 풀이 시트
 */
export default function GlanceCard({
  line,
  cue,
  terms,
  onOpenTerm,
}: {
  line: string;
  cue?: string;
  terms: TermHit[];
  onOpenTerm: (hit: TermHit) => void;
}) {
  return (
    <Card padding={5} elevation="low">
      <VStack gap={3}>
        <Text type="large" textWrap="pretty">
          {line}
        </Text>
        {cue !== undefined ? (
          <VStack gap={1}>
            <Text type="supporting" weight="semibold">
              핵심 감각
            </Text>
            <Text weight="semibold">「{cue}」</Text>
          </VStack>
        ) : null}
        {terms.length > 0 ? (
          <VStack gap={2}>
            <Text type="supporting" weight="semibold">
              낱말 풀이
            </Text>
            <HStack gap={2} wrap="wrap">
              {terms.map((hit) => (
                <Button key={hit.term.id} label={hit.shown} variant="secondary" size="lg" onClick={() => onOpenTerm(hit)} />
              ))}
            </HStack>
          </VStack>
        ) : null}
      </VStack>
    </Card>
  );
}
