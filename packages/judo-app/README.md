# 유도 도감 (`@hoqn/judo-app`)

기존 `packages/judo-log` 웹앱의 34개 화면 복잡도를 걷어내고, **「빠르게 찾고 → 영상으로 뜯어보고 → 헷갈리는 걸 바로 비교하는」** 단일 목적에 집중해 새로 만든 **iOS 우선 React Native(Expo) 네이티브 앱**입니다.

기존 웹 패키지(`packages/judo`, `packages/judo-log`, `packages/judo-push`)는 건드리지 않고, 검증된 순수 도메인 데이터(기술 49개, 출처 검증 가이드 36개, 방어 가이드, 헷갈리는 기술 4묶음, 용어 사전, 기본기 3종, 영상 타임스탬프)만 독립 이식했습니다.

## 화면 구성 (3탭 + 3보조 화면)

- **탭 1 · 탐색** (`src/app/(tabs)/index.tsx`)
  - 즉시 검색바: 한국어 정식명, 도장 별칭, 일본어 발음, 로마자, 사이시옷(`안뒷축` → `안뒤축`), 오타 유사어·초성(`ㅇㄷㄹ`) 검색
  - 최근 본 기술 가로 레일, 즐겨찾기, 입문 핵심 기술, 메치기(5) / 굳히기(3) 분류 2열 그리드
- **탭 2 · 비교** (`src/app/(tabs)/compare.tsx`)
  - 자주 헷갈리는 대표 4묶음 바로 보기
  - 아무 두 기술(A · B)을 골라 나란히 비교하기
- **탭 3 · 기초·용어** (`src/app/(tabs)/basics.tsx`)
  - `기본기`(낙법·예법과 기본자세·기본 움직임 영상 및 세부 동작) / `용어 사전`(검색·분류 필터) 세그먼트 전환
- **분류 상세** (`src/app/category/[slug].tsx`) — 전체 / 입문 핵심 필터 및 기술 목록
- **기술 상세** (`src/app/technique/[id].tsx`)
  - 상단 고정(Sticky) 16:9 YouTube 플레이어(`react-native-webview` 기반 커스텀 래퍼)
  - 인트로 자동 스킵, 커스텀 시크바(장면/단계 눈금 표시), `±0.2초` 이동, `0.5x` 토글, `↻ 짓기→걸기` 구간 반복, 음소거 토글, 단계·장면 바로가기 칩
  - 누르기 기술의 `기술 영상` / `탈출법` 전환
  - 단계 카드 탭 시 상단 고정 영상 해당 시각으로 즉시 점프
  - `흔한 실수`, `연결·되치기`, `방어`, `안전·공식 출처` 점진적 공개(접힘 섹션)
  - 본문 속 검증된 유도 용어 밑줄 탭 시 `formSheet` 용어 풀이 표시
  - 하단 `나란히 비교하기` / `다른 기술과 비교하기`
- **기술 비교 상세** (`src/app/compare/index.tsx`) — 상단 전환 세그먼트 + 고정 영상 + 핵심 차이 + 한눈에 비교 + 단계 나란히 대조
- **보조 네이티브 시트 (`formSheet`)**
  - `src/app/term/[id].tsx` — 용어 풀이
  - `src/app/pick-technique.tsx` — 비교용 기술 선택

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

계정·서버 없이 `AsyncStorage`(`judo-app:prefs:v1`)에 아래 3가지만 가볍게 저장합니다.
- 최근 본 기술 (`recentIds`, 최대 12개)
- 즐겨찾기 (`bookmarkIds`)
- 영상 기본 설정 (`muted`, `halfSpeed`, `introSkip`)
