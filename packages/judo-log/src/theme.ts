import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';
import { APP_TOKENS, FONT_FAMILY, THEME_TOKENS } from './design-tokens';

/**
 * 매트밖 테마 = theme-neutral + 손잡이 두 개(3라운드 결정, HANDOFF 9장).
 *
 * 값(색·글자 크기·간격·모서리·그림자)은 모두 `src/design-tokens.ts`에 있다. 이 파일은 그 값을 어느 부품에 쓰는지만 정한다.
 *
 * 색·글꼴 정체성을 새로 입히는 테마가 아니다(8장 「커스텀 비주얼 아이덴티티」 반려는 그대로 유효).
 * Astryx 공식 확장 방식(`defineTheme({ extends })`)으로 neutral을 물려받고, 실제로 쓰기 불편했던
 * 두 곳만 고친다.
 *
 * 1. 본문 글자 14 → 15px. neutral은 데스크톱 밀도(14px) 기준이다. 흔들리는 지하철에서 한글 본문을
 *    읽는 앱이라 한 단계 키운다(설계 6-3이 「본문 14px는 지하철에서 작다」고 이미 적어 둔 문제).
 *    비율(1.2)과 글꼴은 neutral 그대로다. (버튼 높이는 3라운드엔 그대로 뒀다가 라운드 6에 9번으로 바꿨다.)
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
 *
 * 디자인 라운드 6(apple-design 점검)에 더한 것. 근거와 대안 비교는 `docs/design-round6.md`.
 * 9. 누르는 것의 높이 lg 36 → 44px(`--size-element-lg`). 흔들리는 지하철에서 한 손 엄지로 누른다. Apple HIG 44pt,
 *    WCAG 2.5.5. 화면 코드는 그대로 `size="lg"`이고, lg를 쓰는 버튼·칩·입력창·아이콘 버튼이 같이 커진다.
 *    rem이라 글자 크기 설정을 따라간다. (3라운드 N1 「Astryx 기본 높이」 결정을 사용자가 6라운드에 풀었다.)
 * 10. ToggleButton 누르는 순간 피드백. Button은 누르는 동안 scale(0.98) + 눌림 오버레이인데 ToggleButton은 손을 뗄 때까지
 *    아무 변화가 없었다(빠른 기록 칩·계획 칩·수련 요일). 값은 Astryx Button 것을 그대로 쓴다.
 * 11. 큰 글자 자간·행간. display-3(계획 문장 31px)은 행간 44px(1.42)·자간 0이라 두 줄이 따로 떨어져 보였다.
 *    큰 글자일수록 행간을 좁히고 자간을 줄인다(Apple 「The Details of UI Typography」). 한글이라 1.25로 넉넉히.
 *    제목(heading 1·2)은 자간만 조금. 본문은 그대로.
 */
export const matbakTheme = defineTheme({
  name: 'matbak',
  extends: neutralTheme,
  tokens: THEME_TOKENS,
  typography: {
    // 크기·행간은 THEME_TOKENS의 --font-size-*·--text-*가 정한다(명시 토큰이 scale에서 만든 값보다 앞선다)
    scale: { base: 15, ratio: 1.2 },
    body: { family: FONT_FAMILY.sans, fallbacks: FONT_FAMILY.sansFallbacks },
    heading: { family: FONT_FAMILY.sans, fallbacks: FONT_FAMILY.sansFallbacks, weights: { 3: 'bold', 4: 'bold' } },
    code: { family: FONT_FAMILY.code, fallbacks: FONT_FAMILY.codeFallbacks },
  },
  components: {
    text: {
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word' },
      'type:display-3': { lineHeight: APP_TOKENS.displayLeading, letterSpacing: APP_TOKENS.displayTracking },
    },
    heading: {
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word' },
      'type:display-3': { lineHeight: APP_TOKENS.displayLeading, letterSpacing: APP_TOKENS.displayTracking },
      'level:1': { letterSpacing: APP_TOKENS.headingTracking },
      'level:2': { letterSpacing: APP_TOKENS.headingTracking },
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
        // 누르는 높이 44px(스펙 7 완료 확인 10). 「출처 전체」처럼 글 한 줄짜리 머리도 줄 전체가 단추다
        minBlockSize: 'var(--size-element-lg)',
      },
      ':active': { opacity: APP_TOKENS.pressOpacity },
    },
    'toggle-button': {
      base: {
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'manipulation',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--color-border-emphasized)',
        transitionProperty: 'transform, background-color, border-color, color',
        transitionDuration: 'var(--duration-fast-min)',
        transitionTimingFunction: 'var(--ease-standard)',
      },
      ':active': {
        transform: APP_TOKENS.pressScale,
        backgroundImage: 'linear-gradient(var(--color-overlay-pressed), var(--color-overlay-pressed))',
      },
      'isPressed:true': {
        backgroundColor: 'var(--color-accent)',
        borderColor: 'var(--color-accent)',
        color: 'var(--color-on-accent)',
      },
    },
  },
});
