# JudoKit (`@hoqn/judo-app`)

기존 `packages/judo-log` 웹앱의 34개 화면 복잡도를 걷어내고, **「빠르게 찾고 → 영상으로 뜯어보고 → 헷갈리는 걸 바로 비교하는」** 단일 목적에 집중해 새로 만든 **iOS 우선 React Native(Expo) 네이티브 앱**입니다.

기존 웹 패키지(`packages/judo`, `packages/judo-log`, `packages/judo-push`)는 건드리지 않고, 검증된 순수 도메인 데이터(기술 49개, 출처 검증 가이드 36개, 방어 가이드, 헷갈리는 기술 4묶음, 용어 사전, 기본기 3종, 영상 타임스탬프)만 독립 이식했습니다.

## 화면 구성 (탭 3개)

루트 `Stack`(`src/app/_layout.tsx`) 맨 아래에 `NativeTabs`(`src/app/(tabs)/_layout.tsx`, 시스템 막대는 `hidden`)와 꽉 찬 리퀴드 글래스 막대 `GlassTabBar`가 있고, 상세 · 모달 · 시트는 모두 그 위로 올라옵니다.
- `도감` (`index`) · `기록` (`log`) · `검색` (`search`)
- 세 탭 화면 모두 떠 있는 탭 막대 위로 마지막 항목이 올라오도록 `useTabContentBottomPadding()` 사용 (치수는 `src/lib/tab-bar-geometry.ts`)

### 도감 (`src/app/(tabs)/index.tsx`)
- `SafeAreaView` 위 큰 제목 `JudoKit`(34pt) + 우측 `설정` 버튼 하나
- 보더리스 필터 5개(`전체` · `입문` · `메치기` · `굳히기` · `저장`), 메치기/굳히기 선택 시 세부 분류 필
- 2×2 `최근 본` 퀵 그리드(최대 4개, AppleZoom 공간 고정)
- 보조 진입 3개(`기초` · `비교` · `용어`)
- `내 연결 세트` 가로 카드(세트 썸네일 최대 3개 + 기술 수 + `A → B → C` 흐름), 세트가 없으면 한 줄 `+ 만들기` 초대
- 96×60 센터 크롭 세로 미디어 리스트 (`FlatList` 가상화)

### 검색 (`src/app/(tabs)/search/index.tsx`)
- 네이티브 큰 제목 `검색` + 검색창(`headerSearchBarOptions`): 한국어 정식명, 도장 별칭, 일본어, 로마자, 사이시옷, 초성(`ㅇㄷㄹ`), 오타 유사어로 기술 · 용어 · 기초를 한 번에 찾음. `?q=...` 지원(용어 시트의 검색 버튼이 `/(tabs)/search?q=`로 보냄)
- 검색어가 없으면 `최근 본`(최대 4개) + 추천 검색어 5개(`ㅇㄷㄹ` · `업어치기` · `구즈시` · `낙법` · `안뒤축`)

### 기록 (`src/app/(tabs)/log.tsx`)
- 메모 · 연속 기록 · 알림 없는 도장 기록. 날짜를 누르고 배운 기술 · 기초 태그만 누르면 끝
- 상단 `오늘 기록` 버튼, 한 달 달력(`‹ 2026년 12월 · 8회 ›`, 미래 날짜 비활성, 이번 달이면 `›` 비활성)
- 날짜 아래 점: 메치기 `throwTint` · 굳히기 `grappleTint` · 둘 다면 점 2개 · 출석/기초만이면 `accent` 점 하나
- 고른 날 카드: 태그한 기술 · 기초를 누르면 기술 상세 · 기초 화면으로. 기록이 없으면 `+ 이날 도장 기록`
- `이번 달 배운 기술`: 자주 배운 순 필 + `세트로 묶기 ›`(상위 6개로 `12월 배운 기술` 연결 세트를 만들고 이동)
- `src/app/log-day.tsx` (`modal`, 네이티브 헤더 `취소` · 날짜 · `저장`): 글자 입력 없이 `빠른 선택`(최근 본 + 내 세트 기술, 최대 8개) · `기초`(낙법 · 예법 · 움직임) · 전체 기술 체크 목록. 기술은 하루 최대 12개, 태그 0개로 `저장`하면 출석만 남음. 기존 기록이면 `이날 기록 지우기`

### 푸시 화면
- **기술 상세** (`src/app/technique/[id].tsx`)
  - 자연 스크롤 16:9 YouTube 플레이어(YouTube RMF 준수: 오버레이 0개, 200pt 이상), 탈출법 영상이 있는 기술만 `강도관 시연` | `탈출법` 전환
  - 큰 제목 블록(분류 · 입문 핵심 · 시합 금지, 30pt 기술명, 원어, 한 줄 요약)
  - 3분할 세그먼트 `동작` | `실수·방어` | `연결` (내용이 있는 탭만 노출)
  - `동작`: 무너뜨리기 안내 + 단계 카드. 카드를 누르면 맨 위로 스크롤하며 해당 시각으로 영상 이동, 재생 위치에 맞는 카드 강조
  - 헤더 `연결 세트에 담기` · `비교` · `저장(북마크)` 액션
  - 연결 세트로 열면(`?playlistId=`) 영상 바로 아래 시퀀스 레일: 세트 이름 · `2/3` + `01 기술명 → 02 기술명` 칩 줄. 칩을 누르면 화면 전환 없이 제자리에서 트랙이 바뀜(스택 이동 없음, 활성 칩 자동 스크롤). `동작` 탭 끝 `다음 연결 (3/4)` 카드는 다음 트랙으로 바꾸며 영상으로 스크롤
  - 영상을 못 불러오면(오프라인 도장 등) WebView 없이 `영상을 불러올 수 없어요` 안내 + `다시 시도` · `YouTube에서 열기`
  - `?resumeSec=`로 열면 플레이어가 준비된 뒤 그 위치로 이어서 재생 (`YoutubeVideoPlayer`의 `resumeAt`, WebView 재생성 없음)
- **연결 세트** (`src/app/playlist/[id].tsx`) — 연결 흐름 미리보기, 전폭 `▶ 순서대로 보기` 버튼, `+ 기술 추가`, `01 · 02 · 03` 순서 목록. `편집`에서 이름 바꾸기 · 왼쪽 `−` 빼기 · 오른쪽 `≡` 손잡이를 끌어 1:1 순서 바꾸기(`src/components/DraggableComboList.tsx`, 칸을 넘을 때마다 선택 햅틱, 끝에서 고무줄 저항, VoiceOver는 위·아래로 이동 동작) · 헤더 `공유`(세트가 비어 있지 않고 편집 중이 아닐 때) → iOS 공유 시트로 `judoapp://import-set?name=…&ids=…` 링크와 연결 흐름 문구(`src/lib/playlist-share.ts`) · 세트 삭제 (삭제하면 `router.dismissTo('/')`로 홈까지 닫아 지운 세트 화면이 뒤로 가기에 남지 않음, 세트가 없으면 `편집` 숨김)
  - 하단 `안전 · 참고 출처` 한 줄 → `technique-info` 모달
- **기초** (`src/app/basics.tsx`) — `낙법` | `예법` | `움직임` 세그먼트 + 풀블리드 영상 + 세부 동작 (`fundamentalId` 파라미터 지원)
- **헷갈리는 기술** (`src/app/confusables.tsx`) — 자주 헷갈리는 4묶음을 위에, `직접 두 기술 비교` A · B 슬롯을 아래에
- **기술 비교 상세** (`src/app/compare/index.tsx`) — 전환 세그먼트 + 영상 + 핵심 차이 + 단계 나란히 대조
- **용어** (`src/app/glossary.tsx`) — 47개 용어 검색 + 분류 필

### 시트 · 모달
- `src/app/term/[id].tsx` (`formSheet`, 그래버) — 용어 풀이 + 관련 기술 + 홈 검색으로 찾기
- `src/app/pick-technique.tsx` (`formSheet`, 그래버) — 비교용 기술 선택, `mode=playlist&playlistId=`이면 세트에 담을 기술 선택(이미 담긴 기술 제외)
- `src/app/add-to-playlist.tsx` (`formSheet` `[0.55, 0.85]`, 그래버, 헤더 없음) — `?techniqueId=` 기술을 세트에 1탭으로 담고 빼기 + 이름 프리셋(`내 주특기 연결` · `시합 루틴` · `오늘 도장 복습`)으로 새 세트 만들고 담기. `?mode=create`면 세트만 만들고 세트 화면으로 이동. 이때 아래에 「추천 세트로 바로 시작」 카드 4개(`src/data/starter-sets.ts`, 같은 이름 세트가 있으면 숨김)를 두어 1탭으로 기술이 담긴 세트를 만들고 바로 세트 화면으로 이동
- `src/app/technique-info.tsx` (`modal`) — 받는 쪽 · 거는 쪽 안전, 핵심 포인트, 참고 자료 링크
- `src/app/share-set.tsx` (`modal`) — 연결 세트 공유: 카드 미리보기 + `이미지로 공유`(1080 x 1350 PNG + 받기 링크, iOS) · `링크만 공유`
- `src/app/player/[id].tsx` (`modal`) — 미니 플레이어에서 이어보는 기술 상세 (`<TechniqueDetailView modalPresentation />`)
- `src/app/import-set.tsx` (`modal`, 헤더 `연결 세트 받기` + `닫기`) — 공유 링크(`judoapp://import-set?name=&ids=`)로 받은 세트 미리보기(이름 · 연결 흐름 · `01..N` 목록) + `내 세트로 저장` 1탭(세트 12개 한도면 안내). 도감에 없는 id · 중복은 버리고, 남는 기술이 없으면 `공유 링크에서 기술을 찾지 못했어요.`
- `src/app/settings.tsx` (`modal`) — 영상 기본 설정, 출처 고지, 기기 저장 관리, 버전 정보

### 추천 세트 (`src/data/starter-sets.ts`)
- `입문 핵심 4기술` · `입문 허리·발 메치기`(`basis: 'core'`, 모두 `isCore`), `안다리후리기 연결`(`hub`, 안다리후리기에서 각 기술로 가는 연결), `누르기 이어가기`(`chain`, 이웃한 두 기술마다 연결). 근거는 `technique-guides.json` combinations에서 `starter-sets.test.ts`가 확인

### 미니 플레이어 (`src/components/MiniPlayerBar.tsx`)
- 기술 상세에서 보던 기술을 둘러보기 화면(`/` · `/log` · `/search` · `/basics` · `/confusables` · `/glossary` · `/playlist/...`) 하단에 60pt 막대로 띄움. 기술 상세 · 비교 · 시트 · 모달 · 키보드가 열린 동안에는 숨김
- 정지 센터 크롭 썸네일 + 기술명 + `이어보기 · 0:34` (세트면 `세트 이름 · 2/3 · 0:34`), `재생` · `다음 연결 기술`(세트일 때) · `닫기`
- YouTube RMF: 미니 플레이어 안에는 WebView가 없음. 누르면(또는 `다음 연결 기술`) `player/[id]?resumeSec=` 모달(`presentation: 'modal'`)이 막대에서 위로 올라와 그 위치부터 재생. 헤더 `chevron-down`이나 아래로 쓸어내리기로 다시 막대로 접힘. 모달 본문은 `technique/[id]`와 같은 `TechniqueDetailView`(시퀀스 레일 · 세그먼트 · 헤더 버튼 동일, AppleZoom 타깃만 없음). 홈 썸네일에서는 여전히 `technique/[id]` AppleZoom 푸시
- 세 탭 화면에서는 떠 있는 iOS 26 탭 막대 위 12pt(`max(insets.bottom + 61, 95)`, 탭 막대 위쪽 끝 83pt 실측 기준), 하위 화면에서는 `insets.bottom + 12`에 붙음
- 세션(`NowPlayingSession`)은 메모리에만 두고 저장하지 않음 (`useNowPlaying()`)

## 로컬 실행 및 검증

이 패키지는 기존 모노레포(React 18/19 혼용)와 충돌하지 않도록 루트 `pnpm-workspace.yaml`에서 `!packages/judo-app`으로 분리되어 있으며, `metro.config.js`와 `package.json`의 `expo.autolinking.exclude`로 독립 격리되어 있습니다.

```bash
cd packages/judo-app

# 타입 검사
npm run typecheck

# 도메인 데이터·검색·영상 마커·비교 유닛 테스트
npm test

# iOS JS 번들 Export 검증
npx expo export --platform ios --output-dir /tmp/judo-app-export

# Metro 개발 서버 실행
npm start

# iOS 시뮬레이터 실행 (Xcode / 시뮬레이터 환경 준비 시)
npx expo run:ios
```

## 데이터 저장

계정·서버 없이 `AsyncStorage`(`judo-app:prefs:v1`)에 아래 5가지만 기기 내부에 가볍게 저장합니다.
- 최근 본 기술 (`recentIds`, 최대 12개)
- 저장한 기술 (`bookmarkIds`, 홈 `저장` 필터)
- 영상 기본 설정 (`muted`, `halfSpeed`, `introSkip`)
- 연결 세트 (`playlists`, 최대 12세트 × 12기술, 이름 30자). `playlists` 키가 없는 이전 저장 값은 빈 목록으로 읽음 (`sanitizePlaylists`)
- 도장 기록 (`trainingLogs`, 날짜 키 `YYYY-MM-DD` → 기술 id 최대 12개 + 기초 id, 최근 1000일). 키가 없는 이전 저장 값은 `{}`로 읽고, 없는 날짜(`2026-02-30`) · `__proto__` 같은 키 · 도감에 없는 id는 버림 (`sanitizeTrainingLogs`)

이전 버전이 남긴 `personal` 필드는 읽지 않고 무시하며, 다음 저장 때 사라집니다.
