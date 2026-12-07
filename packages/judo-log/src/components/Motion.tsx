import { createContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * 들어오는 움직임 하나(5라운드). DOM을 직접 만지므로 `screens/`가 아니라 여기 둔다(설계 가정 A3).
 *
 * 왜 이렇게 만들었나
 * - Astryx `Collapsible`·`Banner`는 내용을 `display: none`으로 접었다 펴서 내용이 툭 나타난다. 높이를 애니메이션하면
 *   레이아웃이 매 프레임 다시 계산되므로, 대신 내용만 transform·opacity로 들인다(합성 단계에서만 돈다).
 * - 지속시간·이징은 Astryx 모션 토큰(`--duration-*`, `--ease-standard`)을 런타임에 읽는다. 값을 여기 박지 않는다.
 *   `--ease-standard`는 cubic-bezier(0.24, 1, 0.4, 1), 처음이 빠른 강한 ease-out이다.
 * - 나가는 쪽은 움직이지 않는다. 사용자가 떠나는 것은 바로 사라져도 된다(`astryx docs motion` Movement Principles).
 * - CSS 키프레임 대신 Web Animations API: 같은 요소에 새 움직임이 오면 앞의 것을 취소하고 지금 자리에서 다시 시작한다.
 *   입력은 막지 않는다(애니메이션 중에도 누를 수 있다).
 * - `prefers-reduced-motion: reduce`면 이동을 빼고 짧은 페이드만 남긴다(이해를 돕는 opacity 변화는 유지).
 *
 * 프리셋(값은 matbak 테마 = neutral 모션 토큰 기준, 2026-12 측정)
 * - `drop`: 접힌 칸이 펼쳐질 때·안전 카드가 열릴 때. 위에서 `--spacing-2`(8px) 내려오며 나타남,
 *   `--duration-fast`(125ms). 눌린 제목(위)에서 내용이 나오는 방향이다.
 * - `push`: 더 깊은 화면(기술 상세·기본기·용어). 오른쪽 `--spacing-4`(16px)에서 들어옴, `--duration-medium-min`(225ms).
 *   앞으로 간다는 방향이다. 뒤로 갈 때와 Dock으로 두 목적지를 오갈 때는 움직이지 않는다(하루 수십 번).
 * - `next`: 다음 복습 카드·답 드러내기. 오른쪽 `--spacing-3`(12px), `--duration-fast-max`(165ms).
 *   한 번에 15~30장을 넘기므로 push보다 짧고 작게. 흐름 안에서 다음 단계로 갈 때도 쓴다(디자인 라운드 6).
 * - `rise`: 흐름(정리·복습·계획 만들기)에 들어갈 때 내용. 아래 `--spacing-4`(16px)에서 올라옴, `--duration-medium-min`(225ms).
 *   흐름은 Dock(화면 아래)이나 카드에서 들어가는 한 겹 위의 일이라 아래에서 올라온다. 머리·행동 버튼은 움직이지 않는다
 *   (`FlowFrame`이 본문만 감싼다). 나갈 때는 움직이지 않는다.
 */
export type RevealPreset = 'drop' | 'push' | 'next' | 'rise';

/**
 * 흐름에 들어간 시각(`performance.now()`). `App`이 흐름 주소로 바뀌는 렌더에서 적고, `FlowFrame`이 처음 그려질 때
 * 이 값과 비교해 「흐름에 막 들어옴(rise)」과 「흐름 안 다음 단계(next)」를 가른다. 지연 로딩(Suspense) 대기 화면을
 * 거쳐도 들어온 직후면 rise로 본다.
 */
export const FlowEntryContext = createContext(0);

/** 흐름에 들어온 뒤 이 시간 안에 그려진 FlowFrame은 「들어옴」으로 본다(지연 로딩 대기 포함) */
export const FLOW_ENTRY_WINDOW_MS = 600;

interface RevealProps {
  preset: RevealPreset;
  /**
   * `mount`: 처음 그려질 때 한 번(바꿔 끼우려면 부모가 key를 바꾼다).
   * `show`: 접혀 있다가(높이 0) 보이게 될 때마다. Collapsible·Banner 내용에 쓴다.
   */
  when?: 'mount' | 'show';
  /** false면 아무것도 움직이지 않는다(같은 자리에 다른 화면을 끼울 때) */
  isEnabled?: boolean;
  children: ReactNode;
}

const PRESET: Record<RevealPreset, { axis: 'X' | 'Y'; distance: string; sign: 1 | -1; duration: string }> = {
  drop: { axis: 'Y', distance: '--spacing-2', sign: -1, duration: '--duration-fast' },
  push: { axis: 'X', distance: '--spacing-4', sign: 1, duration: '--duration-medium-min' },
  next: { axis: 'X', distance: '--spacing-3', sign: 1, duration: '--duration-fast-max' },
  rise: { axis: 'Y', distance: '--spacing-4', sign: 1, duration: '--duration-medium-min' },
};

/** 토큰 값을 읽는다. `175ms`·`0.175s`·`8px`을 숫자로. 못 읽으면 대체값. */
function readToken(el: Element, name: string, fallback: number): number {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (Number.isNaN(n)) return fallback;
  return raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n;
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 감싸는 상자 자체는 보이지 않는다. 블록 하나라 부모 Stack의 gap·폭 계산은 그대로다.
const BOX: CSSProperties = { minWidth: 0 };

export function Reveal({ preset, when = 'mount', isEnabled = true, children }: RevealProps) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const running = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const box = inner.current;
    const clip = outer.current;
    if (!isEnabled || box === null || clip === null || typeof box.animate !== 'function') return undefined;

    const play = () => {
      running.current?.cancel();
      const p = PRESET[preset];
      const reduced = prefersReducedMotion();
      const duration = reduced ? readToken(box, '--duration-fast-min', 130) : readToken(box, p.duration, 200);
      const easing = getComputedStyle(box).getPropertyValue('--ease-standard').trim() || 'ease-out';
      const offset = readToken(box, p.distance, 8) * p.sign;
      const from: Keyframe = reduced
        ? { opacity: 0 }
        : { opacity: 0, transform: `translate${p.axis}(${offset}px)` };
      const to: Keyframe = reduced ? { opacity: 1 } : { opacity: 1, transform: 'none' };
      // 옆에서 들어오는 동안 가로 스크롤이 생기지 않게 그동안만 자른다(포커스 링을 늘 자르지 않도록).
      // 세로(drop·rise)는 자르지 않는다: 자르면 맨 아래 줄이 움직이는 동안 반쯤 잘려 보였다(라운드 6 프레임 확인).
      const clipAxis = p.axis === 'X' ? 'overflowX' : null;
      if (clipAxis !== null && !reduced) clip.style[clipAxis] = 'clip';
      const animation = box.animate([from, to], { duration, easing });
      running.current = animation;
      const done = () => {
        if (running.current === animation) {
          if (clipAxis !== null) clip.style[clipAxis] = '';
          running.current = null;
        }
      };
      animation.addEventListener('finish', done);
      animation.addEventListener('cancel', done);
    };

    if (when === 'mount') {
      play();
      return () => running.current?.cancel();
    }

    // when === 'show': 높이 0 → 0보다 큼으로 바뀌는 순간(display: none이 풀릴 때)마다.
    // 처음부터 펼쳐져 있던 칸(가이드 「들어가는 법」)은 화면과 함께 나타나므로 따로 움직이지 않는다.
    let wasHidden = box.getBoundingClientRect().height === 0;
    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height ?? 0;
      if (height > 0 && wasHidden) play();
      wasHidden = height === 0;
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
      running.current?.cancel();
    };
  }, [preset, when, isEnabled]);

  return (
    <div ref={outer} style={BOX}>
      <div ref={inner} style={BOX}>
        {children}
      </div>
    </div>
  );
}
