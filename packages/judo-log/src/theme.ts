import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral';
import { APP_TOKENS, FONT_FAMILY, THEME_TOKENS } from './design-tokens';

/** 동작 줄이기 설정이면 카드·목록 줄은 눌릴 때 줄지 않고 덮개만(스펙 10 1-6). 테마는 미디어 쿼리를 못 받아 불러올 때 한 번 본다 */
const PREFERS_REDUCED_MOTION =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIST_PRESS_TRANSFORM = PREFERS_REDUCED_MOTION ? 'none' : APP_TOKENS.pressScale;

/**
 * 매트밖 테마 = theme-neutral + 손잡이 두 개(3라운드 결정, HANDOFF 9장).
 *
 * 값(색·글자 크기·간격·모서리·그림자)은 모두 `src/design-tokens.ts`에 있다. 이 파일은 그 값을 어느 부품에 쓰는지만 정한다.
 *
 * 2026-12-15 Z씨(PO) 결정으로 색·모서리·그림자 정체성을 입힌다(스펙 10). 컴포넌트를 새로 만들거나 Astryx 스타일을 덮어쓰는
 * CSS 파일은 여전히 만들지 않는다. 아래 1~11은 그 전부터 있던 손잡이, 12~는 스펙 10에서 더한 것.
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
    scale: { base: 16, ratio: 1.25 },
    body: { family: FONT_FAMILY.sans, fallbacks: FONT_FAMILY.sansFallbacks },
    heading: { family: FONT_FAMILY.sans, fallbacks: FONT_FAMILY.sansFallbacks, weights: { 3: 'bold', 4: 'bold' } },
    code: { family: FONT_FAMILY.code, fallbacks: FONT_FAMILY.codeFallbacks },
  },
  components: {
    text: {
      // 짧은 안내 글이 한 낱말만 다음 줄로 넘어가지 않게(2차 손질 6). 제목은 아래 heading에서 balance
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word', textWrap: 'pretty' },
      'type:display-3': { lineHeight: APP_TOKENS.displayLeading, letterSpacing: APP_TOKENS.displayTracking },
    },
    heading: {
      base: { wordBreak: 'keep-all', overflowWrap: 'break-word', textWrap: 'balance' },
      'type:display-3': { lineHeight: APP_TOKENS.displayLeading, letterSpacing: APP_TOKENS.displayTracking },
      'level:1': { lineHeight: APP_TOKENS.displayLeading, letterSpacing: APP_TOKENS.displayTracking },
      'level:2': { letterSpacing: APP_TOKENS.headingTracking },
      'level:3': { letterSpacing: APP_TOKENS.headingTracking },
    },
    // 12. 위 바: 화면과 같은 미색, 아래 줄 없음. 아래 바(Dock): 유도복 흰색 + 위 줄 하나(스펙 10 2-1)
    'app-shell': {
      base: { backgroundColor: 'var(--color-background-body)' },
    },
    'layout-header': {
      base: { borderBottomColor: 'transparent' },
    },
    'app-shell-header': {
      base: { backgroundColor: 'var(--color-background-body)', borderBottomColor: 'transparent', boxShadow: 'none' },
    },
    'top-nav': {
      base: { backgroundColor: 'var(--color-background-body)', borderBottomColor: 'transparent', boxShadow: 'none' },
    },
    // 13. 카드: 테두리 없이 그림자 하나(어두움은 --shadow-low가 1px 줄). 2-0의 1번
    card: {
      'variant:default': { borderColor: 'transparent' },
    },
    'clickable-card': {
      'variant:default': { borderColor: 'transparent' },
    },
    // 14. 목록 줄 누르는 동안: 살짝 줄고 남색 덮개(1-6). 줄이기 설정이면 덮개만
    'list-item': {
      base: {
        transitionProperty: 'transform',
        transitionDuration: 'var(--duration-fast-min)',
        transitionTimingFunction: 'var(--ease-standard)',
      },
      ':active': {
        transform: LIST_PRESS_TRANSFORM,
        backgroundImage: 'linear-gradient(var(--color-overlay-pressed), var(--color-overlay-pressed))',
      },
    },
    // 15. 토큰은 한 색: 남색 옅은 바탕 + 남색 글자. 붉은 것은 「시합 금지」(color="red")만(2-0의 3·4번)
    token: {
      'color:default': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:gray': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:blue': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:green': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:teal': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:purple': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
      'color:red': { backgroundColor: 'var(--color-background-red)', color: APP_TOKENS.onPoint },
      // 「조심해서 봐요」(하지 말 것, 사범님 확인 전, 상대가 이어 거는 기술): 새 색 없이 회갈 테두리(스펙 11 1-3)
      'color:orange': {
        backgroundColor: 'transparent',
        color: 'var(--color-text-primary)',
        boxShadow: 'inset 0 0 0 var(--border-width) var(--color-border-emphasized)',
      },
    },
    // 22. 적는 칸(TextArea): 미색 위 흰 종이, 강조 테두리, 모서리 12, 본문 행간(스펙 11 2-1·2-3·2-4)
    'text-area': {
      base: {
        backgroundColor: 'var(--color-background-card)',
        borderColor: 'var(--color-border-emphasized)',
        borderRadius: 'var(--radius-element)',
      },
    },
    'text-area-control': {
      base: { lineHeight: 'var(--text-body-leading)' },
    },
    // 18. 진행 막대: 채움 남색, 바탕 나누는 줄 색(스펙 11 1-2). neutral이 채움 요소에서 --color-accent를 파랑(#0074e2)으로
    //     다시 정해서, 같은 남색인 --color-icon-accent로 칠한다
    'progress-bar-track': {
      base: { backgroundColor: 'var(--color-border)' },
    },
    'progress-bar-fill': {
      base: { backgroundColor: 'var(--color-icon-accent)' },
      'variant:accent': { backgroundColor: 'var(--color-icon-accent)' },
    },
    // 19. 안내 상자(info)는 옅은 남색. 경고(warning)는 안전 문구라 노랑 그대로(스펙 11 1-4)
    banner: {
      'status:info': { backgroundColor: 'var(--color-accent-muted)', color: 'var(--color-text-accent)' },
    },
    'banner-icon': {
      'status:info': { color: 'var(--color-icon-accent)' },
    },
    // 17. 영상 막대 손잡이: 영상이 나오기 전(누를 수 없을 때)도 남색. Astryx 기본은 --color-background-muted라
    //     미색 바탕에서 거의 안 보였다. 누를 수 없을 때 Astryx가 막대 줄을 반투명(0.5)으로 흐리는 것은 그대로 둔다
    //     (테마 손잡이가 없는 안쪽 상자). 지나온 막대는 원래 accent(남색)
    //     스펙 13 4: 재생 전(누를 수 없을 때)에는 손잡이를 감춘다. 왼쪽 끝 회색 원이 고장 난 단추처럼 보였다. 옅은 막대 줄만 남는다.
    //     덮개가 걷혀 누를 수 있게 되면 짧게 나타난다(줄이기 설정이면 바로). Astryx 손잡이 전환(배경·그림자)은 그대로 둔다
    'slider-thumb': {
      base: {
        transitionProperty: 'background-color, box-shadow, opacity',
        transitionDuration: PREFERS_REDUCED_MOTION ? '0s' : 'var(--duration-fast-min)',
        transitionTimingFunction: 'var(--ease-standard)',
      },
      'disabled:disabled': { backgroundColor: 'var(--color-accent)', opacity: '0' },
    },
    'layout-footer': {
      base: {
        paddingBottom: 'max(0rem, calc(env(safe-area-inset-bottom, 0rem) - var(--spacing-3)))',
        // card = 시트 밖 surface와 같은 흰색. 시트 안(20번)에서도 흰 행동 줄로 남는다
        backgroundColor: 'var(--color-background-card)',
      },
    },
    // 23. Layout 바탕은 흰색(surface)이라 빠른 기록 시트·흐름 화면 안이 흰 종이로 보였다. 화면·시트와 같은 미색(스펙 11 1-1·1-2).
    //     아래 행동 줄(layout-footer)은 위에서 흰색으로 따로 칠한다
    layout: {
      base: { backgroundColor: 'var(--color-background-body)' },
    },
    // 25. 저장 알림(토스트): 검은 상자 대신 남색 바탕 미색 글자, 모서리 12. 한 글자만 다음 줄로 넘어가지 않게 balance(S씨 써 보기 4).
    //     Astryx는 바탕 밝기를 재서 안쪽 단추(닫기·되돌리기) 색을 정하므로 남색 위에서도 읽힌다
    toast: {
      base: {
        backgroundColor: 'var(--color-accent)',
        color: 'var(--color-on-accent)',
        borderRadius: 'var(--radius-element)',
        // 8번과 같은 어절 단위 줄바꿈(토스트는 Text가 아니라 테마 8번이 닿지 않는다. 없으면 「출/퇴근길」로 갈라졌다)
        wordBreak: 'keep-all',
        overflowWrap: 'break-word',
        textWrap: 'balance',
      },
    },
    'layout-content': {
      base: { overscrollBehaviorY: 'contain' },
    },
    'bottom-sheet': {
      // 20. 시트 바탕도 화면과 같은 미색: 시트 안 흰 카드가 보이게(스펙 11 1-1). 시트 안쪽 본문 상자는 테마 손잡이 없이
      //     --color-background-surface로 칠해서, 시트 안에서만 그 변수를 미색으로 바꾼다. 같은 변수를 쓰는 입력칸·스위치 손잡이는
      //     아래 24번에서 흰색(card, 시트 밖 surface와 같은 값)으로 되돌린다
      base: {
        transitionTimingFunction: 'var(--ease-standard)',
        backgroundColor: 'var(--color-background-body)',
        '--color-background-surface': 'var(--color-background-body)',
      },
    },
    // 24. 시트 안에서도 입력칸·스위치 손잡이는 흰 종이(20번의 변수 바꿈을 되돌림). 시트 밖에서는 card = surface라 그대로다
    'text-input': {
      base: { '--color-background-surface': 'var(--color-background-card)' },
    },
    'date-input': {
      base: { '--color-background-surface': 'var(--color-background-card)' },
    },
    'file-input': {
      base: { '--color-background-surface': 'var(--color-background-card)' },
    },
    'switch-thumb': {
      base: { '--color-background-surface': 'var(--color-background-card)' },
    },
    button: {
      base: { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' },
      // 16. 보조 단추는 미색 위 흰 단추(카드 바탕 + 나누는 줄 테두리). Dock 반대편 단추, 영상 도구, 낱말 풀이 칩(2-1·2-4)
      'variant:secondary': {
        backgroundColor: 'var(--color-background-card)',
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--color-border)',
      },
    },
    'segmented-control-item': {
      base: { userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'manipulation' },
      // 21. 누르는 칸 40 → 44px. Astryx lg는 틀(44) 안에서 4px 줄인 높이라 칸이 작았다. 틀은 48px가 된다(스펙 11 3-1)
      // 스펙 13-2. 320에서 칸 폭 70px에 「내 기술」이 「내 기…」로 잘렸다. 좌우 안쪽 여백 12 → 8px(스펙 13 2)
      'size:lg': { height: 'var(--size-element-lg)', paddingInline: 'var(--spacing-2)' },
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
