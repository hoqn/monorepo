# DEVLOG — `packages/judo-app`

## 2026-12-26 · 백지에서 iOS 우선 Expo 앱 재구성

### 1. 배경 및 방향
- 로컬 `main`을 `origin/main`(`c80bdf9`)으로 fast-forward 완료.
- 기존 `packages/judo-log`는 34개 화면·시트(주간 계획, 체크인, 빠른 기록, 정리, 복습, 사범님 질문, 푸시 등)가 누적되어 사용성이 무겁고 웹/PWA 느낌이 강하다는 피드백에 따라, **기존 UI/흐름을 버리고 네이티브 모바일 앱으로 새로 구성**하기로 결정.
- 합의된 방향:
  - 프레임워크: **React Native (Expo SDK 58)** — 모노레포 TypeScript 데이터 재사용 및 Xcode 환경 즉시 활용
  - 우선 플랫폼: **iOS 우선**
  - 핵심 기능: **기술 도감 & 영상 탐색** 집중 (빠른 검색, 단계별 영상 점프·구간 반복, 비슷한 기술 비교, 기초·용어)
  - 데이터: 검증된 기술·가이드·방어·용어·영상 타임스탬프 데이터만 독립 이식
  - 기존 웹 패키지(`judo`, `judo-log`, `judo-push`): 당분간 보존

### 2. 덜어낸 것 vs 이식한 것
- **덜어낸 것**: 주간 대련 계획(U1~U6), 수련 기록·체크인, 정리 플로우, 간격 반복 복습 카드, 사범님 질문·답변, 웹 푸시(`judo-push`), Astryx 웹 디자인 시스템, 브라우저 DOM/`localStorage` 의존성.
- **이식한 것 (`src/data/`, `src/lib/`)**:
  - `techniques.ts` (49개 기술, 한자/일본어/로마자/별칭/사이시옷 검색)
  - `technique-guides.json` + `technique-guides.ts` (출처 검증 가이드 36개)
  - `defense-guides.json` + `defense-guides.ts` (방어 가이드)
  - `confusables.ts` (자주 헷갈리는 4개 기술 묶음)
  - `terms.ts` (입문자 용어 사전)
  - `fundamentals.ts` (낙법·예법·기본 움직임 3종)
  - `video-scenes.ts` (인트로 스킵 시각, 장면/단계 타임스탬프, `shortcutsFor`, `repeatRangeFor`, `stepMarkProblems` 순수 추출)
  - `similar-names.ts` (초성·자모 Dice 유사 검색)
  - `term-gloss.ts` / `glance.ts` (괄호 한자 숨기기, 본문 내 용어 밑줄 매칭)

### 3. 아키텍처 및 기술 결정
- **모노레포 격리**:
  - 기존 웹 패키지들이 React 18(`ait-vocabin`, `judo`)과 React 19(`judo-log`)를 혼용하고, 루트 `node_modules/`에 호환되지 않는 `react-native-reanimated@4.1.6` 등이 남아 있었음.
  - 루트 `pnpm-workspace.yaml`에 `- "!packages/judo-app"` 추가.
  - `packages/judo-app/package.json`에 `expo.autolinking.exclude: ["react-native-reanimated", "react-native-worklets"]` 추가.
  - `packages/judo-app/metro.config.js`에서 `blockList`로 모노레포 루트 `node_modules`만 차단(패키지 내부 중첩 `node_modules/@expo/metro-runtime` 등은 정상 해석).
- **YouTube 플레이어 구현**:
  - `react-native-youtube-iframe` 대신 `react-native-webview` 기반 커스텀 `YoutubeVideoPlayer` 컴포넌트를 직접 구현(React 19 peer dependency 충돌 방지, `baseUrl: 'https://www.youtube-nocookie.com'` origin 지정, `0.2초` 스텝, `0.5x`, `↻ 짓기→걸기` 구간 반복, 커스텀 시크바 마커, 오프라인/임베드 오류 폴백 버튼 제어).
- **화면 구조 (`src/app/`)**:
  - 3탭: `탐색`, `비교`, `기초·용어`
  - Push 화면: `category/[slug]`, `technique/[id]`, `compare/index`
  - 네이티브 `formSheet`: `term/[id]`, `pick-technique`
- **로컬 저장**: `AsyncStorage`(`judo-app:prefs:v1`)에 최근 본 기술, 즐겨찾기, 영상 기본 설정(`muted`, `halfSpeed`, `introSkip`) 3가지만 저장.
- **초기 빌드/코드 점검 중 수정한 사항**:
  - `YoutubeVideoPlayer` 하단 컨트롤 줄이 375pt 좁은 화면에서 `반복` 버튼 포함 시 약 380pt로 넘칠 수 있는 계산 확인 → 버튼 폭/간격 조정(`~340pt`) + `hitSlop={4}` 보강.
  - TypeScript 6.0 `baseUrl` deprecation 제거, RN 0.88 `StyleSheet.absoluteFillObject` → `StyleSheet.absoluteFill`, `react-native-webview` v14 타입 호환 래퍼 적용.
  - `vitest` v5의 peer 누락 대신 `vitest@3`으로 고정.

### 4. 검증 결과
- `npm run typecheck` (`tsc --noEmit`): **0 에러 통과**
- `npm test` (`vitest run`): **12/12 통과** (49기술, 36가이드, 방어 가이드 ID 정합성, `VIDEO_SCENES` 전체 `stepMarkProblems`, 검색·초성·사이시옷·유사어, 용어 분할, 비교 단계 매칭·우선 정렬)
- `npx expo export --platform ios --output-dir /tmp/judo-app-export`: **성공** (1,418 모듈, Hermes bytecode `3.5MB`)
- `npx expo prebuild --platform ios --no-install` + `cd ios && pod install`: **성공** (108 pods 설치)
- `xcodebuild -workspace app.xcworkspace -scheme app -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator'`: **`** BUILD SUCCEEDED **`** (Xcode 27.0, `app.app` 정상 생성, `Info.plist`에 `유도 도감`, `com.hoqn.judoapp`, `judoapp://` URL 스킴, `Automatic` 라이트/다크 확인)

### 5. iOS 시뮬레이터 실구동 및 시각 점검 결과
- 시뮬레이터 환경이 정상화되어 **iPhone 17 Pro (iOS 26.1)**에 빌드된 `app.app` 설치 및 Metro(`:8081`, 1,570 modules, 3.8s) 연동 실행 완료.
- **실제 육안 확인한 화면 9장** (`read_file` 검증):
  1. 탐색 홈 (라이트 / 다크) — 큰 제목, 검색바, 최근 본 기술(`AsyncStorage` 유지 확인), 입문 핵심 기술 가로 레일, 메치기(5)/굳히기(3) 그리드 정상
  2. 기술 상세 `seoi-nage` (라이트 / 다크) — **Kodokan YouTube WKWebView 인라인 영상 정상 재생** (오류 코드 150/152/153 없음), 시크바 장면 눈금/단계 점, 컨트롤 줄 1줄 정렬, 바로가기 칩(`짓기 0:34`·`걸기 0:35.5`·`옆 크게 0:31`), 용어 밑줄 링크 정상
  3. 기술 상세 `ko-uchi-gari` — `0:09.0 / 1:32.0` 재생, `발 크게` 칩 및 `반복` 버튼 1줄 정렬 정상
  4. 기술 비교 `seoi-nage` vs `ippon-seoi-nage` — 상단 전환 세그먼트, 클린 영상(`0:08.5`), 핵심 차이 카드, 한눈에 비교 카드 정상
  5. 비교 탭 — 직접 골라 비교하기 슬롯 A/B + 자주 헷갈리는 4묶음 카드 정상
  6. 기초·용어 탭 (`낙법`) — 인트로 자동 스킵(`0:24.0 / 4:02.4`), 세부 동작 리스트 정상
  7. 용어 풀이 `formSheet` (`tsurite` / `깃 잡은 손`) — iOS 네이티브 grabber 시트 정상
- **시각 점검 중 발견·수정한 폴리싱 4건**:
  1. `categories.ts`: `손기술`·`허리기술` 카드 부제 줄바꿈 고아 글자(`돌리\n기`) 해소 → 두 카드 모두 1줄 정렬 재캡처 확인
  2. `GlossedText.tsx`: `lineBreakStrategyIOS="hangul-word"` 적용으로 한국어 어절 중간 줄바꿈(`손\n기술`, `던\n져요.`) 방지
  3. `technique/[id].tsx`: 단계 제목 분리 기준을 `colonIdx <= 8` → `colonIdx <= 14`로 완화하고 `GlossedText`로 렌더링해 `무너뜨리기(구즈시)`도 굵은 제목으로 정렬 + 용어 링크 유지
  4. `step-compare.ts`: 3개 묶음에서 2개만 비교할 때 두 기술 이름이 모두 들어간 차이 문장을 맨 위로 우선 정렬 (`seoi-nage` vs `ippon-seoi-nage`에서 `한팔업어치기` 비교 문장 우선 노출 + 단위 테스트 추가)

### 6. 남은 개선 여지
1. 앱 아이콘(`assets/icon.png`)을 기본 Expo 아이콘 대신 유도 도감 전용 디자인으로 교체
2. `YoutubeVideoPlayer` 초기 진입 시 `seekTo()`로 자동 재생되는 동작을 유지할지(현재 무음 인라인 자동 재생), 정지 대기 모드로 바꿀지 취향에 따라 결정
3. 시뮬레이터/실기기에서 `term` 시트 닫기, `compare` A/B 선택, `흔한 실수`/`연결·되치기` 접힘 섹션과 `탈출법` 영상 전환 직접 조작 확인

## 2026-12-26 · 네이티브 리퀴드 글라스 탭바(`NativeTabs`) 전환
- 기존 JS 기반 `@react-navigation/bottom-tabs`(`<Tabs>`)를 Expo Router SDK 58의 네이티브 `UITabBarController` 기반 **`NativeTabs`** (`expo-router/native-tabs`)로 교체.
- `(tabs)/_layout.tsx`: `<NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">` + 네이티브 SF Symbols (`safari`, `square.split.2x1`, `book` 및 Android `md` 아이콘 병기).
- 3개 탭 화면(`index.tsx`, `compare.tsx`, `basics.tsx`)의 `ScrollView`에 `contentInsetAdjustmentBehavior="automatic"` 및 `paddingBottom: 110`을 적용해 플로팅 탭바 뒤로 자연스럽게 스크롤되고 하단 콘텐츠가 가리지 않도록 보정.
- 검증: `npm run typecheck` 0 에러, `npm test` 12/12 통과, `iPhone 17` 시뮬레이터 스크린샷(`shot-liquid-glass.png`)에서 iOS 26 리퀴드 글라스 플로팅 탭바 정상 렌더링 확인.

## 2026-12-26 · iOS 26 분리형 통합 검색 탭(`role="search"`) 추가
- `src/lib/unified-search.ts`: 기술(정식명·별칭·일본어·로마자·사이시옷 + 유사어/초성), 용어(용어명·별칭·한자·로마자·뜻), 기본기(세부 동작 `후방낙법` 포함)를 한 번에 찾는 `searchAll` 추가.
- `src/app/(tabs)/_layout.tsx`: `<NativeTabs.Trigger name="search" role="search">` (`sf="magnifyingglass"`) 추가 → 하단 리퀴드 글라스 탭바가 **`[ 탐색 · 비교 · 기초·용어 ]  ( 🔍 )`** 분리형으로 렌더링됨.
- `src/app/(tabs)/search/_layout.tsx` & `search/index.tsx`: 네이티브 `UISearchController` (`headerSearchBarOptions`) + 추천 검색어 칩, 최근 본 기술, 입문 핵심 기술, 통합 3섹션(`기술`·`용어`·`기본기`) 및 초성/유사어 제안 구현.
- `src/app/(tabs)/index.tsx`: 중복되던 커스텀 JS 검색창을 덜어내 탐색 홈을 깔끔하게 정리.
- `src/app/(tabs)/basics.tsx`: `fundamentalId` 쿼리 파라미터 수신 시 해당 기본기로 자동 전환되도록 연결.
- 검증: `npm run typecheck` 0 에러, `npm test` 13/13 통과, `iPhone 17` 시뮬레이터에서 분리형 리퀴드 글라스 검색 탭바 렌더링 확인.

## 2026-12-26 · 실기기 피드백 반영: AppleZoom 전환 & YouTube 기본 UI 최소화
1. **네이티브 카드→화면 줌 전환 (`Link.AppleZoom` / `Link.AppleZoomTarget`)**:
   - `TechniqueThumbCard`, `TechniqueRow`(`href` 전달 시), 탐색 분류 카드(`CategoryGrid`), 비교 탭 묶음 카드에 `<Link asChild><Link.AppleZoom>` 적용.
   - 기술 상세(`technique/[id].tsx`) 상단 고정 영상 영역에 `<Link.AppleZoomTarget><View collapsable={false}>` 적용(실기기 Metro 로그에서 확인된 `collapsable={false}` 경고 즉시 해소).
2. **YouTube 기본 UI 최소화 (`src/data/video-scenes.ts`, `src/components/YoutubeVideoPlayer.tsx`)**:
   - `REVEAL_AFTER_PLAYING_MS = 4500`, `firstPlayStart(skipTo, isSkipOn)` 추가 → Kodokan 인트로(정적 타이틀 구간) 동안 초기 제목 바·가운데 버튼·추천 띠가 사라지도록 앞당겨 무음 자동 재생 시작.
   - `holdFrame(seconds)` 도입 → 정지·`±0.2초`·단계 칩·본문 단계 점프 시 초기 UI 소멸 대기 후 `pauseVideo()` → `seekTo(at, true)` 순으로 실행해 YouTube 기본 일시정지 오버레이·추천 띠를 제거(최대 3회 `confirmHold` 보정).
   - 영상 프레임 위 자체 배지(`sceneBadge`, `topRightBadge`)를 시크바 위 `statusRow`로 이동해 영상 시야를 가리지 않도록 정리.
- 검증: `npm run typecheck` 0 에러, `npm test` 14/14 통과(`firstPlayStart` 단위 테스트 추가), 실기기 Metro Fast Refresh 반영.

## 2026-12-26 · AppleZoom 카드 스타일 복구 & 상세/비교 탑바 일체화
- **카드 레이아웃 깨짐 수정**: `Link.AppleZoom` 내부 `<Slot>`(`@radix-ui/react-slot`)이 `<Pressable style={({ pressed }) => [...]}>`의 함수형/배열 `style`을 `{}`로 덮어쓰는 문제 확인 → `TechniqueThumbCard`, `TechniqueRow`, `CategoryGrid`, `compare` 묶음 카드 모두 `<Pressable style={staticLayoutStyle}>{({ pressed }) => <Link.AppleZoom><View collapsable={false} style={StyleSheet.flatten([...])}>` 패턴으로 교체해 카드 레이아웃과 줌 전환·눌림 상태를 모두 복구.
- **탑바·히어로 영상 일체화**: `_layout.tsx` `headerStyle.backgroundColor`를 `colors.surface` → `colors.bg`로 통일해 플로팅 리퀴드 글라스 헤더 뒤의 덧대어진 띠 제거. 기술 상세(`technique/[id].tsx`)와 비교 상세(`compare/index.tsx`) 상단 고정 영상을 `colors.bg` 위 둥근 모서리 히어로 카드(`horizontalInset={SPACE.lg}`, `rounded`)로 정리.

## 2026-12-26 · 투명 헤더(`headerTransparent: true`) + 풀블리드 영상 적용
- **`_layout.tsx`**: 루트 `<Stack>`의 `headerStyle: { backgroundColor: colors.bg }`를 제거하고 `headerTransparent: true`로 전환해 iOS Zoom Transition 중 불투명 툴바 배경 띠가 따로 노는 현상 제거.
- **`category/[slug].tsx`**: `<ScrollView>`에 `contentInsetAdjustmentBehavior="automatic"` 추가해 투명 헤더 아래로 배너·목록이 자연스럽게 배치·스크롤되도록 조정.
- **`technique/[id].tsx` & `compare/index.tsx`**: `useSafeAreaInsets()` 기반 `headerOffset = insets.top + 52` 여백을 `heroWrap` 상단에 적용하고 `YoutubeVideoPlayer`의 `horizontalInset`·`rounded`를 제거해 풀블리드 16:9 영상으로 복원. 탈출법/비교 세그먼트와 영상 없음 플레이스홀더는 좌우 `SPACE.lg` 여백 유지. `<Link.AppleZoomTarget><View collapsable={false}>` 구조 유지.

## 2026-12-26 · `pick-technique` FormSheet 레이아웃 겹침 수정
- **원인**: `react-native-screens` `RNSScreenContentWrapper.mm`이 iOS 26 Fabric에서 FormSheet + ScrollView 컨테이너(`RNSSafeAreaViewComponentView`)에 직계 subview 최대 2개(`[headerView, scrollView]`)를 기대하는데, 외부 `<View>`와 헤더가 평탄화되면서 8개 subview로 인식돼 `ScrollView`가 `(0, 0)`부터 그려지며 제목·검색창과 겹침.
- **수정**: [pick-technique.tsx](src/app/pick-technique.tsx) 루트를 Fragment(`<>...</>`)로 바꾸고 헤더 `<View>`에 `collapsable={false}` 및 `paddingTop: SPACE.xl`을 적용해 `[headerView, scrollView]` 2개 구조를 보장하고, `<ScrollView>`에 `style={{ flex: 1, backgroundColor: colors.bg }}`를 지정.

## 2026-12-26 · YouTube 초기 중앙 버튼·추천 영상 띠 노출 완화
- **초기 로딩 UX 개선**: [YoutubeVideoPlayer.tsx](src/components/YoutubeVideoPlayer.tsx)에서 `onReady` 직후 `unMute()`·중복 `seekTo(startAt)`를 제거하고 `hasPlayed` 상태가 `true`(`YT.PlayerState.PLAYING`)가 될 때까지 썸네일/스피너를 유지해 초기 중앙 큰 재생 버튼 깜빡임을 방지. `onAutoplayBlocked` + 2.5초 fallback 타이머 추가.
- **재생 종료 시 추천 띠 차단**: `ENDED` 상태에서 `hold`(일시정지)로 멈추던 대신 `repeatRange.start` / `skipAt` / `0`으로 바로 루프 재생해 YouTube 종료·추천 영상 띠가 열리지 않게 수정.
- **단계·장면 이동 기본 재생 전환**: `jumpTo` 기본값 및 바로가기 칩, [technique/[id].tsx](src/app/technique/[id].tsx) 단계 탭을 일시정지 대신 즉시 재생으로 변경해 이동 직후 일시정지 오버레이·하단 추천 띠가 뜨는 현상 제거. 수동 정지(`hold`) 시 180ms 뒤 상태 확인 후 재`seekTo` 보강.

## 2026-12-26 · YouTube 시작 4.5초 웜업(`chromeCleared`) 구간 썸네일 유지
- **원인**: `controls=0`이어도 YouTube IFrame은 `PLAYING` 시작 직후 약 4초 동안 중앙 일시정지 버튼·하단 UI를 강제로 띄웠다 숨기는데, 기존 `loadingOverlay`가 `hasPlayed`(PLAYING 0초) 시점에 바로 내려가 시작 직후 중앙 버튼·하단 UI가 그대로 노출됨.
- **수정**: [YoutubeVideoPlayer.tsx](src/components/YoutubeVideoPlayer.tsx)에서 `loadingOverlay` 표시 조건을 `!chromeCleared && !autoplayBlocked && errorCode === null`로 전환해 강도관 정적 인트로 4.5초(`REVEAL_AFTER_PLAYING_MS`) 동안 썸네일+`시연 시작 준비 중` / `영상 불러오는 중` 상태를 유지하고 시연 직전에 노출. `chromeClearedRef`로 재버퍼링 시 타이머 재시작을 방지하고, 수동 조작(`performJump`, `handleScrub`, `togglePlay`, `handleStepFrame`) 시 `hasPlayed` 이후면 즉시 `revealNow()`로 열리도록 처리. (fallback 타이머 3000ms)

## 2026-12-26 · YouTube RMF 완전 준수 정리 & AppleZoom 카드 곡률 스냅 수정
- **YouTube RMF / 정책 준수** ([YoutubeVideoPlayer.tsx](src/components/YoutubeVideoPlayer.tsx)):
  - 플레이어 앞 썸네일/로딩 덮개를 완전히 제거하고, 썸네일은 WebView **뒤(아래 층)** 에만 배치(`!hasPlayed && !thumbFailed`). 오류 발생 시에만 WebView 언마운트 후 오류 카드로 대체.
  - 플레이어 최소 높이 `200pt` 보장(`Math.max(200, ...)`).
  - 회색지대 우회(`holdFrame`, `confirmHold`, 180ms 재`seekTo`, `autoplayBlocked` 타이머)를 제거하고 공식 `play`/`pause`/`seek`/`stepSeek`/`rate`/`mute`만 사용. `introPassed` 플래그는 시각적 덮개 없이 0.5배속 적용 시점만 인트로 이후로 미루는 데 사용.
  - 재생 종료(`ENDED`) 시 `repeatRange.start`/`skipAt`/`0` 자동 루프 및 단계·장면 탭 즉시 재생 유지.
- **강도관 출처 · 비공식 고지** ([technique/[id].tsx](src/app/technique/[id].tsx), [compare/index.tsx](src/app/compare/index.tsx)): 하단에 강도관(Kodokan) 공식 YouTube 임베드 및 비공식 학습 도감 고지 문구 추가.
- **AppleZoom 카드 곡률 스냅 수정** ([TechniqueThumbCard.tsx](src/components/TechniqueThumbCard.tsx), [index.tsx](src/app/(tabs)/index.tsx), [compare.tsx](src/app/(tabs)/compare.tsx)): React Native Fabric(`RCTViewComponentView`)에서 `borderWidth` + `borderRadius` 조합 시 `layer.cornerRadius = 0` 또는 `CAShapeLayer` 마스크가 잡혀 줌 전환 중 각지게 보였다가 마지막에 곡률이 스냅되던 문제 수정 → `<Link.AppleZoom>` 직계 카드에서 `borderWidth`를 분리하고 `borderCurve: 'continuous'` + 내부 `absoluteFill` `cardBorder` 오버레이로 테두리를 그리도록 변경.

## 2026-12-27 · Zoom Transition 배경색 통일 및 비교/분류 `AppleZoomTarget` 정렬 추가
- **원인 (탐색 vs 비교 탭 차이)**:
  - 탐색 탭(`technique/[id].tsx`)에는 상단 히어로에 `<Link.AppleZoomTarget><View collapsable={false}>`가 적용되어 있었지만, 비교 탭(`compare/index.tsx`)과 분류 화면(`category/[slug].tsx`)에는 `AppleZoomTarget`이 없어 전체 화면이 낮고 넓은 흰 카드로 억지로 축소·확장되며 흰 바깥 배경과 각진 경계가 도드라졌음.
  - 최상위 `<GestureHandlerRootView>` 및 `SystemUI` 루트 배경색이 미지정이라 라이트 모드 기본 `#FFFFFF` 윈도우 배경이 전환 중 노출됐음.
- **수정**:
  - [_layout.tsx](src/app/_layout.tsx): `SystemUI.setBackgroundColorAsync(colors.bg)` 및 `<GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>` 적용.
  - [compare/index.tsx](src/app/compare/index.tsx) & [category/[slug].tsx](src/app/category/[slug].tsx): 상단 히어로/배너를 `<Link.AppleZoomTarget><View collapsable={false}>`로 감싸 탐색 탭과 동일하게 전환 타깃 정렬.

## 2026-12-27 · 분류 목록(`category/[slug].tsx`) `AppleZoomTarget` 제거
- **원인**: 작은 상단 배너에 `<Link.AppleZoomTarget>`을 걸면서 iOS Zoom Transition이 배너의 높이·위치 기준으로 화면 전체 리스트를 스케일 인 시켜 부자연스럽게 과확대되는 현상 발생.
- **수정**: [category/[slug].tsx](src/app/category/[slug].tsx)에서 `<Link.AppleZoomTarget>`과 `collapsable={false}`, 미사용 `Link` import를 제거해 이전처럼 자연스러운 전체 화면 확장으로 복구.

## 2026-12-27 · Zoom Transition을 16:9 썸네일 카드 전용으로 정리 (Apple WWDC24·HIG 기준)
- **유지**: `TechniqueThumbCard` → `technique/[id].tsx` (16:9 미디어 카드 ↔ 영상 히어로 `AppleZoom` / `AppleZoomTarget`).
- **표준 Push 전환**:
  - [TechniqueRow.tsx](src/components/TechniqueRow.tsx): 리스트 행에서 `<Link.AppleZoom>` 및 `collapsable={false}` 제거.
  - [index.tsx](src/app/(tabs)/index.tsx): `CategoryGrid` 카드에서 `<Link.AppleZoom>` 제거 (`borderCurve: 'continuous'` + `cardBorder` 유지).
  - [compare.tsx](src/app/(tabs)/compare.tsx) & [compare/index.tsx](src/app/compare/index.tsx): 비교 묶음 카드에서 `<Link.AppleZoom>`, 비교 상세에서 `<Link.AppleZoomTarget>` 및 미사용 `Link` import 제거.

## 2026-12-27 · 홈 화면 비주얼 고도화 (히어로 카드 · 입문 레일 · 한자 워터마크 분류 카드)
- **HD 썸네일 헬퍼** ([video-scenes.ts](src/data/video-scenes.ts)): `youtubeHqThumbnailUrl` (`maxresdefault.jpg`) 추가 (실패 시 `mqdefault.jpg` → 한자 폴백 3단계).
- **오늘의 핵심 기술 히어로 카드** ([index.tsx](src/app/(tabs)/index.tsx)): 영상 보유 입문 핵심 기술 중 날짜 기반 고정 선택(`pickFeaturedTechnique`)으로 16:9 대형 에디토리얼 카드 배치. `Link.AppleZoom` + `borderCurve: 'continuous'` + 분리 `heroBorder` 유지, 상단 `오늘의 핵심 기술` 필·우하단 재생 배지·하단 분류/원어/한자/요약 2줄 구성. 헤더 하단에는 `메치기 · 굳히기 · 총 개수` 요약 추가.
- **입문 핵심 레일 카드 개선** ([TechniqueThumbCard.tsx](src/components/TechniqueThumbCard.tsx)): HD 썸네일 폴백, 분류 마이크로 라벨 + 기술명(`15pt`) + `일본어 · 한자` 타이포 위계 정비, `showCoreBadge` prop 추가(입문 핵심 레일은 중복 배지 숨김, 카드 폭 `188pt`).
- **분류 카드 무드 업그레이드** ([index.tsx](src/app/(tabs)/index.tsx)): 메치기/굳히기 섹션 헤더에 그룹 컬러 도트 및 개수 표시, 각 분류 카드 우하단에 은은한 첫 글자 한자 워터마크(`opacity` 라이트 `0.06` / 다크 `0.09`), `minHeight: 124`, 개수+셰브론 정렬. *(색상 토큰 `colors.ts`는 요청에 따라 미변경)*

## 2026-12-27 · 카드 터치 미세 축소 스프링 효과 (`usePressScale`)
- **공통 훅 추가** ([use-press-scale.ts](src/lib/use-press-scale.ts)): `Animated.spring` + `useNativeDriver: true` 기반 (`onPressIn`: `speed: 32, bounciness: 0`, `onPressOut`: `speed: 24, bounciness: 2`) 애플 App Store 감성 미세 축소 훅.
- **적용 대상**:
  - `FeaturedHeroCard` ([index.tsx](src/app/(tabs)/index.tsx)) & `ConfusableGroupCard` ([compare.tsx](src/app/(tabs)/compare.tsx)): 대형 카드 **`0.975`**.
  - `TechniqueThumbCard` ([TechniqueThumbCard.tsx](src/components/TechniqueThumbCard.tsx)) & `CategoryCardItem` ([index.tsx](src/app/(tabs)/index.tsx)): 중형 카드 **`0.965`**.
  - 기존 불투명도(`opacity`) 페이드 제거 및 `<Link.AppleZoom>` 직계 `<View collapsable={false}>` 구조 유지.

## 2026-12-27 · Android 에뮬레이터 실행 검증 & `NativeTabs` 아이콘 수정
- **원인**: `Pixel_7_API_34` 에뮬레이터 첫 실행 시 `NativeTabs.Trigger.Icon`의 `md` prop이 `expo-symbols` 패키지를 요구해 런타임 에러 발생.
- **수정**: [(tabs)/_layout.tsx](src/app/(tabs)/_layout.tsx)에서 추가 네이티브 의존성 없이 기존 `@expo/vector-icons/MaterialIcons` + `src={<NativeTabs.Trigger.VectorIcon family={MaterialIcons} name="..." />}`로 전환(`explore`, `compare-arrows`, `menu-book`, `search`), iOS `sf` 심볼은 그대로 유지.
- **검증**: `Pixel_7_API_34` (`-gpu swiftshader_indirect`)에서 Debug APK 빌드(`BUILD SUCCESSFUL`), Metro `:8081` 연동, `ReactNativeJS` 에러 0건 및 화면 렌더링(비교 탭·`기술 B 고르기` 시트 포함) 확인. *(시트 내 `ScrollView` 스크롤 오프셋 경계/클리핑 미세 조정 여부는 추후 Android UI 점검 시 확인)*
