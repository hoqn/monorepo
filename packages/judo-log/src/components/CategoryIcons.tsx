import type { ReactElement, SVGProps } from 'react';
import type { TechniqueCategory } from '../types';

/**
 * 기술 분류 8종의 단순 픽토그램(3라운드). 목록과 상세에서 「어떤 계열 기술인지」를 글을 읽기 전에
 * 알아보게 하는 표식이다. 동작을 설명하는 그림이 아니다(표준 설명을 지어내지 않는다는 원칙, HANDOFF 4장).
 *
 * 모두 24×24, 선 1.75, `currentColor`만 쓴다. 색은 감싸는 Astryx 컴포넌트(Icon color, Card variant)가 정한다.
 * Astryx의 이름 아이콘에 없는 모양이라 GearIcon처럼 SVG 컴포넌트로 `Icon icon={...}`에 넘긴다.
 */
type SvgProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: SvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** 손기술: 펼친 손 */
export function HandIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M11 11.5V5a1.5 1.5 0 0 1 3 0v6.5" />
      <path d="M14 11.5V6.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.7-2.3l-2.3-2.9a1.5 1.5 0 0 1 2.3-1.9L8 15.5" />
    </Base>
  );
}

/** 허리기술: 허리를 축으로 도는 화살표 */
export function HipIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M19.4 14.5A8 8 0 1 1 18 6.4" />
      <path d="M18.5 2.5v4h-4" />
      <circle cx="12" cy="12" r="2.5" />
    </Base>
  );
}

/** 발기술: 발과 쓸어내는 호 */
export function FootIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M8 3v9.5l-3.2 3.6A1.6 1.6 0 0 0 6 18.8h7.5a2 2 0 0 0 2-2v-.6L12 12.5V3" />
      <path d="M4 21.5h11" />
      <path d="M18.5 9.5a6 6 0 0 1 1 7.5" />
      <path d="M17.6 16.4l1.9.6.5-1.9" />
    </Base>
  );
}

/** 누워메치기 · 뒤: 뒤로 넘어가며 던지는 호 */
export function BackFallIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M3 20h18" />
      <path d="M17.5 16A7 7 0 0 0 6 9.5" />
      <path d="M5 5v5h5" />
    </Base>
  );
}

/** 누워메치기 · 옆: 옆으로 쓰러지며 던지는 호 */
export function SideFallIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M3 20h18" />
      <path d="M5 6.5c6 0 11 3.5 12.5 9" />
      <path d="M14.5 14.8l3 .9.9-3" />
    </Base>
  );
}

/** 누르기: 바닥에 눌러 두는 모양 */
export function PinIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M3 20h18" />
      <rect x="5" y="14" width="14" height="3.5" rx="1.75" />
      <path d="M12 3.5v7" />
      <path d="M9 7.5l3 3 3-3" />
    </Base>
  );
}

/** 조르기: 깃을 엇갈려 감는 고리 */
export function ChokeIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M7 4l9 8" />
      <path d="M17 4l-9 8" />
    </Base>
  );
}

/** 꺾기: 관절이 꺾이는 각 */
export function JointIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M3.5 18h8l5.5-9" />
      <circle cx="11.5" cy="18" r="1.5" />
      <path d="M17 4.5l2 3.5-3.5 2" />
    </Base>
  );
}

export const CATEGORY_ICON: Record<TechniqueCategory, (props: SvgProps) => ReactElement> = {
  'te-waza': HandIcon,
  'koshi-waza': HipIcon,
  'ashi-waza': FootIcon,
  'ma-sutemi-waza': BackFallIcon,
  'yoko-sutemi-waza': SideFallIcon,
  'osaekomi-waza': PinIcon,
  'shime-waza': ChokeIcon,
  'kansetsu-waza': JointIcon,
};
