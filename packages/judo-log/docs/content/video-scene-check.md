# 영상 장면·단계 시험 (스펙 7-3 「장면·단계 바로 가기」, 스펙 9 5장)

**「확인」 칸이 「S씨 확인」인 줄만** `src/lib/youtube.ts`의 `VIDEO_SCENES`에 싣는다(테스트 `video-scene-table.test.ts`가 표와 데이터가 같은지 본다).
「사람 확인 전」 줄은 싣지 않는다. 2026-12-15 오너 결정: 이번 시각표는 사용자 S씨가 먼저 확인하고, 확인한 줄만 앱 데이터에 싣는다.

**S씨 확인(2026-12-15)**: 44줄 중 38줄. S씨가 「맞아요」로 본 줄과, 시각은 맞고 이름만 「장면 이름 기준」으로 고친 줄(업어치기 14.00·18.00·46.00·56.50, 밭다리후리기 49.50·55.00, 안다리후리기 31.50·48.00)이다.
「사람 확인 전」 6줄은 「단계 다시 재기」에서 새로 잰 줄(밭다리후리기 12.00·12.50·12.75, 업어치기 34.00·35.50, 안다리후리기 15.00)이다.
S씨가 고칠 시각을 준 줄은 이 6줄로 옮긴 옛 단계 줄(밭다리후리기 걸기 27.50, 안다리후리기 짓기 14.00)뿐이다. 장면 줄에 적힌 0.25초 차이(예: 안뒤축후리기 11.50은 11.25부터 선명)는 S씨가 「괜찮아요」로 봤다.

**S씨 확인 파일**: 같은 폴더의 `video-scene-check.html`(개발 서버 없이 파일로 연다. 캡처는 옆 폴더 `video-scene-check/`를 상대 경로로 읽는다).
2026-12-15 두 번째 판: **「사람 확인 전」 6줄만** 줄마다 그 시각에서 시작하는 YouTube 링크, 캡처 두 장, 「맞아요 / 고칠 시각」 칸이 있고, 「S씨 확인」 38줄은 접힌 목록이다.
적은 것은 그 브라우저에 남으며(`judo-log:video-scene-check:v2`) 「결과 글로 보기」로 한 번에 옮겨 적을 수 있다. 이 표를 고치면 `node scripts/scene-check-html.mjs`로 다시 만든다.

## 장면 이름 기준 (2026-12-15 Z씨 결정)

네 영상 모두 거는 사람은 홍백 띠, 받는 사람은 검은 띠다(S씨 확인). 장면 이름은 **누구의 등이 카메라 쪽인가** 하나로 정한다.

- 「뒤에서」「뒤 가까이」「뒤 멀리」 = **거는 쪽(홍백 띠) 등 쪽**에서 찍은 판. 표 「라벨」에 「(거는 쪽 등)」을 적는다.
- 「앞에서」「앞 가까이」 = **받는 쪽(검은 띠) 등 쪽**에서 찍은 판(받는 사람 등 너머로 거는 사람 정면). 「라벨」에 「(받는 쪽 등)」.
- 「옆에서」「옆 가까이」 = 두 사람을 옆에서(누구의 등도 카메라 쪽이 아님). 「비스듬히」 = 앞·뒤 사이 비스듬한 방향(어느 쪽 등 너머인지는 「라벨」 괄호에).
  「발 가까이」 = 허리 아래만 가까이, 「반대쪽에서」「반대쪽 발」 = 같은 영상 앞 판과 좌우가 바뀐 판, 「처음」「느린 화면」은 방향과 상관없는 이름.
- 앱 이름은 이 목록 안에서만 쓴다(`SCENE_LABELS`, `src/lib/youtube.ts`). 테스트(`video-scene-table.test.ts`)가 이 표의 장면 줄마다
  앱 이름이 목록 안인지, 「뒤」로 시작하면 라벨에 「(거는 쪽 등」, 「앞」으로 시작하면 「(받는 쪽 등」이 있는지 본다. `stepMarkProblems`도 `VIDEO_SCENES`의 장면 이름을 목록으로 검사한다.
- 이 기준으로 고친 이름(S씨 확인 보고 1번): 업어치기 14.00 뒤에서 → 앞에서, 18.00 느린 화면(뒤에서 가까이) → 느린 화면(앞에서 가까이),
  56.50 앞 가까이 → 뒤 가까이, 46.00 옆 가까이 → 비스듬히 / 밭다리후리기 49.50 뒤에서 → 앞에서, 55.00 뒤 가까이 → 앞 가까이 /
  안다리후리기 31.50 뒤에서 → 앞에서, 48.00 앞 가까이 → 뒤 가까이. 안뒤축후리기는 원래 이 기준이었다(S씨 보고와 맞음). 24.50은 같은 영상 11.50 「발 가까이」와 나누려고 「반대쪽 발」.
- **업어치기 46.00 「비스듬히」**: 거는 사람(홍백 띠) 등 뒤에서 비스듬히 가까이 찍은 판이다(S씨 보고, 캡처로 다시 봄). 「옆」은 아니고(31.00 옆 가까이는 두 사람이 옆으로 나란함),
  「뒤 가까이」는 바로 뒤에서 찍은 56.50과 겹친다. 「뒤 비스듬히」는 6글자라 5글자 규칙을 넘는다. 같은 영상 9.00 「비스듬히」(S씨 「맞아요」)가 좌우만 바뀐 같은 방향(거는 쪽 등 뒤 비스듬히, 가까이)이라 이름을 맞췄다.

## 단계 다시 재기 (2026-12-15, Z씨 결정 2)

S씨 보고(단계가 잰 판에서 안 보임)에 따라 단계를 **그 동작이 보이는 판**으로 옮겨 다시 쟀다. `INTRO_CLEAN=1`, 0.25초 간격, 새 캡처는 YouTube 표시 없이 영상 프레임만이다. 새로 잰 줄은 모두 「사람 확인 전」.

| 영상 | 옮긴 판 | 잰 구간 | 단계(시각) | 옛 시각(옛 판) |
|---|---|---|---|---|
| 밭다리후리기 | 발 가까이 11.00~18.25 | 10.50~18.50 | 무너뜨리기 12.00, 짓기 12.50, 걸기 12.75 | 25.50, 26.00, 27.50(느린 화면, 허리 위만 보임) |
| 업어치기 | 옆 가까이 31.00~41.75 | 30.50~42.00 | 짓기 34.00, 걸기 35.50 | 21.50, 22.00(느린 화면, 받는 사람 등 너머라 다리가 가림) |
| 안다리후리기 | 느린 화면 10.50~(같은 판) | 13.50~16.00 | 짓기 15.00 | 14.00(일렀음) |

- 밭다리후리기 **무너뜨리기 12.00은 확신이 없다.** 이 판은 허리 아래만 보여 「상대를 오른쪽 뒤 모서리로 기울여」는 화면에 없다. 무너뜨리기와 함께 일어나는
  거는 사람 왼발 내딛기(11.75 두 발 모두 받는 사람 뒤, 12.00 왼발이 공중에서 받는 사람 발 옆으로)를 골랐다. 받는 사람 체중이 한 발에 실린 것이 보이는 첫 프레임은
  다른 발 뒤꿈치가 들리는 12.75(걸기와 같은 프레임)다. Z씨 결정대로 단계 세 개를 이 판에 두었다.
- 업어치기 짓기는 가이드 「짓기(쓰쿠리) 1: 오른발을 상대 오른발 앞에 놓으며 두 손으로 들어 올리기 시작」인데 이 판은 발이 화면 아래로 잘려 손과 몸 돌림으로 골랐다.
  걸기는 「두 손으로 들어 올리며 상체를 앞으로 숙이고」가 처음 보이는 35.50(S씨 「등에 업기 35.5」와 같은 프레임). 단계 이름은 가이드 단계 머리말(짓기·걸기) 그대로다.
- 옛 단계 줄 캡처(업어치기 21.25~22.00, 밭다리후리기 25.25~27.50, 안다리후리기 14.00)는 지웠다.

## 방법

- 도구: `scripts/video-intro-check.mjs`(헤드리스 Chrome, 실제 YouTube, 앱과 같은 playerVars, 멈춘 채 seekTo 뒤 찍기).
  `INTRO_EVERY=0.5`로 영상 전체를 0.5초 간격, 느린 화면 후보 구간은 `INTRO_EVERY=0.25 INTRO_FROM= INTRO_TO=`로 0.25초 간격.
  업어치기·밭다리후리기·안다리후리기는 2026-12-13 01:41~02:22Z, 안뒤축후리기는 2026-12-15.
- **`INTRO_CLEAN=1`(2026-12-15 더함)**: 멈춤 화면의 YouTube 표시(가운데 재생 단추·「동영상 더보기」·로고)가 발을 덮어 닿는 순간이 안 보였다.
  측정용 헤드리스 Chrome에서만 웹 보안을 끄고 iframe 안 표시 층을 숨겨 영상 프레임만 찍는다(앱 화면은 그대로). 안뒤축후리기 캡처는 모두 이렇게 찍었다.
  기존 세 영상 캡처에는 YouTube 표시가 겹쳐 있다.
- **장면**: 카메라 방향(옆·뒤·앞·발 가까이 등)이나 속도가 바뀌는 첫 프레임. 「직전 캡처」가 근거(0.5초 앞).
  화면이 하얗게 넘어가는 장면 전환은 직전 캡처가 흰 화면이다. 같은 방향에서 다시 시연하는 것(카메라가 그대로)은 장면으로 세지 않았다.
- **속도(느린 화면)**: 0.25초 간격으로 받는 사람이 공중에 있는 시간을 쟀다. 각 영상 첫 시연(보통 속도)은 0.5초 안팎이다.
  | 영상 | 첫 시연(보통) | 느린 화면 후보 | 판단 |
  |---|---|---|---|
  | 업어치기 | 6.0→6.5초, 약 0.5초 | 뒤에서 가까이 22.0→23.75초, 약 1.75초 / 옆에서 가까이 36.25→37.5초, 약 1.25초 | 18.0~26.5 느린 화면, 31.0~41.5 후보 |
  | 밭다리후리기 | 7.75→8.25초, 약 0.5초 | 가까이 28.25→29.5초, 약 1.25초 | 24.0~36.5 느린 화면 |
  | 안다리후리기 | 8.0→8.5초, 약 0.5초 | 발 가까이 16.25→17.25초, 약 1초 | 10.5~20.5 느린 화면 |
  | 안뒤축후리기 | 8.0→8.5초, 약 0.5초 / 반대쪽 옆 21.75→22.0초 | 발 가까이 15.0→15.75초, 약 0.75초 / 반대쪽 발 가까이 28.25→29.25초, 약 1초 | 11.5~19.0, 24.5~31.5 느린 화면 후보(보통보다 조금 느리다. 확실하지 않아 라벨에 「후보」) |
- **단계**: 느린 화면(후보) 구간의 0.25초 캡처에서(2026-12-15부터는 **그 동작이 보이는 판**에서, 위 「단계 다시 재기」) 그 기술 가이드 단계 문장(`docs/content/technique-guides.json` `entry.steps`)이 처음 보이는 프레임. 라벨은 단계 머리말만.
  **원문의 해석이다.** 「무엇이 보였나」 칸이 판단 근거이고, 직전 캡처는 0.25초 앞.
- **가이드 단계가 없는 기술**(스펙 9-3-3, 2026-12-15 Z씨 결정): 단계 자리는 하나만 두고, 이름은 발기술 「닿는 순간」(발이 상대 발에 닿는 첫 프레임),
  손·허리기술 「거는 순간」(상대가 발에서 뜨기 시작하는 프레임). 누워메치기·굳히기는 장면만. 가이드 단계가 있으면 그 머리말을 따른다(안뒤축후리기는 「걸기」).
  검사는 `stepMarkProblems`(`src/lib/youtube.ts`), 테스트가 `VIDEO_SCENES` 전체에 돌린다.
- **앱 이름**(스펙 9-3-1): 앱에 싣는 짧은 이름, 5글자 이하(공백 포함, `MARK_LABEL_MAX`). 긴 이름(「느린 화면(뒤에서 가까이)」)은 표의 「라벨」에 남긴다.
  느린 화면으로 판단한 장면은 「느린 화면」, 후보는 방향 이름(「옆 가까이」「발 가까이」)으로 둔다.
- **바로 가기**(2026-12-15 Z씨 결정): 표 「바로 가기」 칸이 「바로 가기」인 장면만 `isShortcut`. 안뒤축후리기는 후보를 11.50 → 「반대쪽 발」 24.50으로 바꿨고(S씨: 발이 닿는 순간이 크게 보임),
  업어치기 31.00·안다리후리기 36.50은 S씨가 「쓸모 있어요」로 봤다. 밭다리후리기는 단계 세 개를 그대로 두고 장면 바로 가기를 달지 않는다(11.00은 「후보(달지 않음)」).
- **바로 가기 후보**(처음 고를 때의 규칙, 스펙 9-2-2, 영상당 하나): 「발 가까이」가 있으면 그것. 단계 자리가 이미 들어 있는 장면이 아닌 첫 「발 가까이」를 골라 단계와 다른 방향을 하나 더 보게 했다.
  「발 가까이」가 없는 업어치기는 단계 장면(뒤에서)과 다른 옆 방향의 느린 화면 후보 「옆 가까이」. **오너가 고르는 칸이라 후보로만 적었다.**
  | 영상 | 후보 | 다른 안 |
  |---|---|---|
  | 안뒤축후리기 | 발 가까이 11.50(거는 사람 쪽) | 발 가까이 24.50(반대쪽. 짓기·걸기가 이 장면 안이고 발이 가장 잘 보인다) |
  | 업어치기 | 옆 가까이 31.00 | 느린 화면 18.00(스펙 9 시험 화면 「짓기 · 걸기 · 느린 화면」. 짓기·걸기가 이 장면 안) |
  | 밭다리후리기 | 발 가까이 11.00 | 발 가까이 42.00. **단계가 3개(무너뜨리기·짓기·걸기)라 `MAX_SHORTCUTS` 3에 차서 바로 가기 장면은 줄에 안 나온다**(넘치면 단계 먼저). 막대 눈금으로만 남는다 |
  | 안다리후리기 | 발 가까이 36.50 | 느린 화면 10.50(짓기·걸기가 이 장면 안) |

## 안뒤축후리기 (`3Jb3tZvr9Ng`, 91.8초, 인트로 5.5초)

- 0~59.5초를 0.5초 간격으로, 6.0~9.0·12.0~16.5·20.0~23.0·25.0~30.0을 0.25초 간격으로 찍었다(`INTRO_CLEAN=1`).
- 거는 사람은 홍백 띠, 받는 사람은 검은 띠(첫 시연 8.25초에 검은 띠가 넘어간다).
- **걸기 28.00** (반대쪽 발 가까이 판): 스펙 9 5장 「닿는 순간」 규칙대로 골랐다. 발바닥이 상대 뒤꿈치에 닿는 프레임이 있는 판은 넷이다.
  | 판 | 닿는 프레임 | 고르지 않은 까닭 |
  |---|---|---|
  | 처음(옆에서, 전신, 보통 속도) | 7.75 무렵 | 전신이라 발이 작고 보통 속도 |
  | 발 가까이(거는 사람 쪽 비스듬히 뒤, 느린 화면 후보) | 14.50~14.75 무렵 | 닿는 곳이 거는 사람 다리에 가린다 |
  | 반대쪽 옆에서(전신, 보통 속도) | 21.25~21.50 무렵 | 전신이라 발이 작고 보통 속도 |
  | **반대쪽 발 가까이(받는 사람 쪽 비스듬히, 느린 화면 후보)** | **28.00** | 고름: 발이 크게 보이고 네 판 중 가장 느리다 |
  27.75에는 거는 사람 오른발이 공중에 있고, 28.00에 받는 사람 발 뒤꿈치 뒤에 닿아 있으며, 28.25에 그 발이 쓸려 뜬다. 0.25초 칸이라 실제 첫 닿음은 27.75~28.00 사이일 수 있다.
  받는 사람의 어느 발(오른발·왼발)인지는 화면 방향으로 단정하지 않았다(사람 확인).
- **짓기 27.50** (같은 판): 「왼발을 축으로 서요」. 27.25에는 두 발이 매트에 있고, 27.50에 왼발 하나로 서며 오른발이 뜬다.
- **무너뜨리기: 비움.** 「상대 오른 소매를 끌어당기며 오른쪽 뒤 모서리로 기울여요」가 보여야 하는데, 걸기·짓기를 잰 판은 허리 아래 가까이라 소매와 받는 사람 상체 기울기가 화면 밖이다.
  전신이 보이는 판(처음 5.50~, 반대쪽 옆에서 19.50~)은 보통 속도라 0.25초 칸에서 기울기 「시작」 프레임을 하나로 집을 수 없었다. 단계가 다른 판에 흩어지면 바로 가기 단추가 서로 다른 판을 오가는 문제도 있다.
- 장면 「뒤에서」「앞에서」: 32.00은 거는 사람 등이 보이고(받는 사람이 화면 안쪽), 47.50은 받는 사람 등 너머로 거는 사람 정면이 보인다. 이것이 네 영상 공통 「장면 이름 기준」이 됐다.

## 한계

- **영상의 60초 남짓까지만 봤다.** 헤드리스 Chrome에서는 플레이어가 60초 언저리를 넘어 재생·이동하지 못한다(시작 지점을 61초로 줘도 61초에 멈춤, 9라운드에 본 현상과 같다).
  업어치기 79.9초 중 0~60.5, 밭다리후리기 104.7초 중 0~60.5, 안다리후리기 87.6초 중 0~59.5, 안뒤축후리기 91.8초 중 0~59.5.
  안뒤축후리기는 `INTRO_FROM=55`에서 59.5 뒤 61.0으로 건너뛰어 멈췄고, `INTRO_FROM=62`는 62.0에 멈춘 채 검은 화면이었다. 뒷부분 장면은 실제 기기에서 봐야 한다.
- 기존 세 영상 캡처에는 멈춤 화면 위 YouTube 표시(재생 단추·「동영상 더보기」)가 겹쳐 있다. 그 아래 프레임은 보인다.
- 「뒤에서」「앞에서」는 위 「장면 이름 기준」대로다(2026-12-15부터. 그 전에는 화면에 보이는 대로 적어 영상마다 달랐다).
- **YouTube 링크는 정수 초다.** `&t=`가 소수를 받지 않아 표 시각을 내림한 초부터 시작한다(예: 걸기 28.00 → 28초, 안다리후리기 걸기 15.75 → 15초). 그래서 링크는 표 시각보다 최대 0.75초 앞에서 시작한다.
  표의 0.25초 단위 시각은 그대로 둔다(`VIDEO_SCENES`는 0.25초 단위).

## 찾지 못한 단계

- 업어치기 무너뜨리기: 처음 잰 느린 화면은 허리 아래 뒤 화면이라 손·상체가 보이지 않았다(18.0~21.25초). 단계를 옮긴 옆 가까이 판(31.00~)에서는 다시 찾지 않았다(Z씨 결정은 두 줄을 옮기는 것).
- 안다리후리기 무너뜨리기: 느린 화면이 발만 보이는 화면이라 기울기가 보이지 않는다(10.5~13.75초).
- 안뒤축후리기 무너뜨리기: 위 「안뒤축후리기」 참고(걸기 판은 허리 아래, 전신 판은 보통 속도).

## 표 (44줄: 안뒤축후리기 10, 업어치기 12, 밭다리후리기 11, 안다리후리기 11)

「앱 이름」은 앱에 실을 때의 짧은 이름. 「바로 가기」 칸의 「바로 가기」는 앱에 `isShortcut`으로 싣는 장면, 「후보(달지 않음)」는 후보였지만 달지 않은 장면이다. 「확인」 칸은 「S씨 확인」 또는 「사람 확인 전」.

| 영상 | 종류 | 라벨 | 앱 이름 | 시각(초) | 링크(정수 초) | 캡처 | 직전 캡처 | 무엇이 보였나 | 바로 가기 | 확인 |
|---|---|---|---|---|---|---|---|---|---|---|
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 처음 | 처음 | 5.50 | [5초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=5s) | [캡처](video-scene-check/3Jb3tZvr9Ng-5.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-5.00.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 발 가까이(느린 화면 후보) | 발 가까이 | 11.50 | [11초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=11s) | [캡처](video-scene-check/3Jb3tZvr9Ng-11.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-11.00.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 반대쪽 옆에서 | 반대쪽에서 | 19.50 | [19초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=19s) | [캡처](video-scene-check/3Jb3tZvr9Ng-19.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-19.00.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 반대쪽 발 가까이(느린 화면 후보) | 반대쪽 발 | 24.50 | [24초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=24s) | [캡처](video-scene-check/3Jb3tZvr9Ng-24.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-24.00.jpg) | - | 바로 가기 | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 단계 | 짓기 | 짓기 | 27.50 | [27초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=27s) | [캡처](video-scene-check/3Jb3tZvr9Ng-27.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-27.25.jpg) | 거는 사람(홍백 띠)이 왼발 하나로 서고 오른발이 매트에서 뜸 | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 단계 | 걸기 | 걸기 | 28.00 | [28초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=28s) | [캡처](video-scene-check/3Jb3tZvr9Ng-28.00.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-27.75.jpg) | 거는 사람 오른발바닥이 받는 사람 발 뒤꿈치 뒤에 닿음(28.25에 그 발이 쓸려 뜸) | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 뒤에서(거는 쪽 등) | 뒤에서 | 32.00 | [32초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=32s) | [캡처](video-scene-check/3Jb3tZvr9Ng-32.00.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-31.50.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 뒤에서 가까이(거는 쪽 등) | 뒤 가까이 | 37.50 | [37초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=37s) | [캡처](video-scene-check/3Jb3tZvr9Ng-37.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-37.00.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 앞에서(받는 쪽 등) | 앞에서 | 47.50 | [47초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=47s) | [캡처](video-scene-check/3Jb3tZvr9Ng-47.50.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-47.00.jpg) | - | - | S씨 확인 |
| 안뒤축후리기 (`3Jb3tZvr9Ng`) | 장면 | 앞에서 가까이(받는 쪽 등) | 앞 가까이 | 52.00 | [52초부터](https://www.youtube.com/watch?v=3Jb3tZvr9Ng&t=52s) | [캡처](video-scene-check/3Jb3tZvr9Ng-52.00.jpg) | [직전](video-scene-check/3Jb3tZvr9Ng-51.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 처음 | 처음 | 4.50 | [4초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=4s) | [캡처](video-scene-check/zIq0xI0ogxk-4.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-4.00.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 비스듬히 가까이 | 비스듬히 | 9.00 | [9초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=9s) | [캡처](video-scene-check/zIq0xI0ogxk-9.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-8.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 앞에서(받는 쪽 등) | 앞에서 | 14.00 | [14초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=14s) | [캡처](video-scene-check/zIq0xI0ogxk-14.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-13.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 느린 화면(앞에서 가까이, 받는 쪽 등) | 느린 화면 | 18.00 | [18초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=18s) | [캡처](video-scene-check/zIq0xI0ogxk-18.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-17.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 옆에서 | 옆에서 | 27.00 | [27초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=27s) | [캡처](video-scene-check/zIq0xI0ogxk-27.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-26.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 옆에서 가까이(느린 화면 후보) | 옆 가까이 | 31.00 | [31초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=31s) | [캡처](video-scene-check/zIq0xI0ogxk-31.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-30.50.jpg) | - | 바로 가기 | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 단계 | 짓기 | 짓기 | 34.00 | [34초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=34s) | [캡처](video-scene-check/zIq0xI0ogxk-34.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-33.75.jpg) | 거는 사람(홍백 띠)이 받는 사람 쪽으로 다가서며 두 손을 들어 올리고 몸을 돌리기 시작(33.75에는 맞잡고 선 채). 발은 화면 아래로 잘림 | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 단계 | 걸기 | 걸기 | 35.50 | [35초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=35s) | [캡처](video-scene-check/zIq0xI0ogxk-35.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-35.25.jpg) | 받는 사람을 등에 업은 채 거는 사람 상체가 앞으로 숙여지기 시작(35.25는 업고 선 자세, 35.75~36.00에 받는 사람이 떠 어깨 너머로) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서 멀리(거는 쪽 등) | 뒤 멀리 | 42.50 | [42초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=42s) | [캡처](video-scene-check/zIq0xI0ogxk-42.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-42.00.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 비스듬히 가까이(거는 쪽 등 뒤 비스듬히) | 비스듬히 | 46.00 | [46초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=46s) | [캡처](video-scene-check/zIq0xI0ogxk-46.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-45.50.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서(거는 쪽 등) | 뒤에서 | 51.50 | [51초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=51s) | [캡처](video-scene-check/zIq0xI0ogxk-51.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-51.00.jpg) | - | - | S씨 확인 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서 가까이(거는 쪽 등) | 뒤 가까이 | 56.50 | [56초부터](https://www.youtube.com/watch?v=zIq0xI0ogxk&t=56s) | [캡처](video-scene-check/zIq0xI0ogxk-56.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-56.00.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 처음 | 처음 | 5.50 | [5초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=5s) | [캡처](video-scene-check/c-A_nP7mKAc-5.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-5.00.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 발 가까이 | 발 가까이 | 11.00 | [11초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=11s) | [캡처](video-scene-check/c-A_nP7mKAc-11.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-10.50.jpg) | - | 후보(달지 않음) | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 무너뜨리기 | 무너뜨리기 | 12.00 | [12초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=12s) | [캡처](video-scene-check/c-A_nP7mKAc-12.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-11.75.jpg) | 거는 사람 왼발이 받는 사람 발 옆으로 내디뎌지는 중. 허리 아래 판이라 받는 사람 상체 기울기는 안 보임(확신 없음, 사람 확인) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 짓기 | 짓기 | 12.50 | [12초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=12s) | [캡처](video-scene-check/c-A_nP7mKAc-12.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-12.25.jpg) | 거는 사람이 왼발 하나로 서고 오른발이 매트에서 뜸(12.25에는 오른발 앞꿈치가 아직 매트에) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 걸기 | 걸기 | 12.75 | [12초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=12s) | [캡처](video-scene-check/c-A_nP7mKAc-12.75.jpg) | [직전](video-scene-check/c-A_nP7mKAc-12.50.jpg) | 거는 사람 오른다리가 앞으로 크게 휘둘러 올라감(13.00~13.25에 받는 사람 한 발이 매트에서 뜸) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 옆에서 | 옆에서 | 18.50 | [18초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=18s) | [캡처](video-scene-check/c-A_nP7mKAc-18.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-18.00.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 느린 화면(가까이) | 느린 화면 | 24.00 | [24초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=24s) | [캡처](video-scene-check/c-A_nP7mKAc-24.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-23.50.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 뒤에서(거는 쪽 등) | 뒤에서 | 37.00 | [37초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=37s) | [캡처](video-scene-check/c-A_nP7mKAc-37.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-36.50.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 발 가까이 | 발 가까이 | 42.00 | [42초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=42s) | [캡처](video-scene-check/c-A_nP7mKAc-42.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-41.50.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 앞에서(받는 쪽 등) | 앞에서 | 49.50 | [49초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=49s) | [캡처](video-scene-check/c-A_nP7mKAc-49.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-49.00.jpg) | - | - | S씨 확인 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 앞에서 가까이(받는 쪽 등) | 앞 가까이 | 55.00 | [55초부터](https://www.youtube.com/watch?v=c-A_nP7mKAc&t=55s) | [캡처](video-scene-check/c-A_nP7mKAc-55.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-54.50.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 처음 | 처음 | 5.50 | [5초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=5s) | [캡처](video-scene-check/0itJFhV9pDQ-5.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-5.00.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 느린 화면(발 가까이) | 느린 화면 | 10.50 | [10초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=10s) | [캡처](video-scene-check/0itJFhV9pDQ-10.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-10.00.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 단계 | 짓기 | 짓기 | 15.00 | [15초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=15s) | [캡처](video-scene-check/0itJFhV9pDQ-15.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-14.75.jpg) | 거는 사람 오른발이 받는 사람 두 발 사이에 디뎌져 두 발이 매트에(14.75에는 그 발이 움직이는 중이라 흐림) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 단계 | 걸기 | 걸기 | 15.75 | [15초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=15s) | [캡처](video-scene-check/0itJFhV9pDQ-15.75.jpg) | [직전](video-scene-check/0itJFhV9pDQ-15.50.jpg) | 오른다리로 상대 왼다리를 안쪽에서 후림 | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 옆에서 | 옆에서 | 21.00 | [21초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=21s) | [캡처](video-scene-check/0itJFhV9pDQ-21.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-20.50.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 비스듬히 가까이 | 비스듬히 | 26.00 | [26초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=26s) | [캡처](video-scene-check/0itJFhV9pDQ-26.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-25.50.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 앞에서(받는 쪽 등) | 앞에서 | 31.50 | [31초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=31s) | [캡처](video-scene-check/0itJFhV9pDQ-31.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-31.00.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 발 가까이 | 발 가까이 | 36.50 | [36초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=36s) | [캡처](video-scene-check/0itJFhV9pDQ-36.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-36.00.jpg) | - | 바로 가기 | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 뒤에서(거는 쪽 등) | 뒤에서 | 43.50 | [43초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=43s) | [캡처](video-scene-check/0itJFhV9pDQ-43.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-43.00.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 뒤에서 가까이(거는 쪽 등) | 뒤 가까이 | 48.00 | [48초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=48s) | [캡처](video-scene-check/0itJFhV9pDQ-48.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-47.50.jpg) | - | - | S씨 확인 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 옆에서 | 옆에서 | 57.50 | [57초부터](https://www.youtube.com/watch?v=0itJFhV9pDQ&t=57s) | [캡처](video-scene-check/0itJFhV9pDQ-57.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-57.00.jpg) | - | - | S씨 확인 |
