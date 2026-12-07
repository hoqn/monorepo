import type { SVGProps } from 'react';

/**
 * 영상용 아이콘. Astryx 이름 아이콘에 재생·스피커가 없어서(`astryx docs icons`로 확인) GearIcon처럼
 * SVG 컴포넌트로 `Icon icon={...}`에 넘긴다. 모양은 Heroicons(MIT) outline.
 */
type SvgProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: SvgProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export function PlayIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
    </Base>
  );
}

export function SpeakerOffIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
    </Base>
  );
}

export function SpeakerOnIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
    </Base>
  );
}

export function PauseIcon(props: SvgProps) {
  return (
    <Base {...props}>
      <path d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
    </Base>
  );
}
