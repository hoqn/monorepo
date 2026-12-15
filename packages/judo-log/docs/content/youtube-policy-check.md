# YouTube API 정책 점검 — 영상 플레이어(VideoPlayer)

2026-12-16, 브랜치 `hoqn/judo-yt-policy`(origin/main `2441559` 위). 대상: `src/components/VideoPlayer.tsx`, `src/lib/youtube.ts`(`playerVarsFor`), 이를 쓰는 화면(기술 상세 `Detail.tsx`, 헷갈리는 기술 시트 `CompareSheet.tsx`, 기본기 `Basics.tsx`).

## 1. 읽은 공식 문서

- YouTube API Services — Developer Policies: <https://developers.google.com/youtube/terms/developer-policies>
- YouTube API Services — Terms of Service: <https://developers.google.com/youtube/terms/api-services-terms-of-service>
- Required Minimum Functionality(이하 RMF): <https://developers.google.com/youtube/terms/required-minimum-functionality>
- IFrame Player API reference: <https://developers.google.com/youtube/iframe_api_reference>

Developer Policies III.C.1이 RMF를 따르라고 한다: "API Clients must also comply with the Requirements for Minimum Functionality for YouTube API Services."
따라서 RMF 조항은 정책과 같은 무게로 본다.

> 인용은 영어 원문 그대로다. 단, Developer Policies **III.I(Additional Prohibitions)** 목록은 원문 전체를 받아 오지 못하고 요약본만 읽었다. 그 항목은 「(요약)」으로 표시했고, 판정 근거로는 RMF 원문을 먼저 썼다. 다음에 고칠 때 III.I 원문을 한 번 더 확인할 것.

## 2. 조항 요약

### (가) 플레이어 위에 덮개·프레임 겹치기

| 조항 | 원문 |
| --- | --- |
| RMF 「Overlays and frames」 | "You must not display overlays, frames, or other visual elements in front of any part of a YouTube embedded player, including player controls." |
| RMF 「Overlays and frames」 | "Similarly, you must not use overlays, frames or other visual elements to obscure any part of an embedded player, including player controls." |
| RMF 「Mouseovers」 | "You must not use mouseovers or touch events on a YouTube player to initiate any action on the user's behalf …" |
| RMF 「YouTube Player attributes」 | "You must not make changes to the YouTube player that are not explicitly described by the API documentation." |
| Developer Policies III.I 6 (요약) | YouTube 플레이어의 어떤 부분이나 기능도 수정·덧대기·막기(block) 금지 |
| Developer Policies III.I 4 (요약) | YouTube 플레이어 안 링크를 지우거나 가리거나 바꾸거나 못 쓰게 하지 말 것 |

### (나) 브랜딩·출처 표시·컨트롤

| 조항 | 원문 |
| --- | --- |
| Developer Policies III.F.2.c | "… interfere with or obscure any attribution provided by YouTube, including attribution provided via or shown in embedded YouTube players." |
| Developer Policies III.F.2.c | "… must display applicable YouTube Brand Features and any other YouTube-provided attribution on all types of devices." |
| Developer Policies III.F.2.a | "… must make clear to the viewer that YouTube is the source of the relevant content" (YouTube 플레이어·썸네일을 보이는 화면) |
| Terms of Service §10.3 | "All API Clients must provide proper attribution in accordance with the YouTube Branding Guidelines …" |
| Terms of Service §11 | "You will not remove, obscure, or alter any YouTube or Google terms of service …" |
| Developer Policies III.I 5 (요약) | YouTube 광고를 바꾸거나 막거나 가리지 말 것 |

### (다) 자동 재생

| 조항 | 원문 |
| --- | --- |
| RMF 「Autoplay and scripted playbacks」 | 적용 범위: 플레이어가 "use the autoplay player parameter or programmatically initiate automatic playback" |
| RMF 같은 절 | "… an API Client must not initiate an automatic playback until the player is visible and more than half of the player is visible on the page or screen." |
| RMF 같은 절 | "A page or screen must not have more than one YouTube player that automatically plays content simultaneously." |
| RMF 같은 절 | "Embedded players that automatically play a video should initiate playback immediately when the page loads or as soon as the embedded player is fully visible." |
| RMF 같은 절 | "Any YouTube thumbnail that initiates a playback must be at least 120 pixels wide and 70 pixels tall." |
| Developer Policies III.E.4.i | "Remember that if you enable Autoplay, playback will occur without any user interaction with the player;" |
| Developer Policies III.F.3.b | "… must not otherwise gate access to a video by requiring a user to take an action other than clicking the play button" |
| IFrame API `playVideo()` | "A playback only counts toward a video's official view count if it is initiated via a native play button in the player." (정보) |

### (라) 최소 크기

| 조항 | 원문 |
| --- | --- |
| RMF 「Embedded YouTube Player size」, IFrame API 「Requirements」 | "Embedded players must have a viewport that is at least 200px by 200px." |
| 같은 곳 | "If the player displays controls, it must be large enough to fully display the controls without shrinking the viewport below the minimum size." |
| 같은 곳(권장) | "We recommend 16:9 players be at least 480 pixels wide and 270 pixels tall." |
| Developer Policies III.I 9 (요약) | 화면에 보이지 않는 배경 플레이어 금지 |

## 3. 판정 표

판정: **맞음** / **어긋남**(이번에 고침) / **애매함**(고치지 않음, 결정 필요).

| # | 요소(고치기 전) | 판정 | 근거 | 이번 조치 |
| --- | --- | --- | --- | --- |
| 1 | **정지 화면 덮개**: 재생이 시작돼도 4.5초(`REVEAL_AFTER_PLAYING_MS`) 동안 iframe 위를 썸네일로 덮어 YouTube 제목·채널 바를 가림. 화면 밖·시트 때문에 멈추면, 그리고 이어서 틀 때 다시 덮음 | 어긋남 | RMF Overlays and frames, III.F.2.c(출처 표시 가리기) | 썸네일을 **플레이어 뒤(아래 층)** 로 옮김. 플레이어가 없을 때(재생 요청 전·오류)만 보이고, 플레이어가 생기면 iframe이 그려지기 전까지만 뒤에서 비침. 재생이 시작되면 내림 |
| 2 | **장면 이름**(멈췄을 때 영상 왼쪽 위 Token) | 어긋남 | RMF Overlays and frames | **영상 바로 아래 줄**로 옮김. 바로 가기가 있는 영상은 줄 자리를 늘 잡아 두어 멈출 때 도구 줄이 밀리지 않음. `data-scene-name` 그대로 |
| 3 | **「영상 준비 중」 덮개**(스피너 Token, 덮개 오른쪽 아래) | 어긋남 | RMF Overlays and frames | 정지 화면과 함께 플레이어 뒤로. iframe이 그려지면 가려짐. 바로 가기가 있는 영상은 줄 머리말 「준비 중…」이 그대로 알림 |
| 4 | **「눌러서 소리 켜기」 투명 덮개 버튼**(재생 중 플레이어 전체를 덮고, 누르면 소리 켬·끔) | 어긋남 | RMF Overlays and frames, RMF Mouseovers(플레이어 위 터치로 동작), III.I 6(요약) | 없앰. 소리는 아래 도구 줄 「소리」 단추 |
| 5 | **iframe `pointer-events: none`**(YouTube 로고·제목 링크·눌러서 멈춤을 막음) | 어긋남 | III.I 4·6(요약: 링크·기능 막기), RMF Player attributes | 막지 않음. YouTube 플레이어를 직접 눌러 멈추면 우리 「멈춤」과 같은 상태(장면 이름·±0.2초)로, 직접 이어 틀면 멈춤을 풀도록 `onStateChange`에서 받음 |
| 6 | **큰 「재생」 단추** — 재생 요청 전(자동 재생 끔·저전력 모드로 막힘), 플레이어가 아직 없음 | 맞음 | 플레이어가 없으니 겹침이 아님. 썸네일 286×200 이상 ≥ 120×70. III.F.3.b의 「play button」 | 그대로 |
| 7 | 큰 「재생」 단추 — 사용자가 멈춘 뒤 플레이어 위 층(덮개 층 안, 투명했지만 DOM으로는 플레이어 앞) | 어긋남 | RMF Overlays and frames | 플레이어가 없을 때만 그림. 이어 틀기는 도구 줄 「재생」 |
| 8 | **오류 카드**(「영상을 불러오지 못했어요」)를 플레이어 위에 겹침 | 어긋남 | RMF Overlays and frames | 오류가 나면 플레이어를 걷고 그 자리에 카드 |
| 9 | **첫 화면 포스터**(YouTube 썸네일 `mqdefault` + 「재생」, 오프라인이면 자리 표시) | 맞음 / 출처는 애매 | 플레이어 전 썸네일 자체는 겹침이 아님. 다만 III.F.2.a는 썸네일을 보일 때도 「YouTube가 출처」임을 분명히 하라고 함. 지금 포스터에는 YouTube 표시가 없음(재생하면 플레이어가 보임) | **고치지 않음**. 포스터 아래·가이드 출처 줄에 「YouTube」를 적을지 결정 필요 |
| 10 | **최소 크기** — 기술 상세·기본기, 320 폭 | 어긋남 | 200×200 | 상자 16:9에 `min-height`·`min-width` 200px(`APP_TOKENS.videoMinSize`). 288×162였던 상자가 288×200(YouTube가 위아래 검은 띠) |
| 11 | 최소 크기 — **헷갈리는 기술 시트 `maxHeight="24svh"`**, 320×568 | 어긋남 | 200×200. 24svh = 136px라 상자가 242×136 | 폭 하한을 `200px × 16/9`로 두고 높이 200px 보장. 320×568에서 **286×200**(shoot-browse 정보 줄). 키 작은 화면은 「무엇이 다른지」가 영상 위라 첫 문장 확인은 그대로 통과 |
| 12 | 최소 크기 — 같은 시트, 375×812 | 어긋남 | 24svh = 195px라 시트 폭 그대로면 높이 193px 안팎 | 높이 200px 보장(같은 규칙) |
| 13 | **자동 재생 자체**(소리 없이, 톱니 시트에서 끔) | 맞음 | RMF는 조건을 지키는 자동 재생을 허용 | 그대로 |
| 14 | 자동 재생 **시작 시점**: 화면에 보이든 말든 열자마자 플레이어를 만들고 `playVideo()`. 기본기 목록은 화면 밖 카드도 돌기 시작했다가 관찰자가 멈춤 | 어긋남 | RMF 「must not initiate an automatic playback until … more than half of the player is visible」 | 자동 재생은 플레이어 자리가 **절반 넘게 보일 때** 플레이어를 만든다(IntersectionObserver). 기다리는 동안 바로 가기를 누르면 직접 재생으로 바로 시작 |
| 15 | 화면 밖에서 돌아오면 **저절로 이어 틀기**(전에는 25% 보이면) | 어긋남 | 같은 조항(스크립트로 시작하는 재생도 포함) | 절반 넘게 보일 때 이어 감. 멈추는 기준(25% 밑)은 그대로 |
| 16 | **한 화면에 자동 재생 둘 이상**(기본기 목록 카드 여럿이 동시에 보일 때) | 어긋남 | RMF 「must not have more than one YouTube player that automatically plays content simultaneously」 | 한 플레이어가 재생을 시작하면 다른 플레이어는 쉼(화면 밖에 나갔다 들어오면 다시 돎). 상세↔비교 시트는 전부터 `isSuspended`로 하나만 |
| 17 | 플레이어 변수 `controls: 0`, `disablekb: 1`, `fs: 0`, `rel: 0`, `iv_load_policy: 3`, `modestbranding: 1`, `playsinline`, `start`, youtube-nocookie `host` | 맞음 | 모두 IFrame API 문서에 있는 변수(RMF Player attributes는 「문서에 없는 변경」을 막음). `modestbranding`은 지금 효과가 없는 옛 변수 | 그대로 |
| 18 | API로 멈춤·옮기기·0.5배·반복(`pauseVideo`, `seekTo`, `setPlaybackRate`, 끝나면 건너뛰기 지점으로) | 맞음 | IFrame API에 있는 함수. 멈춤에는 `stopVideo`가 아니라 `pauseVideo`를 권함 — 그대로 씀 | 그대로 |
| 19 | **YouTube 표시가 사라질 때를 기다렸다 멈추기**(`holdFrame`: 재생 직후 4.5초 안에 멈추면 표시가 사라진 뒤 멈춤), 멈춘 시각으로 다시 `seekTo`해 **일시정지 표시(제목 바·추천)를 지우기**, ±0.2초·막대를 그 시간 뒤에만 열기 | **애매함** | 겹치지는 않음. 그러나 일부러 YouTube 제목·채널(출처 표시)과 일시정지 화면이 멈춘 프레임에 남지 않게 하는 동작이라 III.F.2.c 「interfere with … attribution shown in embedded YouTube players」로 읽힐 수 있음 | **고치지 않음**. 덮개가 없어진 지금은 처음 4.5초 동안 YouTube 제목 바가 그대로 보임(가리지 않음). 기다렸다 멈추는 동작은 남김 |
| 20 | `firstPlayStart`: 덮개 시간만큼 앞에서 틀어 덮개가 걷힐 때 첫 시연이 보이게 | 맞음(목적은 바뀜) | `start`·`seekTo`는 문서에 있음. 덮개가 없으니 이제 「제목 바가 사라질 즈음 첫 시연」 | 그대로 |
| 21 | 화면 밖·시트 때문에 멈춤(배경 재생 안 함) | 맞음 | III.I 9(요약: 배경 플레이어 금지)에 오히려 맞춤 | 그대로 |

## 4. 바뀐 사용감(PO 확인용)

- 재생이 시작되고 처음 약 4초 동안 **YouTube 제목·채널 바와 가운데 표시**가 보인다(전에는 썸네일로 가렸다).
- 화면 밖·시트 때문에 멈췄다 돌아오면 그 사이 YouTube 일시정지 화면이 보일 수 있다.
- 영상을 누르면 이제 **YouTube가 직접 멈춤·재생**한다(전에는 소리 켜기). 「눌러서 소리 켜기」 안내는 없어졌고 소리는 도구 줄 「소리」 단추만.
- 320 폭에서 영상 상자가 200px 높이(위아래 검은 띠 약 19px씩).
- 장면 이름은 영상 아래 한 줄. 바로 가기가 있는 영상은 그 줄 높이(24px)만큼 아래가 내려갔다.
- 기본기 목록·키 작은 화면 비교 시트처럼 영상이 절반 넘게 보이지 않으면 자동 재생이 시작되지 않는다(스크롤해 보이면 시작).

## 5. 결정이 필요한 것(애매함)

1. **#9 썸네일 출처**: 재생 전 썸네일만 보일 때 「YouTube」 출처를 적을지.
2. **#19 표시를 피해 멈추기**: YouTube 제목·일시정지 표시가 멈춘 프레임에 남지 않게 하는 지금 동작을 둘지. 가장 보수적으로는 holdFrame의 기다림과 「다시 seekTo해 일시정지 표시 지우기」를 없애고, 멈추면 YouTube 일시정지 화면을 그대로 둔다(그러면 멈춘 프레임 위에 제목 바·추천이 남아 「그 장면을 멈춰 보기」 기능이 약해진다).
3. III.I 항목은 요약본으로만 읽었다. 원문을 한 번 더 확인하면 좋다.

## 6. 확인

- `tsc -b --noEmit`, `vitest`(41 파일 693개), `BASE_PATH=/monorepo/judo-log/ vite build` 통과.
- `scripts/check-video-pause.mjs` 통과. 「이어 틀 때 표시 동안 덮었다가 걷는다」 기대는 정책상 「이어 틀 때도 플레이어 앞을 덮지 않는다」로 바꿈.
- `scripts/shoot-browse.mjs` 전체 통과(320×568 비교 시트 영상 상자 286×200, 첫 문장 보임).
- `scripts/ui-check.mjs` 통과. 영상 상자 기대 높이를 `max(폭 × 9/16, 200)`으로 바꿈.
