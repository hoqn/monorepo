# 유도 도감 (`@hoqn/judo-app`)

기존 `packages/judo-log` 웹앱의 34개 화면 복잡도를 걷어내고, **「빠르게 찾고 → 영상으로 뜯어보고 → 헷갈리는 걸 바로 비교하는」** 단일 목적에 집중해 새로 만든 **iOS 우선 React Native(Expo) 네이티브 앱**입니다.

기존 웹 패키지(`packages/judo`, `packages/judo-log`, `packages/judo-push`)는 건드리지 않고, 검증된 순수 도메인 데이터(기술 49개, 출처 검증 가이드 36개, 방어 가이드, 헷갈리는 기술 4묶음, 용어 사전, 기본기 3종, 영상 타임스탬프)만 독립 이식했습니다.

## 화면 구성 (4+1탭 + 11비탭 라우트)

### 탭 (4+1 `NativeTabs` 트리거)
- **탭 1 · 기술** (`src/app/(tabs)/index.tsx`)
  - 우측 상단 즐겨찾기·설정 버튼(`/category/bookmarks`, `/settings` 풀스크린 모달)
  - 보더리스 플랫 필터(`전체` · `입문` · `메치기` · `굳히기` · `내 유도`), 2×2 `최근 본` 퀵 그리드, `고쿄노와자`(`/tracks/gokyo`)·`연결 · 되치기`(`/flow`) 탐색 타일, 96×60 액션 센터-크롭 세로 미디어 리스트 (`FlatList` 가상화)
  - `내 유도` 필터에서 연습 상태(`연습 중` / `실전 가능` / `보는 중`), 개인 포인트 메모, 저장한 참고 영상 수 및 즐겨찾기 기술을 한눈에 모아보기
- **탭 2 · 비교** (`src/app/(tabs)/compare.tsx`)
  - 임의 두 기술(A · B) 선택(스왑 회전 · 개별 해제 · 중복 방지 `excludeId`) 및 나란히 비교하기
  - `자주 헷갈리는 기술` 4묶음을 단일 Grouped Inset 카드 4행으로 통합
- **탭 3 · 기초** (`src/app/(tabs)/basics.tsx`)
  - 기본기 3종 전용: 단일 `SegmentedControl`(`낙법` | `예법` | `움직임`) + 영상 + `GlossedText` 설명·세부 동작·기억할 점 (`fundamentalId` 딥링크 지원)
- **탭 4 · 용어** (`src/app/(tabs)/glossary.tsx`)
  - 47개 유도 용어 사전 전용: `searchTerms` 정규화·가중치 검색 + 분류 필터 칩 + 단일 Grouped Inset 리스트 카드
- **탭 + · 검색** (`src/app/(tabs)/search/index.tsx`, 분리된 `role="search"` 탭)
  - 즉시 통합 검색: 한국어 정식명, 도장 별칭, 일본어 발음, 로마자, 사이시옷(`안뒷축` → `안뒤축`), 오타 유사어·초성(`ㅇㄷㄹ`), 용어, 기본기
  - 빈 상태 절제: 최근 본 기술 리스트(최대 5개) + 추천 검색어 칩 5개 (`q` 쿼리 파라미터 수신 지원)

### 비탭 라우트 (11개)
- **분류 · 모아보기** (`src/app/category/[slug].tsx`) — 8개 정규 분류 + 가상 슬러그 `core`(입문 핵심 15기술 · 메치기/굳히기 필터) · `bookmarks`(즐겨찾기 · 빈 상태 안내)
- **연결 · 되치기 흐름 지도** (`src/app/flow/index.tsx`, `src/app/flow/[id].tsx`) — 출처 검증된 대표 연속 흐름(5단계 메치기→누르기 체인 등)과 17개 허브 기술, 진입·연결·되치기·역방향 반격 트리 탐색
- **학습 트랙 · 고쿄노와자** (`src/app/tracks/index.tsx`, `src/app/tracks/[slug].tsx`) — 강도관 1920 고쿄노와자(제1~5교 + 고쿄 외 4기술, 메치기 29기술 전원 분류) 및 주제별 참고 트랙(`입문 첫 걸음`, `굳히기 · 탈출 세트`, `헷갈리는 기술 · 연결 심화`)
- **기술 상세** (`src/app/technique/[id].tsx`)
  - 헤더 `비교하기` · `즐겨찾기` 액션 및 스크롤 연동 타이틀
  - 상단 고정/함께 스크롤 핀 토글 지원 16:9 YouTube 플레이어(`react-native-webview` 기반, YouTube RMF 준수: 오버레이 0개, ≥200×200pt)
  - 인트로 자동 스킵, 직접 조작 시크바(1:1 드래그 · 단계 디텐트 햅틱 · 장면/단계 눈금 표시), `±0.2초` 이동, `0.5x` 토글, `↻ 짓기→걸기` 구간 반복, 음소거 토글, 단계·장면 바로가기 칩
  - 통합 영상 소스 스위처(`강도관 시연` · `탈출법` · 저장한 개인 YouTube 참고 영상 · `+ 영상`)로 본인 경기·시범 클립도 0.5배속·±0.2초·시크바로 분석
  - 인라인 `내 노트` 패널: 3단계 연습 상태(`보는 중` · `연습 중` · `실전 가능`), 한 줄 포인트 메모 편집, 저장한 참고 영상 목록·삭제
  - 단계 카드 탭 시 영상 점프(함께 스크롤 모드 시 상단 스크롤 후 점프)
  - `흔한 실수`, `연결·되치기`, `상대가 걸 때 방어`, `안전 · 참고 출처` 점진적 공개(접힘 섹션)
  - 본문 속 검증된 유도 용어 밑줄 탭 시 `formSheet` 용어 풀이 표시
  - 혼동 묶음이 있을 때만 하단 맥락 `나란히 비교하기` 추천 카드 노출
- **기술 비교 상세** (`src/app/compare/index.tsx`) — 상단 전환 세그먼트 + 핀 토글 영상 + 핵심 차이 + 한눈에 비교 + 단계 나란히 대조 (`3종+` 묶음에서 `activeId` · `partnerId` 연동 대조 및 `상대 바꾸기` 칩 지원)
- **보조 네이티브 시트 (`formSheet`)**
  - `src/app/term/[id].tsx` — 용어 풀이 + `이 용어가 쓰인 기술` 칩 + `통합검색에서 찾기`
  - `src/app/pick-technique.tsx` — 비교용 기술 선택(`excludeId` 중복 방지 · 빈 결과 유사어 제안)
  - `src/app/clip-modal.tsx` — 개인 YouTube 참고 영상 추가(URL/ID 자동 파싱 · 시작 시각 자동 추출 · 프리뷰 · 짧은 메모)
- **설정 풀스크린 모달 (`presentation: 'modal'`)**
  - `src/app/settings.tsx` — 영상 기본 설정(`introSkip` / `halfSpeed` / `muted`), 비공식 도감·강도관 YouTube 임베드 출처 고지, 개인정보 미수집·기기 저장 관리, 버전 정보 (`완료` 버튼 닫기)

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

계정·서버 없이 `AsyncStorage`(`judo-app:prefs:v1`)에 아래 4가지만 기기 내부에 가볍게 저장합니다.
- 최근 본 기술 (`recentIds`, 최대 12개)
- 즐겨찾기 (`bookmarkIds`)
- 영상 기본 설정 (`muted`, `halfSpeed`, `introSkip`)
- 내 유도 기술별 기록 (`personal`: 3단계 연습 상태 `status`, 개인 포인트 메모 `note`, 참고 YouTube 영상 `clips`)
