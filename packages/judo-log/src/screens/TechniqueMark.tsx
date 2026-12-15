import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Icon } from '@astryxdesign/core/Icon';
import { Thumbnail } from '@astryxdesign/core/Thumbnail';
import type { Technique } from '../types';
import { CATEGORY_ICON } from '../components/CategoryIcons';
import { APP_TOKENS } from '../design-tokens';

/**
 * 기술 목록·상세 앞에 붙는 표식(3라운드).
 *
 * - `pictogram`(기본): 분류 8종 픽토그램. 메치기·굳히기 모두 남색 옅은 바탕 + 남색 아이콘(스펙 10 2-0의 6번, 구분은 아이콘이 한다). 오프라인에서도 같고 데이터를 쓰지 않는다.
 * - `thumbnail`: YouTube 정지 화면(`mqdefault`, 320×180 약 10~20KB). 비교용으로 남겨 둔 안이다(design-proposal 3라운드).
 */
export type MarkKind = 'pictogram' | 'thumbnail';

/** 표식 한 변. 버튼 lg 높이 + 간격 한 칸(약 마흔여덟 픽셀). 토큰으로만 정한다. */
const MARK_SIZE = APP_TOKENS.techniqueMark;
const MARK_SIZE_LARGE = APP_TOKENS.techniqueMarkLarge;
const MARK_SURFACE = { backgroundColor: 'var(--color-accent-muted)' } as const;

export default function TechniqueMark({
  tech,
  kind = 'pictogram',
  isLarge = false,
}: {
  tech: Technique;
  kind?: MarkKind;
  isLarge?: boolean;
}) {
  if (kind === 'thumbnail' && tech.videoId !== undefined) {
    return (
      <Thumbnail
        src={`https://i.ytimg.com/vi/${tech.videoId}/mqdefault.jpg`}
        alt={`${tech.ko} 시연 영상의 한 장면`}
      />
    );
  }
  const size = isLarge ? MARK_SIZE_LARGE : MARK_SIZE;
  return (
    <Card padding={0} width={size} height={size} style={MARK_SURFACE}>
      <Center height="100%">
        <Icon icon={CATEGORY_ICON[tech.category]} size="lg" color="accent" />
      </Center>
    </Card>
  );
}
