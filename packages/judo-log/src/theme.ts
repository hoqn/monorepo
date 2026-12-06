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
    'toggle-button': {
      base: {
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
