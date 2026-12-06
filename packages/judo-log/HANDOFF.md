# HANDOFF.md

새 세션이 이 패키지를 이어받을 때 먼저 읽는 문서. 디자인 시스템 규칙은 `AGENTS.md`,
제품 기획은 `docs/integrated-plan.md`(통합 앱 「매트밖」, 최신)와
`docs/product-spec.md`(통합 전 복습 앱), 화면 스펙은 `docs/design-proposal.md`에 있다.

---

## 1. 지금 상태

`hoqn/monorepo`의 `packages/judo-log`. Astryx 기반 React + **TypeScript** 앱.
**통합 앱(가칭 「매트밖」) 0단계(통합 기반)까지 끝난 상태**다(브랜치 `feat/judo-phase0`).
judo 사전 앱의 기술·영상·용어·기본기를 이 패키지 안으로 옮겼고, 화면은 「이번 주 · 기술」 두 목적지 +
하단 Dock + 톱니 시트다. 상태는 localStorage(`judo-log:state:v2`)에 저장된다.

```bash
pnpm install                  # 저장소 루트에서
pnpm --filter @hoqn/judo-log dev
pnpm --filter @hoqn/judo-log test       # vitest. 마이그레이션·주 버튼 규칙·라우터·기술 DB
pnpm --filter @hoqn/judo-log build      # 커밋 전 반드시 통과시킬 것
pnpm --filter @hoqn/judo-log exec astryx doctor
```

배포는 `.github/workflows/pages-deploy.yml`이 맡는다. GitHub Pages는 매 배포마다 사이트
전체를 교체하므로 워크플로 하나에서 judo와 judo-log를 함께 조립한다. 서비스를 추가할 때는
이 워크플로에 빌드 스텝과 복사 경로를 더할 것. **서비스마다 워크플로를 따로 만들면 나중에
배포된 쪽이 앞의 것을 지운다.** 공개 경로는 `/monorepo/judo-log/`다.

**옛 judo 사전 앱(`packages/judo`)은 아직 그대로 배포된다.** 0단계는 새 앱 안에 옛 주소
리다이렉트 라우트만 두었다(`#/techniques/:id` 등, 9장). 옛 앱 자체를 새 앱으로 넘기는 건
배포에 영향이 있어 손대지 않았다(10장 질문 참고).

## 2. 이 앱이 뭔지

주 1~2회밖에 도장에 못 가는 직장인 유도 입문자가, **출퇴근길에 머리로 유도를 계속 굴리게
만드는 앱**. 몸 연습은 도장에서만 된다. 기억 유지와 상황 판단은 지하철에서도 된다.
그 빈틈만 노린다.

```
[도장, 30초]        [출퇴근길, 5~10분]      [출퇴근길, 3~5분]
  빠른 기록     →       정리하기        →       복습
 기술 태그만 톡톡    기억 짜내서 메모      간격 반복 카드
                    = 이미 1회차 복습
```

---

## 3. 파일

| 경로 | 내용 |
|---|---|
| `src/App.tsx` | 셸(AppShell + TopNav 톱니) · `Layout` + 한 줄 Dock · 해시 라우트별 화면과 시트 |
| `src/screens/ThisWeek.tsx` | 「이번 주」: 주간 띠, 다음 할 일, 다음 수련, 지난 기록(주 단위) |
| `src/screens/Tech.tsx` | 「기술」: Dock 검색 결과(기술·기본기·용어), 내 기술, 기본과 용어, 전체 사전(분류 탭) |
| `src/screens/Detail.tsx` | 기술 상세: 영상(눌러서 재생), 금지·꺾기 경고, 이름 확인 메모, 내 메모/표준/이력, 누르기 탈출 영상 |
| `src/screens/Basics.tsx` `Glossary.tsx` | 기본기(낙법·예법·기본 움직임), 용어 35개. judo 사전 앱에서 옮김 |
| `src/screens/QuickLog.tsx` | 빠른 기록 시트. 칩(최근 + 입문 공통) → 「목록에 없어요」로 검색·자유 입력. 날짜를 받는다 |
| `src/screens/CheckinSheet.tsx` | 「어제 다녀왔어요?」 시트 |
| `src/screens/SettingsSheet.tsx` | 톱니 시트: 수련 요일, 백업 내려받기·가져오기, 모든 데이터 지우기 |
| `src/screens/Organize.tsx` `Handoff.tsx` `Review.tsx` | 정리 → 복습 흐름(전체 화면, Dock 없음) |
| `src/screens/FlowFrame.tsx` | 흐름의 틀: 위 「나중에」+진행 막대, 아래 고정 행동 버튼. 흐름에서는 TopNav도 없다 |
| `src/screens/TechniqueMark.tsx` | 기술 목록·상세 앞 표식. 기본은 분류 픽토그램, `kind="thumbnail"`은 비교용으로만 남김 |
| `src/components/CategoryIcons.tsx` | 분류 8종 픽토그램 SVG(currentColor만) |
| `src/theme.ts` | 매트밖 테마 = neutral 확장(9장 「테마」) |
| `src/components/VideoPlayer.tsx` | YouTube 래퍼. 눌러야 재생, 인트로 건너뛰기·반복·음소거 기억. div를 쓰는 유일한 곳 |
| `src/components/GearIcon.tsx` | 톱니 SVG (Astryx 이름 아이콘에 settings가 없음) |
| `src/types.ts` | 도메인 타입 전부. `AppState.schemaVersion = 2` |
| `src/data/techniques.ts` | **통합 기술 DB 49개** + 분류 라벨 + 검색(정규화: 대소문자·하이픈·공백 무시) |
| `src/data/technique-id-map.ts` | judo-log v1 기술 ID → 통합 ID 표(30개). 지우지 말 것 |
| `src/data/terms.ts` `fundamentals.ts` | judo 사전 앱의 용어·기본기 데이터(내용 그대로) |
| `src/data/seed-cards.ts` | 콜드 스타트용 공통 카드 30장(해요체). `currentSeedContent`는 마이그레이션이 쓴다 |
| `src/data/card-tone.ts` | 카드 유형별 Token 색 |
| `src/lib/storage.ts` | localStorage 키·읽기·쓰기. v1 → v2 자동 이전, v1 원본은 남김 |
| `src/lib/migrate.ts` | 순수 함수: 키 단위 복구(`reconcile`), v1 → v2(`migrateV1`), `upgrade` |
| `src/lib/backup.ts` | 백업 JSON 만들기·읽기(봉투 없는 v1/v2 상태도 받음)·내려받기 |
| `src/lib/router.ts` | 해시 라우터. `parseHash`는 순수 함수, 옛 judo 주소 리다이렉트 포함 |
| `src/lib/primary-action.ts` | **Dock 주 버튼 규칙**(설계 3-4). 상태 → `DockPlan` 순수 함수 |
| `src/lib/scheduler.ts` | 간격 계산, 오늘 큐 만들기, 수련일 보정, 하루 상한 |
| `src/lib/use-app-state.ts` | 상태 + 액션. 바뀔 때마다 저장, 실패하면 `saveFailed` |
| `src/lib/youtube.ts` `src/youtube.d.ts` | IFrame API 로더, 영상 설정(judo와 같은 localStorage 키), 최소 타입 |
| `src/lib/date.ts` | 로컬 'YYYY-MM-DD' 기준 날짜 유틸 |
| `src/**/__tests__/*.test.ts` | vitest |
| `src/main.tsx` | reset.css → astryx.css 순서로 import. **이 순서 지킬 것.** 테마 CSS는 `src/theme.ts`를 `<Theme>`이 런타임에 주입한다 |

## 4. 뒤집지 말아야 할 제품 결정

여러 번 갈아엎으면서 남은 것들이다. 각각 이유가 있으니 바꾸려면 이유부터 반박할 것.

**입력을 두 단계로 쪼갠다.** 도장에서 긴 회고를 쓰는 사람은 없다. 거기선 태그만 찍고(30초),
정리는 출퇴근길에 한다. 기록 자체가 안 쌓이면 앱이 굶어 죽는다.

**정리하는 행위가 첫 번째 복습이다.** 그래서 정리 화면에서 표준 설명은 기본으로 접혀 있다.
먼저 보여주면 베껴 쓰고 끝나서 인출 연습이 사라진다. `Organize`의 `isStandardOpen` 기본값을
`true`로 바꾸지 말 것.

**사용자가 쓴 문장이 그대로 카드 뒷면이 된다.** "내 메모" 카드 유형이 그것이다. 이게 없으면
정리할 이유가 없어서 루프가 안 닫힌다.

**카드는 4종 + 내 메모다.** 명칭(암기) / 순서(절차 회상) / 상황(판단) / 심상(이미지 트레이닝).
유도는 절차 기억이라 단어장식 앞뒤 뒤집기로는 안 된다. 지하철에선 몸을 못 쓰므로 심상 카드가
의외로 주력이다.

**한국어 명칭이 주, 일본어는 보조.** 다만 사범님은 "오소토!"라고 외치므로 일본어를 버리면 안 된다.

**별칭(alias) 필드는 필수다.** 검색은 한국어 · 별칭 · 일본어 · 로마자 · 한자를 전부 매칭한다.

**진입점은 하나다.** Dock의 주 버튼 하나가 지금 할 일(기록 → 정리 → 복습)을 골라 문구와 시간까지 쓴다
(`lib/primary-action.ts`, 설계 3-4). 통합 전의 「시작」 버튼이 이것으로 바뀌었다.

**표준 설명은 지어내지 않는다.** `techniques.ts`에서 `steps`/`mistakes`가 빈 기술은 이름 정보만
있는 것이고, 화면은 "표준 설명이 없다"고 말한다. 채울 때는 공신력 있는 출처를 확인하고 채울 것.

---

## 5. Astryx에서 실제로 걸렸던 것

`AGENTS.md`의 규칙 외에:

**TypeScript로 옮기면서 prop 값 오류가 컴파일 타임에 잡히게 됐다.** 예전에 런타임까지
흘러갔던 `Badge variant="accent"` / `Text size="xs"` / `Text color="error"` 같은 것들이다.
전환 과정에서 `TopNavHeading`이 실제로는 `label`이 아니라 `heading`을 받는다는 것도 이때 드러났다.
그래도 **컴포넌트를 쓰기 전에 `astryx component <이름>`으로 prop을 대조하는 습관은 유지할 것.**

**`Theme`의 import 경로는 소문자다.** 실제 export는 `@astryxdesign/core/theme`.

**`@vitejs/plugin-react`는 설치되지 않는다.** astryx CLI가 물고 있는 jscodeshift의 Babel 버전과
충돌한다. `@vitejs/plugin-react-swc`로 우회한 상태다. 되돌리지 말 것. (빌드 로그에 swc 대신
plugin-react를 권하는 안내가 뜨지만 무시해도 된다.)

**Astryx에는 하단 탭 바가 없다.** 그래서 0단계에서 `AppShell mobileNav={false}`로 햄버거를 끄고,
`Layout` + `LayoutFooter`로 한 줄 Dock을 만들었다(설계 3-3). 빠른 기록·톱니·수련 확인은 `BottomSheet`다.

**버튼 높이는 Astryx 기본값이다(결정됨).** 테마 토큰·래퍼로 키우지 말 것. 누르는 것은 `size="lg"`(36px),
칩 사이 간격은 `gap={2}`(`--spacing-2`) 이상.

**`Icon`의 이름 아이콘에 settings가 없다.** 톱니는 `components/GearIcon.tsx`를 `Icon icon={GearIcon}`으로 넘긴다.

**`useToast`는 `LayerProvider` 안쪽 컴포넌트에서 부를 것.** 없으면 콘솔에 fallback 경고가 뜬다.
`App` → `Theme` → `LayerProvider` → `Shell`(여기서 `useToast`) 구조다.

**`Layout padding`은 본문(content)에 여백을 주지 않는다.** 본문 여백은 `LayoutContent padding={4}`로 준다.

**`Collapsible`의 기본값은 열림(`defaultIsOpen={true}`)이다.** 정리 화면 표준 설명은 `isOpen`을 직접 쥐고
기본값 `false`로 둔다.

**`LayoutFooter`에는 safe-area 처리가 없다(설계 3-5).** 홈 인디케이터 있는 기기에서 Dock이 겹치는지 실기기 확인 필요. (미확인)

---

## 6. 한 턴 끝낼 때 검증 순서

```bash
grep -nE '<div|<span|className=|style=\{\{|#[0-9a-fA-F]{6}|[0-9]+px' src/App.tsx src/screens/*.tsx   # 비어야 함
pnpm exec tsc --noEmit                                                                              # 통과해야 함
pnpm test                                                                                           # 통과해야 함
pnpm run build                                                                                      # 통과해야 함
```

그리고 새로 쓴 컴포넌트마다 `pnpm exec astryx component <이름>`으로 prop 값을 대조한다.
화면 규칙(div/className/hex/px 금지)은 `screens/`와 `App.tsx`에만 걸린다. DOM을 직접 다뤄야 하는 것은
`components/`에 격리한다(설계 가정 A3).

**vitest를 넣은 이유**: 데이터 마이그레이션과 주 버튼 규칙은 틀려도 화면에서 바로 안 보이고, 틀리면
쓰던 복습 기록을 잃거나 엉뚱한 일을 시킨다. 순수 함수로 빼 두고 테스트로 묶었다. Vite와 설정을 공유해
별도 설정 파일이 필요 없다.

## 7. 아직 안 된 것

**1단계(MVP) 기능 전부**: 대련 기록(S2~S4), 회고 칩 → 상황 카드, 다음 수련 목표, 사범님께 물을 것,
최근 8주 리듬 + 휴식 주, 복귀 모드, 기록 수정·삭제·날짜 바꾸기, 기술 상세의 대련 횟수.
끼울 자리는 만들어 두었다.
- 주 버튼: `lib/primary-action.ts` 머리 주석의 「1단계에서 끼울 자리」. `isRestWeek`는 지금 늘 false
- 「못 갔어요」 답은 `AppState.checkins`에 남는다. 8주 리듬·복귀 모드의 재료다
- 빠른 기록 시트는 `BottomSheet` 하나다. S2~S4는 `BottomSheetSwitcher`로 바꿔 끼우면 된다

**0단계 안에서 줄인 것**
- 「이어서 하기」(순위 0)는 복습만 안다. 정리 초안은 저장하지 않아 정리 도중 끄면 그 기술부터 다시다
- 첫 사용(수련 요일 → 「지난번 뭐 했어요?」), 「몸 연습을 대신하지 않아요」 고지 `Banner`
- 톱니 시트의 「요일이 매번 달라요」 스위치. 지금은 요일을 비우면 같은 뜻이다
- 영상 명칭 카드(judo 퀴즈 흡수). 설계상 「집에서」 묶음에만 나오는데 그 묶음이 1~2단계다
- 목록 → 상세 View Transition

**그 전부터 있던 것**: 음성 메모(IndexedDB 필요), 수련 전 브리핑, 복습 성적을 반영한 숙련도,
기기 간 동기화(백업 파일로 대신), 온보딩.

## 8. 시도했다가 버린 것

같은 길을 다시 가지 말라고 남긴다.

**커스텀 비주얼 아이덴티티 두 번 반려됐다.** 어두운 남색 + 금색 액센트 버전, 그리고 도복 직물
버전. 매일 지하철에서 5분 쓰는 개인 도구에 세계관을 입힐 이유가 없다는 판단으로 표준 디자인
시스템으로 전환했다. **다시 커스텀 테마를 제안하지 말 것.** (3라운드의 neutral 확장은 색·글꼴을 바꾸지 않는 사용성 손질이다. 9장 「테마」)

**iOS HIG를 손으로 구현한 버전도 있었다.** 인체공학은 이게 제일 나았지만, 유지보수와 접근성
때문에 디자인 시스템으로 옮겼다.

**띠 색 5칸 숙련도 막대는 뺐다.** 게임화 토큰이고 실제 승단 체계와 의미가 겹쳐 헷갈린다.

**앱이 자기 설계 철학을 설명하는 문구를 대폭 줄였다.** 늘리지 말 것.

---

## 9. 정해진 것

- **저장 방식: 로컬 전용(localStorage).** 기획서 10장 v1 범위와 일치하고, 이 저장소는 GitHub Pages
  정적 배포라 서버가 없다. 기기 간 동기화는 나중에 이 위에 얹는다.
- **TypeScript로 전환.** 모노레포가 TS 기반이고, 5장의 prop 오류들이 컴파일 타임에 잡힌다.
- **패키지·서비스 이름: `judo-log` (`@hoqn/judo-log`).** 화면에 보이는 앱 이름은 아직 "유도 복습"이다
  (매니페스트·`index.html`). 「매트밖」은 가칭이라 바꾸지 않았다. 백업 파일의 `app` 값만 `matbak`이다.
- **기술 ID는 judo 사전 앱 체계(강도관 로마자, `o-soto-gari`).** 옛 judo 주소를 그대로 넘기려고 골랐다.
  judo-log v1 ID는 `technique-id-map.ts`로 옮긴다.
- **저장 키 `judo-log:state:v2`.** v1 키는 첫 실행 때 옮기고 남겨 둔다(되돌릴 원본). 「모든 데이터 지우기」만 지운다.
- **영상은 눌러야 재생된다(자동재생 없음).** 영상 설정은 judo 사전 앱과 같은 localStorage 키
  (`judo:video-muted`, `judo:intro-skip-enabled`)라 같은 출처(GitHub Pages)에서는 설정이 이어진다.
- **judo 퀴즈 페이지는 옮기지 않는다.** `#/quiz`는 `#/tech`로 보낸다. 명칭 카드가 대신한다.
- **주소**: `#/` `#/tech` `#/tech/:id` `#/tech/basics` `#/tech/glossary` `#/log[?date=]` `#/checkin` `#/settings`
  `#/organize` `#/review`. 옛 judo 주소 `#/techniques/:id` `#/techniques` `#/glossary` `#/basics` `#/quiz`는 리다이렉트.
- **테마: theme-neutral을 확장한 `matbak`(3라운드, 사용자 확인 필요).** 8장의 「커스텀 테마 금지」는
  색·글꼴로 세계관을 입히는 것을 막은 결정이라 유지한다. 대신 Astryx 공식 확장(`defineTheme({ extends: neutralTheme })`,
  `astryx docs theme`의 Extending a Theme)으로 **사용성 문제 두 개만** 고쳤다.
  1. 본문 글자 14 → 15px(`typography.scale.base`). 설계 6-3이 이미 「지하철에서 작다」고 적은 문제. 글꼴·비율은 neutral 그대로.
  2. ToggleButton: 눌리기 전 테두리(`--color-border-emphasized`), 눌린 뒤 accent 채움. neutral에서는 안 눌린 칩이
     배경도 테두리도 없는 글자로 보여서, 빠른 기록 칩과 수련 요일이 누를 수 있는 것으로 안 보였다.
     상태 키는 `'isPressed:true'`다(`isPressed`로 쓰면 `.isPressed` 클래스가 생겨 안 먹는다).
  버튼 높이(`--size-element-*`)와 색 토큰은 건드리지 않았다. 되돌리려면 `App.tsx`에서 `neutralTheme`(built)과
  `main.tsx`의 `theme-neutral/theme.css` import를 되살리면 된다.
- **셸은 `AppShell variant="section"`.** 회색 TopNav 띠 대신 흰 바탕 + 구분선. 기술 안쪽 화면은 TopNav 제목 자리에
  「‹ 기술」을 두고 본문 첫 줄을 그 화면 제목으로 쓴다(같은 이름을 두 번 쓰지 않는다).
- **기술 목록 표식은 분류 픽토그램.** YouTube 썸네일(`mqdefault`, 개당 약 6KB, 전체 목록 약 290KB)도 시험했지만
  PWA 사전 캐시에 없어 오프라인에서 빈 회색 자리만 남고, 같은 배경·같은 도복이라 기술끼리 구별도 잘 안 됐다
  (`docs/design-pass/compare-*.png`).

---

## 10. 사람에게 물어야 할 것

**데아시바라이(出足払)의 국내 공식 명칭.** 자료마다 갈린다. judo 사전 앱이 「나오는발차기」로 영상과 함께
싣고 있어서, 기술을 잃지 않도록 통합 DB에 넣되 `nameNote`로 「이름 확인이 필요해요」를 띄운다.
모두걸기(送足払, 오쿠리아시바라이)와는 **다른** 기술이다. 별칭으로 섞지 말 것(테스트가 지킨다).

**送襟絞(오쿠리에리지메)의 한국어 명칭.** judo-log(기획서 부록)는 「죽지걸어조르기」, judo 사전 앱은
「안아조르기」였다. 부록 쪽을 주 표기로 두고 다른 쪽을 별칭 + `nameNote`로 남겼다. 「죽지걸어조르기」는
片羽絞(카타하지메)를 가리키는 자료도 있어 확인이 필요하다.

**표준 설명이 빈 기술 40개.** 통합 DB 49개 중 `steps`/`mistakes`가 있는 건 사람이 확인한 9개뿐이다.
judo에만 있던 19개의 일본어 발음 한글 표기(`jp`)는 로마자를 judo-log 표기 관례대로 옮긴 것이라
이름 정보지 설명이 아니다.

**낙법·예법 카드의 깊이.** 지금은 이름과 심상 유도까지만 담았다. 지도자 없이 글로 따라 하면
다치는 영역이라 앱이 표준 설명을 자처할 자리가 아니라고 봤는데, 도해까지 갈지는 사람이 정할 일.

**옛 judo 사전 앱을 언제, 어떻게 새 앱으로 넘길지.** 안: `packages/judo`의 `index.html`을 해시를 보존한 채
`/monorepo/judo-log/#/...`로 보내는 정적 리다이렉트 페이지로 바꾸고(새 앱 라우터가 옛 경로를 받는다),
서비스 워커 캐시를 비우는 `selfDestroying` PWA 설정으로 한 번 배포한다. 배포 워크플로가 바뀌므로 사람이 결정할 것.
