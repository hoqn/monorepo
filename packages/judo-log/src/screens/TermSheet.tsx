import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { Heading } from '@astryxdesign/core/Heading';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import type { TermHit } from '../lib/glance';

/**
 * 낱말 풀이 시트(스펙 7-2, `7-3` 그림). 제목 용어 이름 / (글의 낱말이 다르면) 「글에서는 「짓기」」 /
 * 한자·로마자 / 짧은 뜻(large) / 긴 뜻 / 「용어 전체 보기」. 뜻은 용어 데이터 그대로(어미만 해요체).
 */
export default function TermSheet({
  hit,
  onClose,
  onOpenGlossary,
}: {
  hit: TermHit | null;
  onClose: () => void;
  /** 없으면 「용어 전체 보기」를 두지 않는다(정리 흐름 안에서는 흐름을 떠나지 않게) */
  onOpenGlossary?: () => void;
}) {
  const term = hit?.term;
  return (
    <BottomSheet
      isOpen={hit !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={term?.term ?? '낱말 풀이'}
      height="hug"
      purpose="info"
    >
      {hit !== null && term !== undefined ? (
        <VStack gap={3} padding={4}>
          <VStack gap={1}>
            <Heading level={1}>{term.term}</Heading>
            {hit.shown !== term.term ? <Text type="supporting">글에서는 「{hit.shown}」</Text> : null}
            {term.japanese !== undefined ? (
              <Text type="supporting">{[term.japanese, term.romaji].filter((v) => v !== undefined).join(' · ')}</Text>
            ) : null}
          </VStack>
          <Text type="large">{term.shortDefinition}</Text>
          <Text color="secondary">{term.longDefinition}</Text>
          {onOpenGlossary !== undefined ? (
            <Button label="용어 전체 보기" variant="ghost" size="lg" width="100%" onClick={onOpenGlossary} />
          ) : null}
        </VStack>
      ) : null}
    </BottomSheet>
  );
}
