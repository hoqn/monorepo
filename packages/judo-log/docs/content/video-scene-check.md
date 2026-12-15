# 영상 장면·단계 시험 (스펙 7-3 「장면·단계 바로 가기」, 5순위)

**모든 줄이 「사람 확인 전」이다.** 오너(유도 수련자)가 한 번 본 줄만 `src/lib/youtube.ts`의 `VIDEO_SCENES`에 싣는다. 지금 `VIDEO_SCENES`는 비어 있고,
비어 있으면 상세에 단계·장면 줄이 없다. 캡처를 나란히 보려면 같은 폴더의 `video-scene-check.html`을 연다(캡처는 `video-scene-check/`).

## 방법

- 도구: `scripts/video-intro-check.mjs`(헤드리스 Chrome, 실제 YouTube, 앱과 같은 playerVars, 멈춘 채 seekTo 뒤 찍기).
  `INTRO_EVERY=0.5`로 영상 전체를 0.5초 간격, 느린 화면 후보 구간은 `INTRO_EVERY=0.25 INTRO_FROM= INTRO_TO=`로 0.25초 간격. 2026-12-13 01:41~02:22Z, 그 사이 잠자기 없음(`pmset -g log`).
- **장면**: 카메라 방향(옆·뒤·앞·발 가까이 등)이나 속도가 바뀌는 첫 프레임. 「직전 캡처」가 근거(0.5초 앞).
  화면이 하얗게 넘어가는 장면 전환은 직전 캡처가 흰 화면이다. 같은 방향에서 다시 시연하는 것(카메라가 그대로)은 장면으로 세지 않았다.
- **속도(느린 화면)**: 0.25초 간격으로 받는 사람이 공중에 있는 시간을 쟀다. 각 영상 첫 시연(보통 속도)은 0.5초 안팎이다.
  | 영상 | 첫 시연(보통) | 느린 화면 후보 | 판단 |
  |---|---|---|---|
  | 업어치기 | 6.0→6.5초, 약 0.5초 | 뒤에서 가까이 22.0→23.75초, 약 1.75초 / 옆에서 가까이 36.25→37.5초, 약 1.25초 | 18.0~26.5 느린 화면, 31.0~41.5 후보 |
  | 밭다리후리기 | 7.75→8.25초, 약 0.5초 | 가까이 28.25→29.5초, 약 1.25초 | 24.0~36.5 느린 화면 |
  | 안다리후리기 | 8.0→8.5초, 약 0.5초 | 발 가까이 16.25→17.25초, 약 1초 | 10.5~20.5 느린 화면 |
  세 영상 모두 느린 화면 구간이 있어 **단계 줄은 접지 않았다**(스펙: 느린 화면이 없는 영상이 많으면 접는다).
- **단계**: 느린 화면 구간의 0.25초 캡처에서 그 기술 가이드 단계 문장(`docs/content/technique-guides.json` `entry.steps`)이 처음 보이는 프레임. 라벨은 단계 머리말만.
  **원문의 해석이다.** 「무엇이 보였나」 칸이 판단 근거이고, 직전 캡처는 0.25초 앞.
- **가이드 단계가 없는 기술**(스펙 9-3-3, 2026-12-15 Z씨 결정): 단계 자리는 하나만 두고, 이름은 발기술 「닿는 순간」(발이 상대 발에 닿는 첫 프레임),
  손·허리기술 「거는 순간」(상대가 발에서 뜨기 시작하는 프레임). 누워메치기·굳히기는 장면만. 가이드 단계가 있으면 그 머리말을 따른다(안뒤축후리기는 「걸기」).
  검사는 `stepMarkProblems`(`src/lib/youtube.ts`), 테스트가 `VIDEO_SCENES` 전체에 돌린다.

## 한계

- **영상의 60초 남짓까지만 봤다.** 헤드리스 Chrome에서는 플레이어가 60초 언저리를 넘어 재생·이동하지 못한다(시작 지점을 61초로 줘도 61초에 멈춤, 9라운드에 본 현상과 같다).
  업어치기 79.9초 중 0~60.5, 밭다리후리기 104.7초 중 0~60.5, 안다리후리기 87.6초 중 0~59.5. 뒷부분 장면은 실제 기기에서 봐야 한다.
- 캡처에는 멈춤 화면 위 YouTube 표시(재생 단추·「동영상 더보기」)가 겹쳐 있다. 그 아래 프레임은 보인다.
- 「뒤에서」·「옆에서」는 화면에 보이는 대로 적었다. 누구의 뒤인지(거는 사람·받는 사람)는 사람이 확인한다.

## 찾지 못한 단계

- 업어치기 무너뜨리기: 느린 화면이 허리 아래 뒤 화면이라 손·상체가 보이지 않는다(18.0~21.25초).
- 안다리후리기 무너뜨리기: 느린 화면이 발만 보이는 화면이라 기울기가 보이지 않는다(10.5~13.75초).

## 표 (34줄: 업어치기 12, 밭다리후리기 11, 안다리후리기 11)

| 영상 | 종류 | 라벨 | 시각(초) | 캡처 | 직전 캡처 | 무엇이 보였나 | 확인 |
|---|---|---|---|---|---|---|---|
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 처음 | 4.50 | [캡처](video-scene-check/zIq0xI0ogxk-4.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-4.00.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 비스듬히 가까이 | 9.00 | [캡처](video-scene-check/zIq0xI0ogxk-9.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-8.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서 | 14.00 | [캡처](video-scene-check/zIq0xI0ogxk-14.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-13.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 느린 화면(뒤에서 가까이) | 18.00 | [캡처](video-scene-check/zIq0xI0ogxk-18.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-17.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 옆에서 | 27.00 | [캡처](video-scene-check/zIq0xI0ogxk-27.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-26.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 옆에서 가까이(느린 화면 후보) | 31.00 | [캡처](video-scene-check/zIq0xI0ogxk-31.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-30.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서 멀리 | 42.50 | [캡처](video-scene-check/zIq0xI0ogxk-42.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-42.00.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 옆에서 가까이 | 46.00 | [캡처](video-scene-check/zIq0xI0ogxk-46.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-45.50.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 뒤에서 | 51.50 | [캡처](video-scene-check/zIq0xI0ogxk-51.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-51.00.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 장면 | 앞에서 가까이 | 56.50 | [캡처](video-scene-check/zIq0xI0ogxk-56.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-56.00.jpg) | - | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 단계 | 짓기 | 21.50 | [캡처](video-scene-check/zIq0xI0ogxk-21.50.jpg) | [직전](video-scene-check/zIq0xI0ogxk-21.25.jpg) | 다리가 돌며 허리가 낮아지기 시작 | 사람 확인 전 |
| 업어치기 (`zIq0xI0ogxk`) | 단계 | 걸기 | 22.00 | [캡처](video-scene-check/zIq0xI0ogxk-22.00.jpg) | [직전](video-scene-check/zIq0xI0ogxk-21.75.jpg) | 받는 사람이 어깨 위로 들림 | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 처음 | 5.50 | [캡처](video-scene-check/c-A_nP7mKAc-5.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-5.00.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 발 가까이 | 11.00 | [캡처](video-scene-check/c-A_nP7mKAc-11.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-10.50.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 옆에서 | 18.50 | [캡처](video-scene-check/c-A_nP7mKAc-18.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-18.00.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 느린 화면(가까이) | 24.00 | [캡처](video-scene-check/c-A_nP7mKAc-24.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-23.50.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 뒤에서 | 37.00 | [캡처](video-scene-check/c-A_nP7mKAc-37.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-36.50.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 발 가까이 | 42.00 | [캡처](video-scene-check/c-A_nP7mKAc-42.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-41.50.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 뒤에서 | 49.50 | [캡처](video-scene-check/c-A_nP7mKAc-49.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-49.00.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 장면 | 뒤에서 가까이 | 55.00 | [캡처](video-scene-check/c-A_nP7mKAc-55.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-54.50.jpg) | - | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 무너뜨리기 | 25.50 | [캡처](video-scene-check/c-A_nP7mKAc-25.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-25.25.jpg) | 받는 사람 상체가 뒤로 기울기 시작 | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 짓기 | 26.00 | [캡처](video-scene-check/c-A_nP7mKAc-26.00.jpg) | [직전](video-scene-check/c-A_nP7mKAc-25.75.jpg) | 왼발로 서고 오른다리가 뜨기 시작 | 사람 확인 전 |
| 밭다리후리기 (`c-A_nP7mKAc`) | 단계 | 걸기 | 27.50 | [캡처](video-scene-check/c-A_nP7mKAc-27.50.jpg) | [직전](video-scene-check/c-A_nP7mKAc-27.25.jpg) | 오른다리로 뒤에서 후려 올림 | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 처음 | 5.50 | [캡처](video-scene-check/0itJFhV9pDQ-5.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-5.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 느린 화면(발 가까이) | 10.50 | [캡처](video-scene-check/0itJFhV9pDQ-10.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-10.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 옆에서 | 21.00 | [캡처](video-scene-check/0itJFhV9pDQ-21.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-20.50.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 비스듬히 가까이 | 26.00 | [캡처](video-scene-check/0itJFhV9pDQ-26.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-25.50.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 뒤에서 | 31.50 | [캡처](video-scene-check/0itJFhV9pDQ-31.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-31.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 발 가까이 | 36.50 | [캡처](video-scene-check/0itJFhV9pDQ-36.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-36.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 뒤에서 | 43.50 | [캡처](video-scene-check/0itJFhV9pDQ-43.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-43.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 앞에서 가까이 | 48.00 | [캡처](video-scene-check/0itJFhV9pDQ-48.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-47.50.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 장면 | 옆에서 | 57.50 | [캡처](video-scene-check/0itJFhV9pDQ-57.50.jpg) | [직전](video-scene-check/0itJFhV9pDQ-57.00.jpg) | - | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 단계 | 짓기 | 14.00 | [캡처](video-scene-check/0itJFhV9pDQ-14.00.jpg) | [직전](video-scene-check/0itJFhV9pDQ-13.75.jpg) | 오른발이 상대 두 다리 사이로 들어와 디딤 | 사람 확인 전 |
| 안다리후리기 (`0itJFhV9pDQ`) | 단계 | 걸기 | 15.75 | [캡처](video-scene-check/0itJFhV9pDQ-15.75.jpg) | [직전](video-scene-check/0itJFhV9pDQ-15.50.jpg) | 오른다리로 상대 왼다리를 안쪽에서 후림 | 사람 확인 전 |
