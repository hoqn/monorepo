import type { CSSProperties, ComponentProps } from 'react';
import { Text } from '@astryxdesign/core/Text';
import type { TermHit, TermSegment } from '../lib/glance';
import { APP_TOKENS } from '../design-tokens';

/**
 * 용어가 섞인 글(기술 찾아보기 2차 3). 용어는 점선 밑줄 단추로, 누르면 풀이 시트(`onOpenTerm`).
 * 글 사이에 끼는 단추라 줄 높이를 바꾸지 않고 위아래 안쪽 여백으로 누르는 높이를 44px 가까이 넓힌다(바깥 여백으로 되돌려 줄은 그대로).
 * 이름은 보이는 낱말 그대로(「구즈시」)이고, 풀이 시트를 연다는 것은 aria-haspopup으로 알린다.
 */
const TERM: CSSProperties = {
  font: 'inherit',
  color: 'inherit',
  background: 'none',
  border: 0,
  margin: 0,
  paddingInline: 0,
  // (44px - 한 줄 높이) / 2: 글 크기가 달라도 누르는 높이가 44px
  paddingBlock: `calc((${APP_TOKENS.termHitHeight} - 1lh) / 2)`,
  marginBlock: `calc((1lh - ${APP_TOKENS.termHitHeight}) / 2)`,
  textDecorationLine: 'underline',
  textDecorationStyle: 'dotted',
  textUnderlineOffset: APP_TOKENS.termUnderlineOffset,
  cursor: 'pointer',
};

export default function TermText({
  segments,
  onOpenTerm,
  ...text
}: Omit<ComponentProps<typeof Text>, 'children'> & {
  segments: TermSegment[];
  onOpenTerm: (hit: TermHit) => void;
}) {
  return (
    <Text {...text}>
      <TermSegments segments={segments} onOpenTerm={onOpenTerm} />
    </Text>
  );
}

/** 글 상자 없이 조각만(이미 글 상자 안에 들어가는 자리, 예: `StepList`의 단계 글) */
export function TermSegments({ segments, onOpenTerm }: { segments: TermSegment[]; onOpenTerm: (hit: TermHit) => void }) {
  return (
    <>
      {segments.map((seg, i) =>
        typeof seg === 'string' ? (
          seg
        ) : (
          <button
            key={`${seg.term.id}-${i}`}
            type="button"
            style={TERM}
            aria-haspopup="dialog"
            data-term={seg.term.id}
            onClick={() => onOpenTerm(seg)}
          >
            {seg.shown}
          </button>
        ),
      )}
    </>
  );
}
