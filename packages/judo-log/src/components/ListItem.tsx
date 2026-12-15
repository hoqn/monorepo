import type { CSSProperties, ComponentProps, ReactNode } from 'react';
import { ListItem as AstryxListItem } from '@astryxdesign/core/List';

/**
 * 목록 줄. Astryx `ListItem`은 글(문자열) 이름·설명을 한 줄로 자르고 말줄임을 붙인다. 이 앱의 목록 줄은 읽어야 하는 글이라
 * (기초 순서 설명, 이번 주 할 일 설명, 메모 이력 등) 같은 글꼴·색 그대로 줄바꿈하게 감싸 넘긴다(Z씨 결정: 본문 말줄임 없애기).
 * 글이 아닌 것(직접 만든 ReactNode)은 그대로 넘긴다. 단추·칩·탭·토큰은 이 컴포넌트를 쓰지 않아 그대로 한 줄이다.
 */
type Props = Omit<ComponentProps<typeof AstryxListItem>, 'label' | 'description'> & {
  label: string;
  description?: ReactNode;
  /** 이름 글자 모양(기술 카드의 18px 700 남색 이름 등). 토큰 값으로만 준다 */
  labelStyle?: CSSProperties;
};

/** 테마 8번(theme.ts)과 같은 한글 줄바꿈: 어절 단위, 긴 영문·ID는 넘치지 않게 끊는다. 테마는 Text·Heading에만 걸려 목록 줄에는 여기서 */
const WRAP: CSSProperties = { wordBreak: 'keep-all', overflowWrap: 'break-word' };

const wrap = (value: ReactNode) => (typeof value === 'string' ? <span style={WRAP}>{value}</span> : value);

export default function ListItem({ label, description, labelStyle, ...rest }: Props) {
  const name = labelStyle === undefined ? wrap(label) : <span style={{ ...WRAP, ...labelStyle }}>{label}</span>;
  return <AstryxListItem {...rest} label={name} description={wrap(description)} />;
}
