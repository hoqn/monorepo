import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';

const FAMILY_FALLBACKS =
  '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/**
 * 매트밖 테마 = theme-neutral + 손잡이 두 개(3라운드 결정, HANDOFF 9장).
 *
 * 색·글꼴 정체성을 새로 입히는 테마가 아니다(8장 「커스텀 비주얼 아이덴티티」 반려는 그대로 유효).
 * Astryx 공식 확장 방식(`defineTheme({ extends })`)으로 neutral을 물려받고, 실제로 쓰기 불편했던
 * 두 곳만 고친다.
 *
 * 1. 본문 글자 14 → 15px. neutral은 데스크톱 밀도(14px) 기준이다. 흔들리는 지하철에서 한글 본문을
 *    읽는 앱이라 한 단계 키운다(설계 6-3이 「본문 14px는 지하철에서 작다」고 이미 적어 둔 문제).
 *    비율(1.2)과 글꼴은 neutral 그대로다. 버튼 높이(--size-element-*)는 건드리지 않는다(N1 결정).
 * 2. 눌리지 않은 ToggleButton에 테두리. neutral의 ToggleButton은 눌리기 전엔 배경도 테두리도 없어
 *    그냥 글자로 보인다. 빠른 기록의 기술 칩과 수련 요일이 「누를 수 있는 것」으로 안 보였다.
 *    눌린 상태는 주 버튼과 같은 accent로 채워 선택 여부가 한눈에 갈리게 한다.
 *
 * 5라운드(디자인 엔지니어링 다듬기)에 같은 방식으로 더한 것. 색·글꼴·버튼 높이는 그대로다. 이유는 HANDOFF 9장.
 * 3. 하단 안전 영역: Dock·흐름 행동 버튼(LayoutFooter)이 홈 인디케이터와 겹치지 않게. Layout 바깥 여백(--spacing-3)과
 *    안전 영역 중 큰 쪽만 남긴다(둘을 더하면 노치 없는 기기와 너무 달라진다).
 * 4. 시트 닫힘 이징: neutral은 닫을 때 ease-in(0.3, 0, 0.6, 0.6)이라 손을 뗀 뒤 한 박자 늦게 출발한다.
 *    열 때와 같은 --ease-standard(처음이 빠른 ease-out)로 맞춘다. 지속시간(300ms)은 그대로.
 * 5. 누르는 것의 글자가 길게 누르면 선택되지 않게(user-select), 두 번 탭 확대 판정을 기다리지 않게(touch-action).
 *    본문 글자는 그대로 선택된다.
 * 6. Collapsible 제목은 `all: unset`이라 눌림 표시가 없다. 누르는 동안 흐려지게(iOS 시스템 버튼과 같은 방식).
 * 7. 본문 스크롤이 끝에 닿아도 페이지 전체가 끌려가지 않게(overscroll-behavior: contain).
 *
 * 6라운드에 더한 것.
 * 8. 한글 줄바꿈을 어절 단위로(word-break: keep-all). 기본값은 음절마다 끊어서 큰 글자(계획 문장 display-3)가
 *    「벌/어지면」처럼 낱말 가운데서 갈라졌다. 긴 영문·ID는 overflow-wrap으로 넘치지 않게 끊는다.
 */
export const matbakTheme = defineTheme({
  name: 'matbak',
  extends: neutralTheme,
  typography: {
    scale: { base: 15, ratio: 1.2 },
    body: { family: 'Figtree', fallbacks: FAMILY_FALLBACKS },
    heading: { family: 'Figtree', fallbacks: FAMILY_FALLBACKS, weights: { 3: 'bold', 4: 'bold' } },
    code: { family: 'ui-monospace', fallbacks: '"SF Mono", Monaco, Consolas, monospace' },
  },
  components: {
    text: {
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word' },
    },
    heading: {
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word' },
    },
    'layout-footer': {
      base: {
        paddingBottom: 'max(0rem, calc(env(safe-area-inset-bottom, 0rem) - var(--spacing-3)))',
      },
    },
    'layout-content': {
      base: { overscrollBehaviorY: 'contain' },
    },
    'bottom-sheet': {
      base: { transitionTimingFunction: 'var(--ease-standard)' },
    },
    button: {
      base: { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' },
    },
    'segmented-control-item': {
      base: { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' },
    },
    tab: {
      base: { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' },
    },
    'collapsible-trigger': {
      base: {
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'manipulation',
        transitionProperty: 'opacity',
        transitionDuration: 'var(--duration-fast-min)',
        transitionTimingFunction: 'var(--ease-standard)',
      },
      ':active': { opacity: '0.6' },
    },
    'toggle-button': {
      base: {
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'manipulation',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--color-border-emphasized)',
      },
      'isPressed:true': {
        backgroundColor: 'var(--color-accent)',
        borderColor: 'var(--color-accent)',
        color: 'var(--color-on-accent)',
      },
    },
  },
});
