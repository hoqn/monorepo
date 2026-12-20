# HANDOFF.md

새 세션이 이 패키지를 이어받을 때 먼저 읽는 문서. 디자인 시스템 규칙은 `AGENTS.md`,
제품 기획은 `docs/integrated-plan.md`(통합 앱 「매트밖」, 최신)와
`docs/product-spec.md`(통합 전 복습 앱), 화면 스펙은 `docs/design-proposal.md`에 있다.

---

## 1. 지금 상태

`hoqn/monorepo`의 `packages/judo-log`. Astryx 기반 React + **TypeScript** 앱.
**통합 앱(가칭 「매트밖」) 0단계(통합 기반)에 디자인 3라운드, 4라운드(기술 가이드·사범님께 물을 것 최소판·
영상 자동 재생), 5라운드(디자인 엔지니어링 다듬기: 움직임·안전 영역·안전 카드 접기), 6라운드(대련 한 장 계획 U1~U3:
데이터 모델·Dock 순위·이번 주 계획 카드·계획 만들기), 7라운드(회고 연결 U4·입문자 용어 풀이·YouTube 표시 가리기),
디자인 라운드 6(apple-design 점검: 이번 주 세 층·누르는 높이 44px·영상 준비 중·끌어 닫는 시트·흐름 움직임), 9라운드(막는 법 자료·대련 계획 심상 카드·영상 시작 지점 실측·쓰리테와 히키테 풀이), 10라운드(영상 첫 재생 지점·기록 고치기·기술 없이 기록·최근 8주 리듬과 쉬는 주·복귀), 스펙 7 기술 찾아보기(최근 본 기술·한눈에 카드·낱말 풀이·영상 도구·헷갈리는 기술 나란히 보기, 장면·단계 바로 가기 시험), 스펙 8 첫 주 흐름(2~6: 정리는 정리에서 끝내기·말 고치기·첫 사용·기록 고치기 세부·「다시 볼래요」)과 기술 찾아보기 2차 다듬기(1~6과 Z씨 결정들), 서비스 워커 갱신·화면 이동 스크롤 규칙, 헷갈리는 기술 「무엇이 다른지」 채우기(가이드 24개), 3차 써 보기 반영(편집 메모·출처 괄호 정리, 낱말 밑줄 항목마다, 머리 한 줄)까지 얹은 상태**다
(첫 주 흐름 브랜치 `hoqn/judo-first-week`, origin/main `82517ac` 위. 10라운드 브랜치 `hoqn/judo-records-rhythm`, 그 앞 9라운드 `hoqn/judo-defense-imagery`. 그 앞은 `feat/judo-design-r6`, 그 아래 `feat/judo-sparring-plan` → `feat/judo-polish` → `feat/judo-guides` → `feat/judo-design-pass`).
디자인 라운드 6의 진단·대안 비교·결정은 `docs/design-round6.md`.
대련 계획 설계는 `docs/design-round4-sparring-plan.md`(4라운드 디자이너)다.
judo 사전 앱의 기술·영상·용어·기본기를 이 패키지 안으로 옮겼고, 화면은 「이번 주 · 기술」 두 목적지 +
하단 Dock + 톱니 시트다. 상태는 localStorage(`judo-log:state:v2`)에 저장된다.

```bash
pnpm install                  # 저장소 루트에서
pnpm --filter @hoqn/judo-log dev
pnpm --filter @hoqn/judo-log test       # vitest. 마이그레이션·주 버튼 규칙·라우터·기술 DB
pnpm --filter @hoqn/judo-log build      # 커밋 전 반드시 통과시킬 것
pnpm --filter @hoqn/judo-log exec astryx doctor
node packages/judo-log/scripts/ui-check.mjs      # dev 서버 떠 있을 때. 가로 넘침·영상 16:9(320·375·768·1280)
node packages/judo-log/scripts/shoot-r4.mjs      # 4라운드 스크린샷 다시 찍기(docs/design-pass/r4-*.png)
node packages/judo-log/scripts/shoot-r5.mjs after   # 5라운드 전후(before|after)·움직임 프레임(frames, 지속시간·이징 출력)
node packages/judo-log/scripts/shoot-r6.mjs      # 6라운드 대련 계획 스크린샷(r6-*.png) + 경로별 탭 수 실측(5탭 넘으면 실패)
node packages/judo-log/scripts/shoot-r7.mjs      # 7라운드 회고 연결 스크린샷(r7-*.png) + 탭 수 + 빠른 기록 → 이번 주 제안까지 끝에서 끝까지(안 뜨면 실패)
node packages/judo-log/scripts/shoot-r8.mjs before|after   # 디자인 라운드 6 전후 전 화면(r8-*.png) + 이번 주 본문 높이
node packages/judo-log/scripts/shoot-r8.mjs motion   # 흐름 들어가기·다음 단계 움직임 수치·중간 프레임, 시트 끌어 닫기 실측
node packages/judo-log/scripts/shoot-r7-video.mjs   # 실제 YouTube: 덮개 걷히는 시점·첫 재생/반복 시점·건너뛰기 끄기/켜기·멈춤(r7-video-*.png)
node packages/judo-log/scripts/shoot-r9.mjs      # 9라운드 막는 법·계획 심상 카드 스크린샷(r9-*.png) + 375·320 넘침 + 「다음」 뒤 다시 안 나오는지(다르면 실패)
node packages/judo-log/scripts/video-intro-check.mjs [주소] [영상ID …]   # 실제 YouTube: 영상별 시연 시작 지점을 눈으로 볼 프레임(결과 docs/content/video-intro-check.md)
node packages/judo-log/scripts/shoot-r10.mjs [주소] [records|empty|rhythm]   # 10라운드 기록 고치기·기술 없이·리듬 스크린샷(r10-*.png) + 375·320 넘침 + 저장값 확인(다르면 실패)
node packages/judo-log/scripts/shoot-toast-copy.mjs [주소] before|after   # 저장 알림이 정리 화면에 남는지·업어치기 요약과 핵심 감각(toast-copy-*.png). after는 다르면 실패
node packages/judo-log/scripts/shoot-my-cards.mjs [주소]   # 스펙 6 내 카드 먼저: 정리 끝 문구·이번 주 「내 카드 N장부터」·다음 날 복습 순서와 「기본 카드」·복습 끝(my-cards-*.png) + 320×568 넘침. 다르면 실패
node packages/judo-log/scripts/shoot-review-flow.mjs [주소]   # 복습·정리 흐름 고침(review-flow-*.png, docs/redesign-2): 오늘 몫을 끝내면 이번 주도 끝·다음 복습 날짜·내 카드 먼저(기본 카드 절반 이하)·적으면 「다음」만·더한 기술만 물을 때 한 줄·정리 끝 종류 줄과 「닫기」·알림 머리 아래 3초·오금 밑줄. 다르면 실패
node packages/judo-log/scripts/video-first-play.mjs [주소] [이름 …]   # 실제 YouTube: 첫 재생 시점·덮개 걷힐 때 영상 시점·반복 시점·건너뛰기 끔(r10-video-*.png). 잠들면 다시 잰다
node packages/judo-log/scripts/shoot-browse.mjs [주소] [way|explain|video|compare|scenes]   # 스펙 7 기술 찾아보기(browse-*.png) + 375·320 넘침·44px + 저장값. 다르면 실패
node packages/judo-log/scripts/shoot-try3.mjs [주소]      # 3차 써 보기 반영(try3-*.png): 안뒤축 상세·비교 시트(차이 없음 흉내)·「안뒷축」 검색·첫 홈·장심 풀이, 375·320
node packages/judo-log/scripts/shoot-source-subject.mjs [주소]   # 출처 이름 주어 문장 다듬기(source-subject-*.png): 안다리후리기 실전 상황·배대뒤치기 거는 쪽 주의, 375·320 넘침. 다르면 실패
node packages/judo-log/scripts/shoot-first-week.mjs [주소] [단계]   # 스펙 8 첫 주 흐름(first-week-*.png, 375) + 320 넘침. 완료 확인 1~10을 화면에서(55개). 다르면 실패
node packages/judo-log/scripts/check-first-week.mjs [주소]   # 스펙 8 구현 전 확인 두 가지(정리 1 / 2, 고치기 뒤 정리 목록). first-week-check-*.png
node packages/judo-log/scripts/check-ellipsis.mjs [주소] [--list]   # 본문 말줄임 없음(13화면 × 375·320), 목록 줄 218개·기술 고르기 칸·긴 이름 + 「기록 12번」 줄 scrollWidth <= clientWidth. wrap-*·segment-tech-*·long-names-records-*.png
node packages/judo-log/scripts/check-scroll.mjs [주소]   # 화면을 옮기면 맨 위, 뒤로 가면 보던 자리(scrollTop 실측). 다르면 실패
node packages/judo-log/scripts/shoot-dojo-day.mjs [주소]   # 「도장 가는 날」 카드(질문 알림 1단계): 당일 문구·누르면 물을 것 펼침·「오늘은 그만 보기」면 그날 안 보임·0개면 적기 시트. dojo-day-375-*.png
node packages/judo-log/scripts/shoot-s9.mjs [주소]   # 9차 써 보기 반영: 도장 가는 날 카드 제목 줄 수·「오늘은 그만 보기」 아래, 저장 화면 문구·빈 곳, 이 말 옮겨 쓰기(전언 말투 떼기·커서 끝), 정리 끝 버튼 순서, 오늘 만든 카드 보기(일정 그대로), 홈 Dock·밀린 기록 줄, 들은 답 「안오금띄기 보기 ›」, 320 넘침. s9-*.png
node packages/judo-log/scripts/shoot-lookup10.mjs [주소] [compare|none|video|cards]   # 10차 써 보기(기술 찾아보기): 「다른 기술과 비교」 고르기 시트·고른 짝 나란히(단계 나란히), 검색 없음의 비슷한 이름·「물을 것에 담기」·되돌리기, 칩 순서 「짓기 · 걸기 · 발 크게」, 「↻ 반복」은 도구 줄 끝(360 미만은 막대 줄 끝), 단계 칸에서 영상이 위에 붙음(200×200·덮은 것 없음)·「영상에서 보기」, 「↻ 반복」(짓기→걸기, 실제 YouTube, iframe 안 시각), 옛 「순서」 카드가 가이드 단계로. lookup10-*.png, 다르면 실패
node packages/judo-log/scripts/check-pending-scene.mjs [주소]   # 실제 YouTube: 「준비 중…」에 누른 장면 칩이 다시 누르지 않아도 그 자리(iframe 안 video 실제 시각)로 가는지. HALF=1 SLOW=1 SCROLL=… DELAYS=…
node packages/judo-log/scripts/shoot-after-dojo.mjs [주소]   # 8차 써 보기 반영: 저장 → 「지금 정리하기」 → 오늘 기술부터·사범님 답 옮겨 쓰기·밀린 기록(돌아보기 다시 안 물음), 홈 Dock 「정리하기 · 오늘 · …」(320 한 줄), 답 알림 날짜, 설정 「닫기」·「저장했어요」, 요일 정한 날 전 수련일 안 물음, 기록 칩, 「뺀 질문 N개」 줄, 영상 바로 가기 칩 중간색 없음(실제 YouTube). after-dojo-*.png
node packages/judo-log/scripts/build-sw-pair.mjs <옛> <새> && node packages/judo-log/scripts/check-sw-update.mjs <옛> <새>   # 서비스 워커 갱신(첫 실행부터 새 버전, 손댄 뒤엔 hidden에, 저장 안 한 입력이 있으면 기다림)
node packages/judo-log/scripts/check-video-pause.mjs [주소]   # 실제 YouTube: 멈춤이 그 프레임에 서는지, 이어 튼 직후 멈춤(video-pause-*.png)
node packages/judo-log/scripts/measure-video-ready.mjs [주소] [반복]   # 「영상 준비 중」 시간 측정(모바일 흉내·Fast 3G/와이파이·캐시·IFrame API 미리 불러오기). 결과는 9장 「측정」
INTRO_EVERY=0.5 node packages/judo-log/scripts/video-intro-check.mjs [주소] [영상ID …]   # 영상 전체를 0.5초 간격으로(장면 찾기). INTRO_EVERY=0.25 INTRO_FROM= INTRO_TO=로 구간만. INTRO_CLEAN=1이면 멈춤 화면 YouTube 표시를 숨기고 찍는다(발이 가려질 때)
node packages/judo-log/scripts/astryx-ko.mjs     # @astryxdesign/core를 올린 뒤 Astryx 한국어 문구(src/data/astryx-ko.ts) 다시 뽑기
```

`scripts/*.mjs`는 의존성 없이 헤드리스 Chrome(DevTools Protocol, Node 22 내장 WebSocket)을 쓴다. macOS 기본 경로가
아니면 `CHROME_PATH`를 준다.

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
| `src/screens/ThisWeek.tsx` | 「이번 주」 세 층(라운드 6): 계획 카드 → 이번 주 카드 하나(띠·할 일·다음 수련) → 사범님께 물을 것(수련일·다음 날 펼침)·지난 기록(최근 한 주) |
| `src/screens/Tech.tsx` | 「기술」: Dock 검색 결과(기술·기본기·용어), 기본과 용어, 고르기 칸 「내 기술 · 입문 · 메치기 · 굳히기」. 내 기술 줄 오른쪽 「기록 N번」(꼬리표와 위아래로 쌓음) |
| `src/screens/Detail.tsx` | 기술 상세(스펙 7-2): 이름 → 영상·영상 도구 → 한눈에 카드 → [안전 high 한 줄] → [헷갈리는 기술 줄] → 자세히/내 메모/이력, 누르기 탈출 영상. 낱말 풀이 시트·비교 시트(`#/tech/:id/vs`)를 띄운다 |
| `src/screens/Guide.tsx` | 가이드 화면 조각(한눈에 카드·안전 한 줄·요약·가이드 본문·출처 전체). `React.lazy`로 따로 묶여 원본 JSON과 함께 지연 로딩. 표시용 사본은 괄호 속 한자를 숨긴다 |
| `src/screens/GlanceCard.tsx` `TermSheet.tsx` | 한눈에 카드(한 줄·핵심 감각·낱말 풀이 칩 4개까지), 낱말 풀이 시트(용어 뜻, 「글에서는 「…」」) |
| `src/screens/CompareSheet.tsx` | 헷갈리는 기술 시트 본문(스펙 7-4): 고르기 칩 → 영상 하나 → 한 줄·무너뜨리기 방향·거는 곳 → 무엇이 다른지(가이드 원문+출처) → 물어보기 → 상세로 가기. 가이드와 함께 지연 로딩 |
| `src/data/confusables.ts` | 헷갈리는 기술 묶음 4개, 모두 차이 문장이 있다(2026-12-15). 차이 문장은 가이드 원문 그대로 + 위치 + 출처(`confusables.test.ts`가 원문 일치를 본다) |
| `src/lib/glance.ts` | 한 줄(`glance`) 규칙: 원문 어절을 지우기만 했는지(`isEojeolSubsequence`), 가이드 없는 기술의 첫 문장, 괄호 속 한자 숨기기, 낱말 풀이 칩 찾기(`termsIn`) |
| `src/lib/recent-views.ts` | 최근 본 기술(최대 6, 화면 4) 쌓기·복구 |
| `docs/content/glance-check.md` `unglossed-words.md` | 한 줄 16개(원문 요약과 나란히, 초안 11개는 2026-12-14 「오너 확인」), 용어 데이터에 없어 풀지 못한 낱말 |
| `docs/content/video-scene-check.md` `.html` | 장면·단계 표(영상 4개 43줄, 모두 「S씨 확인」, 「앱 이름」·「바로 가기」 칸, 맨 위 「장면 이름 기준」)와 캡처(`video-scene-check/`). `.html`은 S씨 확인 파일(`scripts/scene-check-html.mjs`가 표에서 만든다, 「사람 확인 전」 줄만 링크·「맞아요 / 고칠 시각」). 「S씨 확인」 줄만 `VIDEO_SCENES`에 싣고 `video-scene-table.test.ts`가 표와 데이터를 맞춘다 |
| `src/screens/Basics.tsx` `Glossary.tsx` | 기본기(낙법·예법·기본 움직임), 용어 41개. judo 사전 앱에서 옮김(쓰리테·히키테만 가이드 원문에서) |
| `src/screens/PlanCard.tsx` | 이번 주 맨 위 「대련 목표」 카드(스펙 8-3 말): 문장(display-3)·힘 줄 곳·사다리 「4단계 중 2단계」·지난 회고 한 줄·제안 배너(수락/「한 번 더」)·「바꾸기」 |
| `src/screens/PlanChangeSheet.tsx` | 「바꾸기」 시트: 다음 순간으로 / 한 단계 쉽게 / 처음부터 다시 / 문장만 고치기 / 이번 주는 계획 없이 |
| `src/screens/PlanBuilder.tsx` | 계획 만들기 흐름(P1 순간 고르기 → P2 칸 채우기). `React.lazy`로 가이드 원본과 함께 지연 로딩 |
| `src/lib/plan.ts` | **대련 계획 순수 함수**(가이드 JSON 안 씀): 문장 조립·길이, 회고 판정(사다리 상수는 파일 맨 위 한 곳), 제안, 계획 바꾸기, 회고 연결(U4·U5용 `planForSession`·`isLoopClosed` 포함) |
| `src/lib/plan-materials.ts` | 칸 재료(가이드 신호·힘 줄 곳·이어 갈 기술 허용 3쌍·출처 줄)와 계획에 담는 질문, 칸 맞추기(`settlePlan`), 막기 칸 기록순. 가이드 JSON을 쓰므로 빌더·R4와 함께 지연 로딩 |
| `src/lib/plan-cards.ts` | 대련 계획 심상 카드(U5): 활성 계획마다 한 장 맞추기(`syncPlanCards`, 불러올 때와 바꿀 때 같은 함수), 계획 바꾸기는 모두 `applyPlans`로, 잊었을 때 이틀 전(`rehearsalOf`) |
| `src/lib/toast-rule.ts` | **토스트를 화면 이동에 맞춰 닫는 규칙**(순수 함수). 토스트 종류(알림·기록 되돌리기·물을 것 되돌리기)별로 흐름에 들어갈 때 닫을지, 흐름으로 가며 알림을 띄울지. 토스트는 모두 `App`의 `notify`로 띄운다 |
| `src/lib/review-state.ts` | 복습 큐와 진행 상태 순수 함수. 이번 주의 장수·복습 화면·하던 자리·「이어서 복습 N장」·계획 저장 알림이 모두 여기 하나로 계산. 「다시 볼래요」를 이 복습 끝에 한 번 더(`repeatInReview`, `ReviewProgress.repeated`), 끝에 다시 나온 장의 「봤어요」(`seenAgainState`, `reviewSeen`) |
| `src/lib/first-week.ts` `src/screens/FirstTimeCard.tsx` | 첫 주 단계(`firstWeekStage`: first·logged·regular)와 기본 카드를 낼지(첫 기록 다음 날부터), 「처음이에요」 카드(스펙 8-4). 기존 사용자는 늘 regular |
| `src/screens/MemoEditSheet.tsx` | 적은 말 고치기 시트(스펙 8-5). 고치면 그 「내 메모」 카드 뒷면도 바뀐다(간격 그대로) |
| `src/lib/sw-update.ts` `unsaved-input.ts` `src/components/ServiceWorkerUpdate.ts` | 새 버전으로 언제 바꾸는가(9장 「서비스 워커」). 판단은 `sw-update.ts` 한 곳, 저장 안 한 입력 표시는 `useUnsavedInput`, 브라우저 쪽은 컴포넌트 |
| `src/lib/scroll-memory.ts` `src/components/ScrollMemory.ts` | 화면 이동 스크롤(9장 「스크롤」): 앞으로는 맨 위, 뒤로는 보던 자리, 기록 칸마다 펼친 섹션(`openSections`) |
| `src/lib/compare.ts` | 헷갈리는 기술 시트의 비교 줄을 낼지(설명 있는 기술이 둘 이상일 때만)와 「A · B는 아직 자세한 설명이 없어요」, 차이 문장이 없을 때 한 줄(`noDifferenceNote`) |
| `src/lib/guide-items.ts` | 자세히 탭 낱말 밑줄을 다시 세는 「항목」 규칙(`Guide.tsx` `item()`과 같다) |
| `src/lib/name-display.ts` | 기술 이름 줄 규칙 한 곳: 머리 줄은 일본어 읽기만(`readingLine`), 한자·로마자는 맨 아래 「다른 이름」(`otherNamesLine`), 복습·정리의 한자 숨기기(`hideKanji`), 기초 화면(`fundamentalNames`) |
| `src/components/TermText.tsx` | 자세히 본문 속 용어(섹션마다 처음 나온 곳만, `glance.ts` `createTermMarker`). 점선 밑줄 단추, 누르면 낱말 풀이 시트, 누르는 높이 44 |
| `src/components/ListItem.tsx` | 목록 줄. Astryx `ListItem`의 글 이름·설명 한 줄 자르기 대신 어절 단위 줄바꿈(본문 말줄임 없애기). 화면은 모두 이것을 import |
| `src/lib/origin-line.ts` `src/screens/SourceLinks.tsx` | 출처 한 줄, 출처 링크 목록(가이드와 막는 법이 같이 씀) |
| `src/screens/DefenseNotes.tsx` | 계획 만들기 「상대가 공격해 올 때」의 막는 법 근거(접힌 5칸). 확인 전 표시 포함 |
| `src/lib/plan-loop.ts` | 회고 연결 상태 바꾸기(빠른 기록 + 계획 칩, 정리 RP). `use-app-state`와 끝에서 끝까지 테스트(`plan-loop.test.ts`)가 같이 씀 |
| `src/screens/PlanChips.tsx` | 「어디까지 갔어요?」·「오늘 대련에서 언제 제일 얼어붙었어요?」 칩, 맨 앞 「오늘은 대련 안 했어요」(스펙 8-5). 빠른 기록과 RP가 같이 씀 |
| `src/screens/PlanReflect.tsx` | 정리 RP 「대련 돌아보기」(기술 정리 다음). **빠른 기록에서 답하지 않았을 때만**, 칩 아래 「건너뛰기」(스펙 8-2) |
| `src/lib/term-gloss.ts` | 입문자 용어 풀이(표시 단계만). 용어 데이터 로마자 → 한글 표기로 찾아 화면에서 처음 나올 때 「구즈시(무너뜨리기)」 |
| `src/lib/josa.ts` | 받침에 맞는 조사(로/으로·가/이·는/은·를/을) |
| `src/screens/QuickLog.tsx` | 빠른 기록 시트. 칩(최근 + 입문 공통) → 「목록에 없어요」로 검색·자유 입력. 날짜를 받는다 |
| `src/screens/CheckinSheet.tsx` | 「어제 다녀왔어요?」 시트 |
| `src/screens/SettingsSheet.tsx` | 톱니 시트: 수련 요일, 영상 자동 재생, 백업 내려받기·가져오기, 모든 데이터 지우기 |
| `src/screens/Organize.tsx` `Handoff.tsx` `Review.tsx` | 정리 → 복습 흐름(전체 화면, Dock 없음) |
| `src/screens/FlowFrame.tsx` | 흐름의 틀: 위 「나중에」+진행 막대, 아래 고정 행동 버튼, 그 바로 위 「되돌리기」 한 줄(`FlowNoticeContext`). 흐름에서는 TopNav도 없다. 본문만 움직인다(들어올 때 rise, 다음 단계 next) |
| `src/screens/TechniqueMark.tsx` | 기술 목록·상세 앞 표식. 기본은 분류 픽토그램, `kind="thumbnail"`은 비교용으로만 남김 |
| `src/components/CategoryIcons.tsx` | 분류 8종 픽토그램 SVG(currentColor만) |
| `src/theme.ts` | 매트밖 테마 = neutral 확장(9장 「테마」) |
| `src/components/VideoPlayer.tsx` | YouTube 래퍼. 무음 자동 재생(끄면 눌러서), 인트로 건너뛰기·반복, 누르면 소리, 정지 화면·오프라인 자리 표시, 영상 도구(0.5배·멈춤·‹ › 0.2초·소리), 단계·장면 줄(데이터 있을 때만), 시트가 떠 있으면 쉬기(`isSuspended`). 16:9 상자 규칙은 파일 주석. div를 쓰는 곳 |
| `src/components/MediaIcons.tsx` | 재생·스피커 SVG (Astryx 이름 아이콘에 없음) |
| `src/components/Motion.tsx` | **들어오는 움직임 `Reveal` 하나**(5라운드). 프리셋 drop·push·next·rise(라운드 6), WAAPI로 transform·opacity만, 모션 토큰을 런타임에 읽음. `FlowEntryContext`(흐름에 들어간 시각). div를 쓰는 곳 |
| `src/data/astryx-ko.ts` | Astryx 자체 문구 한국어(26개, 자동 생성 `scripts/astryx-ko.mjs`). `App`의 `InternationalizationProvider overrides` |
| `src/components/GearIcon.tsx` | 톱니 SVG (Astryx 이름 아이콘에 settings가 없음) |
| `src/types.ts` | 도메인 타입 전부. `AppState.schemaVersion = 2`. 선택 키 `recentViews`(스펙 7), `questions`·`settings.autoplayVideo`·`plans`·`planChecks`·`planOffWeeks`·`organizeDraft`와 선택 키 `Session.skippedTechniqueIds`·`Card.organizedAt`·`Card.planId`·`Card.rehearsedAt`·`Card.archivedAt`은 v2에 더한 키(버전 그대로) |
| `docs/content/technique-guides.json` `.md` | **기술 가이드 원본**(36개, 출처 63개, 질문 160개. 「입문」 15개는 모두 가이드가 있다). 형식은 .md 0장. 내용은 여기서만 고친다 |
| `src/data/technique-guides.ts` `guide-types.ts` | 원본 JSON을 그대로 import해 타입을 입힌 모듈. 출처 짧은 이름, 질문 → 가이드 칸 배정(`classifyQuestion`) |
| `docs/content/defense-guides.json` `.md` | **막는 법 원본**(밭다리후리기·업어치기·안다리후리기·안뒤축후리기와 공통 원칙, 출처 포함). 내용은 여기서만 고친다 |
| `src/data/defense-guides.ts` `defense-types.ts` `defense-index.ts` `source-names.ts` | 막는 법 원본에 타입을 입힌 모듈(지연 로딩) · 첫 화면이 쓰는 작은 목록과 출처 짧은 이름(원본과 어긋나면 테스트가 잡음) |
| `docs/content/video-intro-check.md` | 영상 55개 시작 지점 측정 방법과 영상별 근거. `youtube.ts` 값과 어긋나면 테스트가 잡음 |
| `src/data/guide-index.ts` | 가이드 있는 기술 ID·안전 등급만. 목록·상세가 본문 없이 쓴다. 원본과 어긋나면 테스트가 잡음 |
| `src/lib/questions.ts` | 「사범님께 물을 것」 담기·빼기·답 들었어요(지우지 않고 `answeredAt`) 순수 함수 |
| `src/data/techniques.ts` | **통합 기술 DB 49개** + 분류 라벨 + 검색(정규화: 대소문자·하이픈·공백 무시) |
| `src/data/technique-id-map.ts` | judo-log v1 기술 ID → 통합 ID 표(30개). 지우지 말 것 |
| `src/data/terms.ts` `fundamentals.ts` | judo 사전 앱의 용어·기본기 데이터(내용 그대로) + 가이드 원문에서 온 용어 2개 |
| `src/data/seed-cards.ts` | 콜드 스타트용 공통 카드 30장(해요체). `currentSeedContent`는 마이그레이션이 쓴다 |
| `src/data/card-tone.ts` | 카드 유형별 Token 색 |
| `src/lib/storage.ts` | localStorage 키·읽기·쓰기. v1 → v2 자동 이전, v1 원본은 남김 |
| `src/lib/migrate.ts` | 순수 함수: 키 단위 복구(`reconcile`), v1 → v2(`migrateV1`), `upgrade` |
| `src/lib/organize.ts` | 정리 끝 → 카드 생성 순수 함수(`organizeState`, 건너뛴 기술의 카드 규칙 포함). 만든 카드 수 `made`도 여기서 센다. 초안에서 이어 쓸 자리 정하기(`resumeOrganize`), 다음 기술 초안(`advanceDraft`), 「되돌리기」(`undoSkipState`), 저장된 초안 확인, 정리 끝 문구(`organizedCopy`) |
| `src/lib/step-cards.ts` | 「순서」 카드는 기술당 한 장. 저장된 중복 모으기(`dedupeStepCards`, `reconcile`·`migrateV1`이 부른다) |
| `src/lib/persist.ts` | 앱을 열 때 영구 저장 요청(`navigator.storage.persist`). 실패해도 조용히 넘어간다 |
| `src/lib/backup.ts` | 백업 JSON 만들기·읽기(봉투 없는 v1/v2 상태도 받음)·내려받기 |
| `src/lib/router.ts` | 해시 라우터. `parseHash`는 순수 함수, 옛 judo 주소 리다이렉트 포함. history.state에 `{depth, key, prev}`(뒤로 단추 이름 「‹ 그 기술」은 `backTargetOf`), `?debug`(`isDebugAddress`) |
| `src/lib/primary-action.ts` | **Dock 주 버튼 규칙**(설계 3-4). 상태 → `DockPlan` 순수 함수 |
| `src/lib/scheduler.ts` | 간격 계산, 오늘 큐 만들기, 수련일 보정(`boostRule`), **계획 카드를 앞에 올릴지 정하는 단 하나의 판정(`planFirstRule`)**, 실제로 다음에 나오는 날(`nextReviewDate`), 하루 상한, 내 카드 판정(`isOwnCard`)과 기본 카드 몫(`SEED_FILL`) |
| `src/lib/use-app-state.ts` | 상태 + 액션. 바뀔 때마다 저장, 실패하면 `saveFailed` |
| `src/lib/youtube.ts` `src/youtube.d.ts` | IFrame API 로더, 영상 설정(judo와 같은 localStorage 키, 0.5배 `judo-log:video-half-speed`), 한 칸 이동(`stepFrom`), 장면·단계 자리(`VIDEO_SCENES`, 표의 「S씨 확인」 줄만), 장면 이름 목록(`SCENE_LABELS`), 최소 타입 |
| `src/lib/date.ts` | 로컬 'YYYY-MM-DD' 기준 날짜 유틸 |
| `src/**/__tests__/*.test.ts` | vitest |
| `src/main.tsx` | reset.css → astryx.css 순서로 import. **이 순서 지킬 것.** 테마 CSS는 `src/theme.ts`를 `<Theme>`이 런타임에 주입한다 |

## 4. 뒤집지 말아야 할 제품 결정

여러 번 갈아엎으면서 남은 것들이다. 각각 이유가 있으니 바꾸려면 이유부터 반박할 것.

**입력을 두 단계로 쪼갠다.** 도장에서 긴 회고를 쓰는 사람은 없다. 거기선 태그만 찍고(30초),
정리는 출퇴근길에 한다. 기록 자체가 안 쌓이면 앱이 굶어 죽는다.

**정리하는 행위가 첫 번째 복습이다.** 그래서 정리 화면에서 표준 설명은 기본으로 접혀 있다.
먼저 보여주면 베껴 쓰고 끝나서 인출 연습이 사라진다. `Organize`의 `isStandardOpen` 기본값을
`true`로 바꾸지 말 것. 같은 이유로 한 글자라도 쓰기 전에는 열리지 않는다(2차 개선).

**기억 안 나면 건너뛸 수 있다(2차 개선).** 빈 칸으로 「다음 기술」은 여전히 안 눌린다. 깜빡 누른 것과 기억 안 나는 것을
구분해야 해서 「기억 안 나요」를 따로 두었다. 건너뛰어도 표준 설명을 바로 보여 주지 않는다(정답 보기 버튼이 된다).
답은 내일 카드에서 한 번 떠올린 뒤에 본다.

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
기술 가이드(`docs/content/technique-guides.json`)도 같다. 화면은 문장을 바꾸지 않고, 표시용으로 앞 괄호
「(걸지 말아야 할 때)」를 표시로 옮기거나 「1단계:」를 번호로 바꾸는 것만 한다. 빈 칸은 숨기지 않고
「아직 확인된 자료가 없어요」 + 사범님께 물을 질문을 둔다. 원본에 질문이 없는 빈 칸에만 앱이 같은 말투의 질문 틀을 쓴다
(`Guide.tsx` `fallbackQuestion`. 질문이라 기술 설명이 아니다).
**말투와 이름도 원본 JSON에서 고친다(2026-12-12).** 화면에 보이는 가이드·막는 법 문장은 해요체, 기술은 한국어 이름(기술 ID 금지),
내부 필드 이름(camelCase) 금지. 화면에서 바꾸지 않은 이유: 표시 단계에서 어미를 바꾸면 괄호 근거·① 목록·인용 때문에 규칙이 깨지기 쉽고,
`.md` 사본·계획 문장 재료·「사범님께 물을 것」 비교가 원문을 그대로 쓰므로 원본이 곧 화면 글이어야 어긋나지 않는다.
`src/data/__tests__/visible-copy.test.ts`가 막는다(따옴표 안 인용은 말투를 보지 않는다, 예외 목록은 테스트 안에 비어 있음).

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

**누르는 것은 `size="lg"` = 44px다(디자인 라운드 6에 바꿈, 전에는 Astryx 기본 36px).** 테마 `tokens`의
`--size-element-lg: 2.75rem` 한 줄이다. 래퍼·xstyle로 개별 버튼을 키우지 말 것. 칩 사이 간격은 `gap={2}`(`--spacing-2`) 이상.
근거(지하철·한 손·HIG 44pt·WCAG 2.5.5)와 대안 비교는 `docs/design-round6.md` 2-3.

**`BottomSheet`에는 끌기 제스처가 이미 있다**(0.5.1 `useSheetGestures`: 1:1 끌기, 빠르게 튕기면 닫기, 위쪽 고무줄, 스냅).
`purpose="info"`일 때만 끌어 닫힌다. 입력을 지킬 때만 `form`으로 둔다(빠른 기록은 고른 것이 있을 때, 계획 바꾸기는 문장 고치는 중).
놓은 뒤의 움직임은 CSS 곡선이라 스프링·속도 이어받기는 없다(공식 API에 없다. `docs/design-round6.md` 5장).

**`Icon`의 이름 아이콘에 settings가 없다.** 톱니는 `components/GearIcon.tsx`를 `Icon icon={GearIcon}`으로 넘긴다.

**`useToast`는 `LayerProvider` 안쪽 컴포넌트에서 부를 것.** 없으면 콘솔에 fallback 경고가 뜬다.
`App` → `Theme` → `LayerProvider` → `Shell`(여기서 `useToast`) 구조다. **`useToast`는 `App.tsx`에서만 부르고** 다른 화면은 `notify`를 받는다
(흐름에 들어갈 때 닫히게, `toast-rule.test.ts`가 확인). 토스트 하나하나는 `toast()`가 돌려주는 닫기 함수로 닫는다.

**`Layout padding`은 본문(content)에 여백을 주지 않는다.** 본문 여백은 `LayoutContent padding={4}`로 준다.

**`Collapsible`의 기본값은 열림(`defaultIsOpen={true}`)이다.** 정리 화면 표준 설명은 `isOpen`을 직접 쥐고
기본값 `false`로 둔다.

**`LayoutFooter`에는 safe-area 처리가 없다(설계 3-5).** 5라운드에 테마(`layout-footer`)로 넣었다: 아래 여백 =
max(Layout 여백 `--spacing-3`, `env(safe-area-inset-bottom)`). 헤드리스 Chrome의 안전 영역 흉내(34px)로 버튼 아래 12 → 34px 확인.
실기기 확인은 아직. 위쪽(노치)은 넣지 않았다(브라우저·standalone PWA 기본 상태 표시줄이면 0이다).

**`Banner`의 기본 접기 단추는 작은 아이콘 하나다.** 무엇을 펼치는지 말하지 않고 손가락 표적이 작다. 펼칠 게 있으면
`collapsible={false}`로 두고 안에 `Collapsible`(줄 전체가 단추)을 넣는다(상세의 안전 카드).

**Astryx 자체 문구는 기본이 영어다.** `InternationalizationProvider locale="ko-KR"`. 카탈로그 JSON을 통째로 import하면
번역가용 설명까지 62KB가 첫 번들에 실려서 쓰는 문구만 `overrides`로 준다. 새 컴포넌트를 쓰면 `scripts/astryx-ko.mjs`의 USED에 더할 것.

**`Collapsible`·`Banner` 내용은 `display: none`으로 접힌다.** 나타나는 움직임은 `Reveal when="show"`로 감싼다
(ResizeObserver가 높이 0 → 양수를 잡는다). 높이 애니메이션은 하지 않는다(매 프레임 레이아웃).

**테마 `components` 덮어쓰기는 `':active'` 같은 의사 클래스 키를 받는다**(`defineTheme.ts` 주석). 미디어 쿼리는 안 된다.

---

## 6. 한 턴 끝낼 때 검증 순서

```bash
grep -nE '<div|<span|className=|style=\{\{|#[0-9a-fA-F]{6}|[0-9]+px' src/App.tsx src/screens/*.tsx   # 비어야 함
pnpm exec tsc --noEmit                                                                              # 통과해야 함
pnpm test                                                                                           # 통과해야 함
pnpm run build                                                                                      # 통과해야 함
```

화면을 바꿨으면 dev 서버를 띄우고 `node scripts/check-ellipsis.mjs <주소>`(말줄임·글 잘림 375·320)와 바꾼 곳의 shoot 스크립트(첫 주는 `shoot-first-week.mjs`, 기술 찾아보기는 `shoot-browse.mjs`)를 돌린다.
배포 직전에는 깨끗한 클론에서 `pnpm install --frozen-lockfile` 뒤 위 넷과 `BASE_PATH=/monorepo/judo-log/ pnpm run build`, `packages/judo` build.

그리고 새로 쓴 컴포넌트마다 `pnpm exec astryx component <이름>`으로 prop 값을 대조한다.
화면 규칙(div/className/hex/px 금지)은 `screens/`와 `App.tsx`에만 걸린다. DOM을 직접 다뤄야 하는 것은
`components/`에 격리한다(설계 가정 A3).

**vitest를 넣은 이유**: 데이터 마이그레이션과 주 버튼 규칙은 틀려도 화면에서 바로 안 보이고, 틀리면
쓰던 복습 기록을 잃거나 엉뚱한 일을 시킨다. 순수 함수로 빼 두고 테스트로 묶었다. Vite와 설정을 공유해
별도 설정 파일이 필요 없다.

## 7. 아직 안 된 것

**막는 법에서 비워 둔 칸**(출처를 못 찾음, 화면은 질문으로 대신): 업어치기에서 이어지는 되치기, 네 기술 모두 버티는 막기 방법,
네 기술 밖의 막는 법. 자료가 생기면 `docs/content/defense-guides.json`만 고친다.

**대련 계획 U5~U6**(설계 `docs/design-round4-sparring-plan.md`): 회고에서 생기는 질문(U5의 남은 것), 관찰 계획의 이력(U6), 「오늘 못 가요」. 쉬는 주·복귀는 10라운드에 들어갔다(9장). U4(7라운드)에서 빠진 것: 계획 없는 주의 S4 순간 칩(저장할 계획이 없다), 회고 R2 「넘어간 장면」
A/B 칩(1단계 미구현이라 설계 6-4의 순간 꼬리표는 R2를 만들 때 붙인다. `suggestMoment`는 이미 `sceneMoments`를 받는다),
R4 둘째 쉽게 후보가 빈 칸일 때 계획 만들기가 첫 후보로 열리는 것(지금 데이터에서는 생기지 않음).

**1단계(MVP) 기능 전부**: 대련 기록(S2~S4), 회고 칩 → 상황 카드, 다음 수련 목표, 사범님께 물을 것(가이드 질문 담기만 됨, 회고에서 생기는 질문·답 적기는 아직),
기술 상세의 대련 횟수.
끼울 자리는 만들어 두었다.
- 주 버튼: `lib/primary-action.ts` 머리 주석의 「1단계에서 끼울 자리」
- 「못 갔어요」 답은 `AppState.checkins`에 남는다. 리듬·복귀는 이 답을 세지 않는다(기록 유무로 충분하다, 스펙 4)
- 빠른 기록 시트는 `BottomSheet` 하나다. S2~S4는 `BottomSheetSwitcher`로 바꿔 끼우면 된다

**0단계 안에서 줄인 것**(2026-12-14 정리. 첫 사용은 스펙 8-4로 풀려 뺐다: 요일 먼저 묻지 않고 「처음이에요」 카드와 Dock 「첫 기록 남기기 · 30초」)
- Dock의 「이어서 하기」(순위 0)는 복습만 안다. 정리도 쓰던 자리부터 이어지지만(9장 「정리 초안」) 버튼 문구는 「정리하기」 그대로다
- 「몸 연습을 대신하지 않아요」 고지 `Banner`(첫 사용에 넣지 않았다. 「처음이에요」 카드를 세 줄로 두려고. 넣을지는 10장)
- 톱니 시트의 「요일이 매번 달라요」 스위치. 지금은 요일을 비우면 같은 뜻이다
- 영상 명칭 카드(judo 퀴즈 흡수). 설계상 「집에서」 묶음에만 나오는데 그 묶음이 1~2단계다
- 목록 → 상세 View Transition(5라운드에 상세가 오른쪽에서 들어오는 움직임만 넣었다. 공유 요소 전환은 아직)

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
- **앱을 열 때 브라우저에 영구 저장을 요청한다(1차 개선).** 받아들일지는 브라우저가 정한다. 거절·미지원·예외여도 화면에 알리지 않는다.
  이미 켜져 있으면 다시 묻지 않는다(Firefox는 요청 때 브라우저 권한 창이 뜬다).
- **홈 화면 아이콘은 흰 띠의 매듭(1차 개선).** 글자 없음, 색은 주 버튼 색 `#262626`과 흰색뿐. `public/`의 `icon-192`·`icon-512`(둥근 모서리,
  바깥 투명) · `icon-maskable-192`·`icon-maskable-512`(가득 찬 네모, 매듭은 가운데 80% 원 안) · `apple-touch-icon`(180) · `favicon.svg`(탭).
  목록은 `vite.config.ts` 매니페스트 `icons`와 `index.html`. 사전 캐시에는 `globPatterns`가 담으므로 `includeManifestIcons: false`를 지킬 것.
  이미 홈 화면에 추가한 사람은 지웠다가 다시 추가해야 새 아이콘이 보인다.
- **기술 ID는 judo 사전 앱 체계(강도관 로마자, `o-soto-gari`).** 옛 judo 주소를 그대로 넘기려고 골랐다.
  judo-log v1 ID는 `technique-id-map.ts`로 옮긴다.
- **「순서」 카드는 기술 하나에 한 장(1차 개선).** 뒷면이 표준 단계라 또 만들어도 같은 카드다. 이미 있으면 정리해도 새로 만들지 않고
  그 카드의 step·dueDate를 그대로 둔다(「내 메모」는 정리할 때마다 만든다). 예전에 겹쳐 저장된 것은 불러올 때 모은다: step이 가장 높은 것 →
  복습일이 이른 것 → 먼저 만든 것을 남기고, 복습 기록과 하던 큐는 남은 카드로 잇는다.
- **정리 초안은 상태에 저장한다(1차 개선, `organizeDraft`).** 한 글자마다 저장해 정리 도중 꺼도 쓰던 기술과 글자부터 이어진다.
  기록 ID + 기술 ID로 묶고, 정리를 끝내면 지운다. 없어졌거나 이미 정리한 기록의 초안·깨진 초안은 불러올 때 버린다.
  상태에 있으니 백업에도 들어가고 「모든 데이터 지우기」에서 같이 지워진다. 다시 열 때 표준 설명은 늘 접혀 있다(4장).
  건너뛴 기술(`memo: null`)과 이름 맞추기를 넘긴 것(`isMatchSkipped`)도 초안에 담겨 이어진다(2차 개선).
- **정리에서 건너뛰기(2차 개선).** 「기억 안 나요」는 이 기술만, 「나중에」는 정리 전체를 미룬다. 3일 이상 지난 기록의 첫 기술에는
  「모두 건너뛰기」가 있다(기술이 2개 이상일 때). 건너뛴 기술마다 카드 하나를 내일(step 0)로: 내 메모 → 순서 → 예전에 건너뛰며 만든
  명칭 카드가 있으면 당기고, 없을 때만 순서(표준 단계가 있을 때) 또는 명칭 카드를 새로 만든다. 뒷면은 앱에 이미 있는 글만 쓴다.
  메모·연습 횟수·복습 기록은 건드리지 않고 `Session.skippedTechniqueIds`에 남긴다. 「카드 N장이 생겼어요」는 새로 만든 것만 센다.
- **건너뛰기 「되돌리기」는 시간이 아니라 다음 행동에서 사라진다(2차 개선).** 토스트는 아래 버튼을 덮어서 쓰지 않았다. 정리가 이미 끝났으면
  `cards`·`notes`·`sessions`만 건너뛰기 전으로 돌리고 초안을 되살린다. 그사이 다음 기술에 쓴 글은 초안의 `held`에 맡아 둔다.
  줄 자체는 저장하지 않아 앱을 껐다 켜면 없다.
- **이름을 끝내 모르면 넘어간다(2차 개선).** 「모르겠어요, 넘어갈게요」. 못 맞춘 글은 `unknownNotes`에 남긴 채 정리를 끝낸 것으로 친다.
  이름을 아는 기술이 하나도 없으면 기술 단계 없이 정리를 끝낸다.
- **정리로 새로 생긴 카드의 첫 복습은 다음 날(2026-12-13, 스펙 6-1. 2차 개선의 「3일 뒤」를 뒤집음).** `FIRST_STEP = 0`, step 0의 간격 1일,
  그다음은 3 → 7 → 14 → 30일 그대로. 「정리가 1회차 복습」이라는 3일 근거보다 입문자에게는 「내가 쓴 문장이 다음 날 돌아온다」는 확인이
  복습을 이어 가게 한다(사용자 S씨). 건너뛴 기술도 내일이라 정리 결과가 모두 다음 날로 같다. 오늘 정리한 카드를 오늘 다시 묻지는 않는다.
  **이미 있던 카드의 날짜는 옮기지 않는다**(예전에 3일 뒤로 잡힌 카드는 그대로 3일 뒤에 나온다, `my-cards-first.test.ts` 「기존 사용자」).
- **내 카드가 기본 카드보다 먼저, 내 카드가 있는 날 기본 카드는 합쳐 10장까지(2026-12-13, 스펙 6-2·6-3).** 「내 카드」는 `isOwnCard`
  (기본 카드도 계획 카드도 아닌 것). `buildQueue` 순서: 계획 카드 → 앞당긴 카드 → 복습일이 된 내 카드 → 복습일이 된 기본 카드, 묶음 안은 그대로.
  오늘 큐에 내 카드가 있으면 복습일이 된 기본 카드는 `SEED_FILL`(10) − 앞 묶음 장수까지만. 앞당긴 카드(기술 있는 기본 카드 포함)와 계획 카드는
  자르지 않고 장수에만 든다. 미룬 기본 카드는 복습일이 지난 채로 다음 날 나오고 「밀린 카드」(`deferredCount`)로 세지 않는다.
  내 카드만으로 10장이 넘으면 하루 상한(20)·복귀 상한(5)까지 내 카드만. 간격은 건드리지 않는다. **기존 사용자에게도 바로 적용**(기획자 결정).
- **방금 떠올린 카드는 그날 앞당기지 않는다(2차 개선).** 수련 1~2일 전 앞당김에서 그날 정리로 만들거나 당긴 카드(`Card.organizedAt`)와
  그날 이미 복습한 카드(`reviewLog`)를 뺀다. 다음 날부터는 원래 규칙대로다. 복습일이 된 카드는 상관없이 나온다.
  **수련 전날 정리한 카드가 그 수련 전에 다시 안 나오는 것은 의도한 동작이다.**
- **정리 끝 화면의 「내일 복습에 먼저 나와요」는 실제 날이다(2차 개선, 문구는 2026-12-13 스펙 6-4).** 큐와 같은 조건(`boostRule`)으로 계산하므로
  (`nextReviewDate`) 앞당김 규칙을 바꾸면 문구도 따라간다. 메모를 쓴 카드 중 가장 이른 날, 건너뛴 카드와 하루 상한은 세지 않는다.
  복습 평가 버튼 아래 「N일 후」는 그대로 간격만 보인다.
- **내 카드가 언제 나오는지 네 곳(2026-12-13, 스펙 6-4).** 문구는 순수 함수에서만 만든다.
  정리 끝 계획 고르기 위 한 줄 「정리 끝 · 카드 N장은 내일 복습에 나와요」와 계획 고르기 없는 정리 끝 「내일 복습에 먼저 나와요」(`organizedCopy`),
  이번 주 할 일 줄 「약 N분 · 내 카드 N장부터」(`reviewDescription`, 내 카드 없으면 「한 장씩 떠올려 봐요」, 계획 카드가 맨 앞이면 계획부터),
  복습 끝 「내 카드는 N일 뒤에 다시 나와요」(`ownCardsBackInDays` → `reviewDoneCopy`, 오늘 평가한 내 카드 중 가장 이른 날, 없으면 「내일 또 몇 장 꺼내 둘게요」).
  복습 카드에는 기본 카드에만 회색 작은 Token 「기본 카드」. Dock 버튼 문구는 그대로다(「할 일 · 시간」 꼴). 화면 확인 `scripts/shoot-my-cards.mjs`(my-cards-*.png).
- **저장 키 `judo-log:state:v2`.** v1 키는 첫 실행 때 옮기고 남겨 둔다(되돌릴 원본). 「모든 데이터 지우기」만 지운다.
- **영상은 소리 없이 자동 재생된다(4라운드, 기획서 「새 기능 5」 2026-12-06 결정으로 「눌러야 재생」을 뒤집음).**
  인트로 건너뛰기 지점부터 끝나면 그 지점으로 돌아가 반복, 영상을 누르면 소리. 톱니 시트 「영상 자동 재생」(기본 켬,
  `settings.autoplayVideo`, 백업 대상)으로 끈다. iOS Safari 무음 자동 재생 조건인 `mute=1`·`playsinline=1`을 넣었고,
  그래도 막히면(저전력 모드 등) 정지 화면 위 「재생」으로 돌아간다. 누르기 탈출 영상은 자동 재생하지 않는다.
  재생 전에는 YouTube 정지 화면(`mqdefault`), 오프라인이면 「연결되면 영상이 나와요」.
  인트로 건너뛰기·「눌러서 재생」 때의 소리 설정은 judo 사전 앱과 같은 localStorage 키(`judo:video-muted`,
  `judo:intro-skip-enabled`)다. 자동 재생은 이 소리 설정과 상관없이 늘 무음으로 시작한다(브라우저 정책).
- **영상 상자는 16:9 한 칸을 정지 화면·플레이어·덮개가 같이 쓴다(4라운드 제보 수정).** 플레이어 자리에 높이가 없으면
  IFrame API의 `height="100%"`가 150px로 떨어져 납작해진다(약 2.75:1, 좌우 검은 띠, 아래 빈 칸).
  `VideoPlayer.tsx` 머리 주석의 규칙을 지키고, 고치면 `scripts/ui-check.mjs`를 돌릴 것.
- **기술 상세 가이드 위계(4라운드, 5라운드 수정).** 안전 high(밭다리후리기·허리후리기·허벅다리걸기)는 영상 위 노란 카드.
  5라운드부터 노란 머리 + 「받는 쪽 낙법 4단계 · 주의 7가지」 한 줄만 보이고 그 줄을 누르면 받는 쪽 단계가 펼쳐진다
  (펼쳐 두면 375×812에서 영상이 첫 화면 밖으로 밀렸다. 영상 위쪽 680 → 348px). 가이드 탭은 「들어가는 법」만 펼치고 나머지 칸은 접어 「N가지 / 비어 있어요」만 보인다. 가이드가 있으면
  「표준」 탭은 두지 않는다(출처 달린 가이드와 짧은 표준 단계가 겹쳐 헷갈림. 정리·순서 카드는 `techniques.ts` 그대로).
- **「다녀왔어요」는 어느 순위에서든 한 곳에만 보인다(4라운드).** 기록·확인이 Dock 주 버튼이면 「지금 할 일」에서 빼고,
  주간 카드의 「오늘 도장 다녀왔어요」는 Dock 주 버튼이 기록이 아닐 때만. 정리·복습은 대상을 풀어 쓰려고 첫 줄로 남긴다.
- **번들(4라운드 측정).** 첫 화면 JS 717.5KB(gzip 220.1KB) → 731.4KB(224.2KB). 가이드 본문은 `Guide-*.js`
  105.1KB(gzip 26.0KB)로 따로 묶여 가이드 있는 기술 상세에서만 쓰이고, 기술 화면에 들어오면 미리 받는다.
  PWA 사전 캐시에는 들어가므로(856.8 → 972.9KiB) 오프라인에서도 가이드가 보인다.
- **번들(5라운드 측정).** 첫 화면 JS 736.1KB(gzip 228.8KB). `Reveal`·i18n 문구·Provider가 더해졌다.
  ko-KR 카탈로그를 통째로 넣었을 때는 791.6KB(242.5KB)라 쓰는 문구만 뽑았다. 가이드 덩어리 105.6KB(26.4KB) 그대로.
- **움직임(5라운드, 설계 6-4를 구체화).** 목적이 있는 곳만: 더 깊은 화면(상세·기본기·용어)이 오른쪽 16px에서 225ms,
  다음 복습 카드 12px 165ms, 답·펼친 내용은 위 8px에서 125ms, 이징은 모두 `--ease-standard`. 값은 neutral 모션 토큰
  (`--duration-fast` 125 · `--duration-fast-max` 165 · `--duration-medium-min` 225)이고 `Motion.tsx`가 런타임에 읽는다.
  Dock으로 두 목적지를 오가는 것·뒤로 가기·나가는 것은 움직이지 않는다(하루 수십 번, Astryx motion 원칙).
  `prefers-reduced-motion`이면 이동 없이 95ms 페이드. 시트(Astryx)는 열림·닫힘 모두 300ms `--ease-standard`.
  디자인 라운드 6에 흐름을 더했다: 들어갈 때 본문이 아래 16px에서 225ms(rise), 흐름 안 다음 단계는 오른쪽 12px에서 165ms(next).
  머리·행동 버튼은 제자리, 나갈 때는 안 움직임, 복습 첫 카드는 옆 움직임을 끈다(겹침). 세로 움직임은 자르지 않는다.
  시트 닫힘 곡선은 Astryx 기본(가속)으로 되돌리지 않았다: 끌어 닫는 시트가 늘어 놓은 순간 빠르게 이어 가는 쪽이 낫다.
- **이번 주 위계(디자인 라운드 6).** 계획 카드(히어로) → 이번 주 카드 하나(띠 + 할 일 줄 + 다음 수련 + 비수련일 「다녀왔어요」) →
  사범님께 물을 것(질문이 있으면 펼침, 접으면 기억. 7차 써 보기 8, 그 전에는 수련일과 그다음 날만 펼침) → 지난 기록(최근 한 주, 나머지 접힘).
  「지금 할 일」 제목·카드는 없어졌다(할 일 줄은 대상·시간을 풀어 쓴다, 시간이 앞). 본문 1282 → 854px.
  두 화면 + Dock + 톱니 시트 구조와 해요체는 비교 뒤 유지(`docs/design-round6.md` 2장).
- **다음 계획(R4) 제목은 「다음 대련에는 어떤 계획으로 갈까요?」(디자인 라운드 6).** 정리 끝 알림(「정리 끝 · 카드 N장이 생겼어요」)은 체크 아이콘과 함께 그 위 한 줄.
- **영상 덮개 동안 「영상 준비 중」(디자인 라운드 6).** 덮개 위 오른쪽 아래, 덮개가 걷히면 같은 자리에 「눌러서 소리 켜기」. 덮개 시간(4.5초)은 그대로.
- **「사범님께 물을 것」 최소판(4라운드).** 가이드 질문을 상세의 해당 칸에서 담고, 이번 주에서 「답 들었어요」로 뺀다
  (지우지 않고 `answeredAt`). 답을 적어 사범님 지도(instructor) 출처로 바꾸는 건 아직(10장 제안).
- **대련 계획(6라운드).** 첫 상태는 관찰 계획(「어디서 하얘지는지 봐 두기」). Dock 주 버튼 순위 4 = 「대련 계획 세우기 · 약 1분」
  (정리 다음, 복습 앞. 활성 계획이 없고 휴식 주·복귀 모드·「이번 주는 계획 없이」가 아닐 때). 사다리는 최근 수련일 3번 중
  2번 걸어 봤으면 다음 순간 제안, 2번 연속 막히면 쉽게 제안, 「걸었는데 막혔어요」도 걸어 본 것으로 센다. 제안은 카드와
  회고에만 보이고 막지 않는다. 안전 high 기술은 고를 수 있되 경고 Banner + 안전 질문을 담는다(막지 않음). 신호 칩 아래
  「신호는 오른쪽 잡기 기준이에요」. 재료 없는 칸: 잡기는 목표형(「깃 먼저 잡기」 + 「어느 쪽이 맞는지는 사범님께」),
  막기는 9라운드부터 자료가 있는 기술이면 출처 있는 대응이 기본, 없으면 「사범님께 묻기」. 문장은 시트에서 내 말로 고칠 수 있다(`isEdited`). 횟수·비율·연속 기록은 보이지 않는다.
- **계획 키는 v2에 더했다(설계안의 v3 아님).** 키를 더하는 변경은 버전을 올리지 않는다는 기존 규칙(`types.ts` 주석).
  `reconcile`이 키 없으면 관찰 계획으로 채우고, 활성 계획이 여러 개면 가장 최근 하나만 남긴다.
- **가이드 추출 스크립트 대신 지연 로딩(6라운드).** 설계 Q7은 신호만 뽑은 작은 JSON을 제안했지만, 빌더 화면을 `React.lazy`로
  묶으니 첫 화면 번들에 가이드가 안 실린다(첫 화면 JS 489.8KB, `PlanBuilder` 17.3KB, 가이드 93.8KB 따로). 원본이 하나로 남는다.
- **가이드 설명 문장은 해요체(6라운드).** 어미만 바꿨다(444곳, 뜻·수치·용어·순서·출처 그대로). 명사형 항목은 그대로.
  테스트 「설명 문장은 해요체로 끝난다」가 지킨다. 원본을 고칠 때도 해요체로.
- **영상 아래 「인트로 건너뛰기」·「소리」는 secondary 버튼 + 켜지면 체크 아이콘(6라운드).** 5라운드 10장 질문의 추천대로.
- **한글 줄바꿈은 어절 단위(6라운드, 테마 8번째).** `text`·`heading`에 `word-break: keep-all`. 큰 계획 문장이
  「벌/어지면」처럼 낱말 가운데서 끊겼다.
- **회고 연결(7라운드, U4).** 빠른 기록 시트에 그날 계획이 있으면 같은 시트 아래 「어디까지 갔어요?」 칩 하나(관찰 계획은
  「오늘 어디서 제일 하얘졌어요?」 + 「잘 모르겠어요」). 고르지 않아도 저장되고, 고르면 그 한 탭으로 루프가 닫힌다(시트 안 탭 2 → 3,
  화면·단계는 그대로). 정리는 기술 메모 → RP 「계획 돌아보기」(탈의실 답이 골라진 채, 「다른 순간에서도 하얘졌어요?」 선택) →
  남은 기록이 없으면 R4 「다음 계획」(정리 끝 화면 대신, 판정대로 다음 순간 / 한 단계 쉽게 후보 둘 / 이 계획 한 번 더, 위가 기본).
  기본 그대로 확정 1탭, 다른 카드를 고르면 2탭. 빈 칸 없는 후보는 R4에서 바로 확정, 칸이 비면 계획 만들기로.
  「한 번 더」로 넘긴 제안은 R4에서도 위로 안 올린다. 쉽게 갈 때 신호를 못 봤거나 하얘졌으면 같은 기술의 다른 가이드 신호부터
  (업어치기처럼 신호가 둘인 기술만), 그다음 「신호 없이」. 막기 칸은 회고에서 나를 넘긴 기술(해 봤는데 넘어갔어요·몸이 안 움직였어요·
  오는 걸 못 알아챘어요, 최근 8주) 순. 톱니 시트 「검증 데이터」(접힘)에 「루프가 닫힌 수련 N번」만, 비율 없음.
  넘긴 방식(직접/제안 수락)은 구분하지 않는다.
- **용어 풀이는 표시 단계에서만(7라운드).** 원본·용어 데이터는 그대로. 용어 데이터(`terms.ts`)의 로마자를 국립국어원 표기
  (구즈시·쓰쿠리)와 거센소리 표기(쿠즈시·츠쿠리) 둘로 옮겨 찾고, 3글자 미만(시도·가타·레이)은 찾지 않는다. 풀이는 그 용어의 한국어
  이름뿐(이름이 곧 일본어면 16자 이하 짧은 뜻). 원문이 이미 괄호로 함께 적은 곳(「무너뜨리기(구즈시)」)은 건너뛴다.
  기술 상세 가이드·계획 카드·계획 만들기에 걸었다. 9라운드에 쓰리테·히키테를 더해
  지금은 「쓰리테」만 풀린다(업어치기·무릎대돌리기·빗당겨치기·허리채기에서 한 번씩과 계획 카드).
- **영상 덮개(7라운드 제보).** 재생 시작 뒤 YouTube가 제목·채널 바, 가운데 일시정지 표시, 공유·채널 단추를 controls=0이어도 띄운다
  (헤드리스 실측: 3.75초에 남고 4.0초에 사라짐). 그래서 정지 화면 덮개를 PLAYING 뒤 4.5초(`REVEAL_AFTER_PLAYING_MS`)까지 두고
  225ms 페이드로 걷는다(동작 줄이기면 바로). iframe은 `pointer-events: none`, 소리는 우리 덮개, 「멈춤」 단추를 새로 두고
  멈추면 덮개와 「재생」을 다시 덮는다(YouTube 일시정지 화면의 추천 영상을 가림). 반복은 `loop` 대신 ENDED에서 `seekTo`.
  iframe을 키워 가장자리를 자르는 방법은 쓰지 않았다(가운데 일시정지 표시는 잘리지 않고, 16:9 검사와 어긋난다).
- **막는 법(9라운드).** 계획 만들기 「상대가 공격해 올 때」에서 자료가 있는 기술 넷을 먼저 보이고, 고르면 출처 있는 대응이 기본으로 들어간다.
  신호를 더하면 문장이 「{신호}, {대응}」이 된다. 거는 쪽 조건만 있는 출처를 받는 쪽 모습으로 뒤집어 읽은 신호(`isMirrored`)는 기본으로 고르지 않고,
  고르면 「신호는 사범님 확인 전이에요」를 보인다. 하지 말 것(`isAvoid`)도 그렇다고 밝힌다. 공통 원칙은 계획 문장으로 쓸 수 있는
  두 개(몸 돌려 피하기·허리 빼지 않기)만 칩이고 나머지는 근거 칸에서 읽는다. 자료에 없는 칸은 만들지 않고 질문으로 둔다.
- **대련 계획 심상 카드(9라운드, U5).** 활성 계획 문장이 카드 한 장이 되어 다음 수련 전날과 당일 복습 맨 앞에 나온다(하루 20장에 포함).
  요일이 매번 다르면 2일마다. 관찰·복귀 계획은 카드가 없다. 계획을 정한 그날은 안 나오고 다음 날부터다.
  오늘 다녀온 기록이 있으면 안 나오고, 다음 수련이 내일이면 전날 카드로 나온다.
  「다 그렸어요」 뒤에는 뒷면과 「다음」뿐이다(평가 없음). 「다음」을 누르면 `rehearsedAt`만 남기고 step·dueDate·reviewLog는
  안 바꾼다. 하지 않은 평가를 지어 남기지 않기 위해서다. 그날은 다시 열어도 안 나오고, 전날 봤어도 당일에는 다시 나온다.
  졸업한 계획의 카드는 다음 날부터 보통 심상 카드로 간격 반복하고, 바뀐 계획의 카드는 지우지 않고 `archivedAt`으로 뺀다.
  계획을 잊어 「쉽게」 제안이 나왔는데 문장이 그대로면 이틀 전부터 나온다.
- **계획을 정한 뒤 알림은 실제 날이다(9라운드).** 내일 카드가 나오면 「내일」, 아니면 「수련 전날」(`planSavedToast`).
  정리 끝의 「이어서 복습 N장」도 계획을 바꾼 뒤의 실제 장수다(`dueAfterPlanChange`).
- **영상 시작 지점(9라운드 실측).** 공통값 2 → 4.5초. 늦게 시작하는 41개는 `INTRO_END_BY_VIDEO`에 영상별 값(4.75·5·5.5초, 기본기 21.5초).
  55개를 모두 재생해 프레임을 보고 정했다. 새 영상도 재생해서 본 값만 넣고 측정 문서에 근거를 더한다.
- **번들(9라운드 측정).** 처음 받는 JS 792.1KB(gzip 250.1KB, 세 파일). 가이드와 막는 법 본문은 `technique-guides`(93.3KB)와
  `plan-materials`(45.8KB)로 따로 묶여 첫 화면에는 실리지 않는다. 사전 캐시 1117.4KiB.
- **judo 퀴즈 페이지는 옮기지 않는다.** `#/quiz`는 `#/tech`로 보낸다. 명칭 카드가 대신한다.
- **주소**: `#/` `#/tech` `#/tech/:id` `#/tech/basics` `#/tech/glossary` `#/log[?date=]` `#/checkin` `#/settings`
  `#/organize` `#/review` `#/plan[?moment=&from=]`(계획 만들기 흐름) `#/plan/change`(바꾸기 시트). 옛 judo 주소 `#/techniques/:id` `#/techniques` `#/glossary` `#/basics` `#/quiz`는 리다이렉트.
- **테마: theme-neutral을 확장한 `matbak`(3라운드, 4라운드에 사용자 승인).** 8장의 「커스텀 테마 금지」는
  색·글꼴로 세계관을 입히는 것을 막은 결정이라 유지한다. 대신 Astryx 공식 확장(`defineTheme({ extends: neutralTheme })`,
  `astryx docs theme`의 Extending a Theme)으로 **사용성 문제 두 개만** 고쳤다.
  1. 본문 글자 14 → 15px(`typography.scale.base`). 설계 6-3이 이미 「지하철에서 작다」고 적은 문제. 글꼴·비율은 neutral 그대로.
  2. ToggleButton: 눌리기 전 테두리(`--color-border-emphasized`), 눌린 뒤 accent 채움. neutral에서는 안 눌린 칩이
     배경도 테두리도 없는 글자로 보여서, 빠른 기록 칩과 수련 요일이 누를 수 있는 것으로 안 보였다.
     상태 키는 `'isPressed:true'`다(`isPressed`로 쓰면 `.isPressed` 클래스가 생겨 안 먹는다).
  5라운드에 같은 방식으로 다섯 개를 더했다(색·글꼴·버튼 높이는 그대로).
  3. `layout-footer` 아래 여백 = max(0, 안전 영역 − `--spacing-3`). Dock·흐름 버튼이 홈 인디케이터와 겹쳤다.
     둘을 더하지 않은 건 노치 없는 기기와 여백 차이를 줄이려는 것.
  4. `bottom-sheet` 이징 `--ease-standard`. neutral의 닫힘 이징이 ease-in(0.3, 0, 0.6, 0.6)이라 손을 뗀 뒤 늦게 출발했다.
     열림·닫힘을 구분하는 키가 없어 둘 다 같은 곡선이다(열림은 원래 같은 값).
  5. `button`·`toggle-button`·`tab`·`segmented-control-item`·`collapsible-trigger`에 `user-select: none`,
     `touch-action: manipulation`. 길게 누르면 버튼 글자가 선택되고, 두 번 탭 확대 판정을 기다리는 기기가 있다.
  6. `collapsible-trigger` `:active` opacity 0.6(95ms). `all: unset`이라 눌림 표시가 아예 없었다.
  7. `layout-content` `overscroll-behavior-y: contain`. 본문 스크롤 끝에서 페이지 전체가 끌려가지 않게.
  디자인 라운드 6에 셋을 더했다(근거 `docs/design-round6.md`).
  9. `--size-element-lg` 36 → 44px(2.75rem). 누르는 것 전부.
  10. `toggle-button` `:active`: `scale(0.98)` + `--color-overlay-pressed`(Button과 같은 값). 칩이 누르는 순간 아무 변화가 없었다.
  11. `text`·`heading` `type:display-3` 행간 1.25·자간 −0.02em, `heading` `level:1·2` 자간 −0.01em. 계획 문장이 행간 1.42로 두 덩어리로 보였다.
  색 토큰은 건드리지 않았다. 되돌리려면 `App.tsx`에서 `neutralTheme`(built)과
  `main.tsx`의 `theme-neutral/theme.css` import를 되살리면 된다.
- **셸은 `AppShell variant="section"`.** 회색 TopNav 띠 대신 흰 바탕 + 구분선. 기술 안쪽 화면은 TopNav 제목 자리에
  「‹ 기술」을 두고 본문 첫 줄을 그 화면 제목으로 쓴다(같은 이름을 두 번 쓰지 않는다).
- **기술 목록 표식은 분류 픽토그램(4라운드에 사용자 승인).** 같은 분류 섹션 안에서는 줄마다 반복하지 않고 섹션 제목 앞에
  한 번만 둔다(내 기술·검색·시합 금지처럼 섞인 목록은 줄마다). 기록이 있으면 「기술」 기본 탭은 「내 기술」, 없으면 「입문」.
  용어 화면은 잘리던 분류 탭 대신 분류 섹션 묶음.
- (이전 기록) 표식 비교: YouTube 썸네일(`mqdefault`, 개당 약 6KB, 전체 목록 약 290KB)도 시험했지만
  PWA 사전 캐시에 없어 오프라인에서 빈 회색 자리만 남고, 같은 배경·같은 도복이라 기술끼리 구별도 잘 안 됐다
  (`docs/design-pass/compare-*.png`).

- **첫 재생은 덮개 시간만큼 앞에서 튼다(10라운드, 9라운드 질문을 닫음).** 인트로 건너뛰기가 켜져 있으면 첫 재생은
  `firstPlayStart(skipTo) = max(0, 시작 지점 − 4.5초)`에서 시작해 덮개가 걷히는 순간 첫 시연이 나온다. 반복은 잰 시작 지점으로,
  건너뛰기를 끄면 0초부터(그대로). 덮개 시간은 바꾸지 않았다. 헤드리스 실측(`scripts/video-first-play.mjs`, 375 빌드):
  seoi-nage 4.5→첫 재생 0.08·걷힐 때 4.60, uki-goshi 4.5→0.05·4.60(반복 4.72), hiza-guruma 4.75→0.31·4.79,
  ura-nage 5→0.55·5.02(반복 5.25), o-soto-gari 5.5→1.08·5.53, kesa-gatame 5.5→1.04·5.53(반복 5.72), 기본기 ukemi 21.5→17.06·21.54,
  건너뛰기 끔→0.04~0.09(세 번 중 세 번. 네 번째 실행은 헤드리스에서 값을 못 읽음). 사진 `docs/design-pass/r10-video-*.png`. 시작 지점이 4.5초보다 짧은 영상은 없어 0에서 잘리는 영상은 없다.
- **기록 고치기·지우기·날짜 바꾸기(10라운드, 스펙 2).** 새 화면 없이 빠른 기록 시트를 그대로 쓴다(`QuickLog`에 `record`, 주소 `#/log/:id`).
  지난 기록 줄 전체와 「오늘 기록 고치기」(이번 주 줄·Dock 순위 6, 오늘 기록이 있을 때)가 입구다. 규칙은 모두 `lib/records.ts`의 순수 함수:
  그 기록에서 나온 것(메모·「내 메모」 카드, `sessionId`)은 함께 가고, 여러 기록이 쓰는 「순서」·건너뛰며 만든 「명칭」 카드는
  그 기술을 가진 기록이 하나도 없을 때만 간다. 기본 카드·계획 카드·복습 기록·물어볼 것·계획·checkins는 지우지 않는다.
  하던 복습은 사라진 카드만 빼고 자리를 당기며 다 빠지면 null, 정리 초안은 그 기술만 빼거나 기록과 함께 null.
  정리한 기록에 기술을 더하면 「정리 전」 + `organizedTechniqueIds`(더한 기술만 묻는다), 묻을 것이 없어지면 다시 정리한 것.
  메모 날짜·`organizedAt`은 날짜를 바꿔도 옮기지 않는다. 계획 답은 그날 계획이 같으면 날짜만 옮기고 다르면 지운다.
  확인은 잃을 메모(초안 글 포함)가 있을 때만(`ConfirmSheet`, `BottomSheet purpose="required"`). 되돌리기는 기록에 딸린 7개 키만
  바로 전 값으로(`snapshotRecords`/`restoreRecords`), 토스트는 8초·하나(`LayerProvider toast` = `TOAST_LAYER`, Dock 위 64),
  정리·복습·계획에 들어가면 닫는다. 「건너뛴 기술 적기」는 `#/organize/:id`로 건너뛴 기술만 묻고, 끝나면 계획 돌아보기 없이 정리 끝.
  또 「기억 안 나요」면 목록에 남고 카드는 그대로. 예전 메모는 불러올 때 `linkMemos`로 한 번 잇는다(날짜·기술이 맞는 기록이 하나뿐일 때만).
  `matchUnknownNote`는 그 기록에 새로 더해질 때만 연습 횟수를 올린다. 화면 확인 `scripts/shoot-r10.mjs records`(r10-*.png).
- **기술 없이 「다녀온 것만 남기기」(10라운드, 스펙 3).** 빠른 기록의 아래 버튼은 늘 눌린다. 아무것도 안 골랐으면 secondary
  「다녀온 것만 남기기」, 고르면 primary 「저장 · N개」, 계획 답만 골랐으면 「저장」. 빈 기록은 저장하면서 `organizedAt`을 오늘로
  찍어(`logSessionState`) 「정리하기」가 뜨지 않고, 나중에 기술을 더하면 스펙 2 규칙대로 「정리 전」이 된다. 최근 기술 칩은
  기술 0개 기록을 건너뛴다(`recentTechniqueIds`). 토스트는 「다녀온 날로 남겼어요」, 계획 답만 있으면 「정리는 …」을 뺀다(`savedToast`).
- **최근 8주 리듬·쉬는 주·복귀(10라운드, 스펙 4).** 계산은 모두 `lib/rhythm.ts`(저장하지 않고 볼 때마다): 월요일부터 한 주,
  기록(출석만 포함)이 있으면 간 주, 이번 주는 다녀온 뒤부터 세고, 쉬는 주는 빼고 그만큼 앞 주를 본다(늘 8주, 첫 기록 앞 주는 안 셈).
  리듬은 「지난 기록」 제목 오른쪽 `Button ghost`, 지난주 하나만 비고 이번 주 아직이며 복귀가 아니면 이번 주 카드 줄로 올라온다.
  시트 `#/rhythm`(`RhythmSheet`, 톱니의 「쉬는 주」도 같은 시트를 replace로 연다): 간 주 체크 점, 쉬는 주 「쉼」, 안 간 주는 비움.
  쉬는 주는 이번 주와 기록 없는 지난 주만, 스위치 즉시 반영. 기록을 남기면 그 주는 `restWeeks`에서 빠진다(`logSessionState`).
  **복귀**: 마지막으로 간 주 다음부터 지난주까지 기록 없는 주가 2주 이상(쉬는 주도 센다, 2026-12-11 결정)이고 이번 주가 쉬는 주가 아닐 때.
  복귀 첫 기록은 `Session.isReturn`(이번 주가 쉬는 주여도), 계획 질문 없음, 토스트 「복귀 첫 수련이에요」, 정리에서 RP 없음.
  **복습 판정은 한 곳**: `queueOptionsOf`가 `restWeeks`(기록 있는 주 제외)·`isReturn`·`limit`을 정해 `planFirstRule`·`boostRule`·`buildQueue`로
  넘긴다. 그래서 큐·정리 끝 「다음 복습은」(`nextReviewDate`)·「이어서 복습 N장」(`dueAfterPlanChange`)·Dock 숫자·계획 저장 알림(`planSavedToast`)이
  같다. 쉬는 주(오늘이나 그 수련일의 주)에는 앞당기지 않고 계획 카드도 앞에 올리지 않는다. 복귀 중에는 쉬기 전 계획 카드를 올리지 않는다.
  복귀 중과 복귀한 주(그 주 일요일까지)는 계획 카드까지 합쳐 하루 5장(`RETURN_LIMIT`, 오늘 본 장수를 뺀다). 그날 정리·복습한 카드를
  앞당기지 않는 규칙과 관찰·복귀 계획이 심상 카드를 만들지 않는 규칙은 그대로. Dock: 쉬는 주는 순위 1·2·4를 건너뛰고, 지난 쉬는 주의
  수련일은 묻지 않는다. 복귀 중은 수련일이면 「도장 다녀왔어요」, 아니면 「가볍게 N장」이 정리보다 앞(정리는 카드 줄로), 2·4는 건너뛴다.
  쉬기 전 계획은 `paused`로 바꾸지 않는다(복귀 카드 「다시 왔네요」에 한 줄로만). 화면 확인 `scripts/shoot-r10.mjs rhythm`.
- **흐름에 들어가면 알림 토스트를 닫는다(2026-12-12).** 빠른 기록 저장 뒤 바로 「정리하기」면 「저장했어요…」가 정리 화면 「다음 기술」 위에 남던 것.
  규칙은 `lib/toast-rule.ts` 하나: 흐름 밖(목적지·시트) → 정리·복습·계획 이동에서 알림(오류 포함)과 기록 「되돌리기」는 닫고,
  「사범님께 물을 것」 「되돌리기」(5초)는 닫지 않는다(질문 하나만 되돌려 흐름과 상관없음, 원래 동작). 흐름끼리 옮기는 것은 닫지 않으므로
  흐름으로 가는 이동에서는 알림을 아예 띄우지 않는다(`showsNoticeGoingTo`): 정리 끝 「다음 계획」 확정 → 바로 복습이면 계획 알림 없음(기획자 결정,
  계획 카드가 언제 나오는지는 나중에 화면 문구로). 토스트별 확인: 저장했어요·다녀온 날로 남겼어요·복귀 첫 수련(빠른 기록), 계획 저장·관찰 계획·
  문장 고침·계획 없이(계획), 물을 것에 담았어요(상세), v1 가져옴, 백업 내려받음·가져옴·지움·백업 아님 오류(톱니) → 닫음. 기록 되돌리기 → 닫음(전과 같음).
  물을 것 되돌리기 → 그대로. 화면 확인 `scripts/shoot-toast-copy.mjs`(toast-copy-*.png).
- **가이드 문장 손질(2026-12-12).** `technique-guides.json` 14문장: 해요체 12, 업어치기 요약 「별도 기술(ippon-seoi-nage)」 → 「(한팔업어치기)」,
  나오는발차기 요약 한 문장(「모두걸기(okuri-ashi-harai)와는」 → 「모두걸기와는」, 같은 문장의 「갈려 DB에 nameNote가 있고」 → 「갈리고」).
  `.md` 사본 11문장(해요체 3문장은 이미 바뀌어 있었다). `defense-guides.json`은 0.
  이름만 쓰고 링크는 만들지 않았다(기획자 결정). 그 전 말투 검사는 괄호 근거 앞 「~다(…)」와 ① 목록 안을 놓쳤다.
- **기술 찾아보기(스펙 7, 브랜치 `hoqn/judo-technique-browse`).** 화면 확인은 `scripts/shoot-browse.mjs`(browse-*.png).
  - 가는 길: `AppState.recentViews`(선택 키, 버전 2 그대로, 최근이 앞·최대 6, 화면은 4개 칩, 없으면 줄 없음, `reconcile`이 이상한 값은 버림, 「모든 데이터 지우기」가 지움).
    검색 칸은 돋보기 + 「기술 이름으로 찾기」(용어 검색은 별칭도 찾는다). 복습은 답을 연 뒤 「○○ 영상과 설명 보기」, 다녀오면 **같은 카드가 답이 열린 채**
    (스펙의 「A군 확인」을 열린 채로 정함). 정리는 표준 설명을 펼친 자리, 표준 설명이 없는 기술은 **문장을 적은 뒤에만** 버튼이 보인다(빈 칸에서 바로 떠나는 길을 만들지 않으려고).
    흐름에서 연 상세의 뒤로 가기 이름은 「복습」·「정리」.
  - 설명: 영상과 한눈에 한 줄이 안전 줄보다 위, 하는 법(단계)은 「자세히」 탭 안이라 안전 아래(Z씨 결정 1). 「가이드」·「표준」 탭은 「자세히」 하나(결정 2).
    **한 줄은 원문 요약에서 어절을 지우기만 한다**(마지막 어절은 끝 어미만 「~이에요/예요」로). `glance.test.ts`가 16개 모두 부분열인지 본다. 5개는 스펙 표 그대로,
    11개는 같은 규칙으로 만든 초안이었고 2026-12-14 오너가 확인했다(`docs/content/glance-check.md` 「오너 확인」, 0e1aeb3). 가이드 없는 기술은 `description` 첫 문장(어미만 해요체), 설명이 없으면 카드 없음.
    낱말 풀이 칩은 용어 데이터에 있는 말만(이름·별칭·한글 읽기, 앞뒤가 한글 낱말 경계일 때), 분류는 자세·기술 갈래·낙법만, 4개까지. 용어 뜻 56개를 해요체로 바꿨다(내용 그대로).
    「자연본체」는 자연체의 별칭으로 이었다가, 2026-12-15 따로 된 용어로 바꿨다(아래 「헷갈리는 기술 채우기」).
    화면 글의 괄호 속 한자·가나는 숨긴다(원본 JSON 그대로). 단 「출처 전체」의 원 제목은 원문 그대로 보인다(출처 제목을 바꾸면 찾을 수 없다).
    출처 줄은 짧은 이름(`sourceShortName`)이 링크, 원 제목은 한 줄 보조 글. 접는 칸 머리는 테마에서 최소 높이 44(`collapsible-trigger`).
  - 영상 도구: 0.5배는 기기 설정(기술을 옮겨도 유지), **덮개가 걷힌 뒤에 건다**(덮개 동안 1배여야 걷히는 순간 첫 시연). 멈추면 ‹ ›(0.2초, 멈춘 채 seekTo)와 「재생」.
    ‹ ›를 누르면 **덮개를 걷는다**(멈춤만 누르면 덮개가 YouTube 일시정지 화면을 가린다). 「인트로 건너뛰기」는 톱니 시트 「영상」으로. 멈춘 상태 도구 줄은 폭 375에서 두 줄이 된다(받아들임).
  - 헷갈리는 기술: 묶음 4개(`confusables.ts`), 차이 문장은 원문 그대로 2개(업어치기 요약·핵심 포인트), 나머지 묶음은 「사범님께 물어봐요」(2026-12-15에 네 묶음 모두 채움, 아래). 시트 `#/tech/:id/vs`(시트 주소, 뒤에 그 기술 상세).
    **고르기는 SegmentedControl 대신 ToggleButton 칩**(SegmentedControl lg가 40px이라 스펙 완료 확인 10 「44px」과 부딪침). 영상은 하나, 시트가 떠 있는 동안 상세 영상은 멈췄다가 닫으면 이어 간다.
    질문은 연 기술 ID로 담는다. 「(고른 기술) 상세로 가기」는 시트 주소를 replace(뒤로 가면 처음 상세).
  - 장면·단계 바로 가기: `VIDEO_SCENES`에는 표의 **「S씨 확인」 줄만** 싣는다(2026-12-15, 아래 「S씨 확인 반영」). 자료가 없는 영상은 줄이 없다. 단계는 그 자리로 가서 멈추고(덮개 걷음), 장면은 이어서 튼다.
    줄은 **덮개가 한 번 걷힌 뒤에만** 보인다. 재생 시작 직후(YouTube 시작 표시가 있는 4초 안팎)에 멈추면 제목 바·큰 재생 단추·「동영상 더보기」가 프레임 위에 얼어붙은 채 남는다(헤드리스 8초까지 확인).
    단계는 **멈춘 뒤 옮긴다**(재생 중에 옮기고 멈추면 같은 겹침이 남았다). 화면 확인은 `shoot-browse.mjs scenes`(공개 데이터 기준. 확인 전 줄을 띄워 볼 때만 개발 서버의 `window.__JUDO_TEST_SCENES__`).
    시험(영상 3개: 업어치기·밭다리후리기·안다리후리기)은 `docs/content/video-scene-check.md`·`.html`(34줄: 장면 27, 단계 7, 모두 「사람 확인 전」, 캡처 `video-scene-check/`).
    세 영상 모두 느린 화면 구간이 있어(받는 사람이 공중에 있는 시간이 보통 0.5초 → 1~1.75초) 단계 줄은 접지 않았다. 업어치기·안다리후리기 무너뜨리기는 느린 화면 각도에서 보이지 않아 비웠다.
    **헤드리스 Chrome에서는 60초 남짓 뒤를 재생하지 못해** 영상 뒷부분(업어치기 60.5~79.9, 밭다리후리기 60.5~104.7, 안다리후리기 59.5~87.6)은 보지 못했다.
  - **S씨 확인 반영(2026-12-15).** S씨 보고(44줄)와 Z씨 결정대로:
    장면 이름 기준 하나(「뒤…」 = 거는 쪽 홍백 띠 등 쪽, 「앞…」 = 받는 쪽 검은 띠 등 쪽, 표 맨 위·`SCENE_LABELS`·`video-scene-table.test.ts`). 고친 이름 8줄(업어치기 46.00은 「비스듬히」, 9.00과 같은 방향).
    단계는 그 동작이 보이는 판으로 다시 쟀다(밭다리후리기 발 가까이 12.00·12.50·12.75, 업어치기 옆 가까이 34.00·35.50, 안다리후리기 짓기 15.00, 모두 「사람 확인 전」이라 앱에 없음).
    바로 가기: 안뒤축후리기 「반대쪽 발」 24.50, 업어치기 「옆 가까이」 31.00, 안다리후리기 「발 가까이」 36.50. 밭다리후리기는 장면 바로 가기를 달지 않는다(단계 세 개를 둘 자리, Z씨 결정).
    지금 앱의 바로 가기 줄: 안뒤축후리기 「반대쪽 발 · 짓기 · 걸기」, 업어치기 「옆 가까이」, 밭다리후리기 없음(눈금 8·장면 이름만), 안다리후리기 「걸기 · 발 가까이」. 화면 `browse-scenes-{375,320}-<기술>.png`.
    새 클론(`5afb93e`)에서 `pnpm install --frozen-lockfile` → 6장 grep(비어 있음)·tsc·test(41파일 691)·`BASE_PATH=/monorepo/judo-log/ pnpm run build`·`packages/judo` build 통과. `check-video-pause.mjs`(36 ok)·`shoot-browse.mjs scenes`(공개 데이터) 통과.
  - **S씨 재확인·이름 두 개·캡처 고침(2026-12-15).** 위 줄의 「사람 확인 전」 6줄과 바로 가기는 이렇게 바뀌었다(위가 옛 기록).
    S씨 재확인: 업어치기 짓기 34.00·걸기 35.50, 안다리후리기 짓기 15.00, 밭다리후리기 짓기 12.50(조금 확신 없음 메모) 확인, 밭다리후리기 걸기는 12.75 → 13.00(받는 쪽 다리가 뜸, S씨 시각).
    밭다리후리기 무너뜨리기 12.00은 **뺐다**(허리 아래 판이라 기우는 모습이 안 보여 초보가 발동작으로 오해할 수 있음). 표 43줄 모두 「S씨 확인」, 확인 파일은 다시 볼 줄 없음.
    이름(Z씨 결정): 안뒤축후리기 11.50 「다리 가까이」(허리 아래 다리 전체), 24.50 바로 가기 「발 가까이」(「반대쪽 발」은 쓰지 않음).
    **글자 수 규칙을 나눴다**: 바로 가기 단추(단계·`isShortcut` 장면)는 5글자(`MARK_LABEL_MAX`), 바로 가기가 아닌 장면 이름은 6글자(`SCENE_LABEL_MAX`).
    표 → 데이터는 `scripts/scene-data-from-table.mjs`, 표 → 확인 파일은 `scripts/scene-check-html.mjs`.
    지금 바로 가기 줄: 안뒤축후리기 「발 가까이 · 짓기 · 걸기」, 업어치기 「옆 가까이 · 짓기 · 걸기」, 밭다리후리기 「짓기 · 걸기」, 안다리후리기 「짓기 · 걸기 · 발 가까이」(375·320 한 줄). 멈췄을 때 「다리 가까이」 캡처 `browse-scenes-{375,320}-ko-uchi-gari-leg.png`.
    **헤드리스 캡처에서 영상이 상자 절반 크기로 그려지던 것**은 앱이 아니라 캡처 문제였다: Chrome이 2026-12-15 158 → 159로 자동 업데이트된 뒤 deviceScaleFactor 2에서 다른 프로세스 iframe을 절반으로 그렸다.
    3eacb68 앱을 같은 Chrome으로 찍어도 같고, 상자·iframe·iframe 안 video는 모두 343×193(375)·288×162(320)로 꽉 찬다. `cdp.mjs`가 사이트 격리를 끄고 찍는다(웹 보안은 그대로, `CDP_SITE_ISOLATION=1`로 되돌림).
    새 클론(`6b0ff4e`)에서 grep(비어 있음)·tsc·test(41파일 692)·두 빌드 통과, `check-video-pause.mjs`(36 ok)·`shoot-browse.mjs scenes` 통과.
- **스펙 7 완료 확인(2026-12-13).** 11개 모두 통과: 1~10은 `shoot-browse.mjs`(79개 확인, 375×812·320×568), 11은 `glance.test.ts`·`confusables.test.ts`·`recent-views.test.ts`·`migrate`.
  예외 두 가지: 7번의 「괄호 속 한자 없음」은 「출처 전체」의 원 제목은 빼고 본다(원문 그대로 둠), 10번의 44px은 글 속 출처 링크를 뺀다(예전부터 글자 높이, 10장 질문).
  새 클론에서 `pnpm install --frozen-lockfile` → 6장 grep(비어 있음)·tsc·test(553)·`BASE_PATH=/monorepo/judo-log/ pnpm run build`·`packages/judo` build 통과.
  첫 화면 묶음에 가이드 원본이 없다(가이드 JSON은 `technique-guides-*.js`, 비교 시트는 `CompareSheet-*.js`). 묶음 데이터(`confusables.ts`, 차이 문장 2개)만 첫 화면에 있다. 개발용 주입(`__JUDO_TEST_SCENES__`)은 빌드에 없다.
- **측정: 「영상 준비 중」이 긴 이유(스펙 7-3 질문, 2026-12-13, 동작은 바꾸지 않음).** `scripts/measure-video-ready.mjs`.
  방법: 데스크톱 Chrome 헤드리스 + 모바일 흉내(375×812, 안드로이드 Chrome UA, 터치, CPU 4배 느리게), 사이트 격리를 꺼 YouTube iframe 요청에도
  네트워크 제한이 걸리게 함. 기술 목록 2초 → 업어치기 상세로 해시 이동을 0으로. 칸 8개(Fast 3G[DevTools 값 562.5ms·180KB/s]·와이파이[20ms·3.75MB/s] ×
  캐시 끔/켬 × IFrame API 미리 불러오기 없음/있음)를 번갈아 **칸마다 5회(40회)**. 1~4회는 16:45~16:53Z, 맥이 덮개 닫힘 잠자기(16:53:32Z)에 들어가
  5회째가 끊겨 버렸고, 깨어난 뒤(01:37:05Z) 5회째만 다시 쟀다(01:37:46~01:39:28Z). `pmset -g log`로 40회 모두 잠자기와 겹치지 않았다.
  1~3회와 4~5회 사이에 와이파이 불러오기가 3초 → 1.4초 안팎으로 줄었다. 16:51Z에 다른 프로그램의 오디오 세션이 끝난 기록이 있어 기기 부하 차이로 보지만 확인은 못 했다.
  | 칸 | 불러오기(재생 시작까지) 중앙값(최소~최대) | 덮개 | 열고 걷히기까지 |
  |---|---|---|---|
  | 와이파이 · 캐시 끔 · 미리 없음 | 2.75초 (1.61~3.51) | 4.50 | 7.27 |
  | 와이파이 · 캐시 끔 · 미리 있음 | 2.74 (1.39~3.01) | 4.49 | 7.24 |
  | 와이파이 · 캐시 켬 · 미리 없음 | 2.90 (1.36~3.49) | 4.51 | 7.16 |
  | 와이파이 · 캐시 켬 · 미리 있음 | 2.54 (1.25~2.94) | 4.48 | 6.84 |
  | Fast 3G · 캐시 끔 · 미리 없음 | 10.58 (9.14~10.61) | 4.51 | 15.09 |
  | Fast 3G · 캐시 끔 · 미리 있음 | 9.19 (8.04~11.33) | 4.51 | 13.70 |
  | Fast 3G · 캐시 켬 · 미리 없음 | 3.88 (3.33~4.57) | 4.51 | 8.38 |
  | Fast 3G · 캐시 켬 · 미리 있음 | 3.20 (2.74~3.69) | 4.51 | 7.71 |
  읽기: 와이파이에서는 기다림의 **60~75%가 덮개(4.5초)**, 불러오기는 1.3~3.5초. Fast 3G 처음 여는 사람은 불러오기가 9~11초로 덮개보다 크다(플레이어 JS·영상 첫 조각).
  IFrame API를 기술 목록에서 미리 불러 두면 중앙값으로 0~1.4초 줄었다(와이파이 0~0.4, Fast 3G 0.7~1.4). 더 큰 몫은 플레이어 iframe 자체라 API 미리 불러오기만으로는 덮개만큼 줄지 않는다.
  한계: 실제 휴대전화가 아니다(iOS Safari·LTE는 못 잼), 영상 하나(업어치기), 칸마다 5회, 회차 사이 기기 부하가 달랐다. 실기기 측정은 10장.
  **질문 3(덮개를 줄여도 제목 바가 안 보이나)**: `scripts/video-titlebar-check.mjs`로 덮개 없이 지금 playerVars(무음 자동 재생, controls=0, 앱과 같은 start) 그대로
  재생 시작 뒤 +0.5~5.0초를 0.5초 간격으로 찍었다(모바일 흉내, 영상 3개 × 2회 = 6회, 2026-12-13 01:40Z). **6회 모두 +3.5초까지 제목·채널 바, 가운데 일시정지 표시,
  아래 「동영상 더보기」 썸네일이 보이고, +4.0초에 사라지는 중, +4.5초에 없다.** 그래서 지금 playerVars로는 덮개를 4.0초 아래로 줄이면 제목 바가 보인다.
  접촉 시트 `docs/design-pass/video-titlebar-{seoi,osoto,ouchi}.jpg`. 한계는 위와 같다(헤드리스 데스크톱 Chrome, 실제 기기 YouTube 화면과 다를 수 있음).
- **첫 주 흐름(스펙 8, 2026-12-14, 브랜치 `hoqn/judo-first-week`).** 정할 것 1~4는 모두 추천대로: Dock은 「첫 기록 남기기 · 30초」, 찾아보기는 「처음이에요」 카드 버튼,
  기본 카드는 첫 기록 다음 날부터, 화면 말은 「대련 목표」(코드·설계 문서의 `plan`은 그대로), 「다시 볼래요」는 이 복습 끝에 한 번 더. 큐 규칙은 `scheduler.ts`·`review-state.ts`에만.
  새 저장 키는 모두 선택 키(`firstLogDate`·`reviewSeen`·`ReviewProgress.repeated`·`Session.noSparring`·`Session.organizedTechniqueIds`·`OrganizeDraft.kept`), `SCHEMA_VERSION` 2 그대로.
  - 8-2 정리는 정리에서 끝내기: 정리 흐름에서 「다음 계획」(옛 `NextPlan`)을 뺐다. 기술 정리 → (빠른 기록에서 대련 칩에 답하지 않았을 때만) 「대련 돌아보기」 → 정리 끝.
    진행 표시는 돌아보기까지 센다(기술 둘 + 돌아보기면 「정리 1 / 3 · 업어치기」 … 「정리 3 / 3 · 대련 돌아보기」, 돌아보기가 없으면 「정리 1 / 2 · 업어치기」). 다음 목표는 계획 카드와 Dock 순위 4에서만.
  - 8-3 말 고치기: 스펙 표 그대로(하얘지다 → 얼어붙다, 심상 → 떠올리기, 「다 떠올렸어요」, 「30초」, 「4단계 중 2단계」, 「도장 간 주 · …」 등). 위 9장의 옛 라운드 기록은 그때 말로 남겨 두었다.
    톱니 시트 「검증 데이터」는 주소에 `?debug`가 있을 때만(`isDebugAddress`). main(`82517ac`)에는 아직 늘 보인다(이 브랜치가 들어가야 숨는다).
  - 8-4 첫 사용: `lib/first-week.ts`. 기록 0개 = 「처음이에요」 카드 + 요일 줄만 + Dock 「첫 기록 남기기 · 30초」, 첫 기록 시트에는 대련 칩 질문 없음,
    첫 기록 뒤 정리 전 = 계획 카드 없음, 첫 정리 뒤 = 지금 화면. **기존 사용자(기록이 있고 `firstLogDate`가 없는 저장값)는 늘 regular라 바뀌지 않는다**(`first-week.test.ts`).
  - 8-5 기록·고치기 여섯 가지: 932d157 본문 그대로(대련 안 한 날, 같은 날 기록은 「그 기록 고치기」 먼저, 「그날 대련」 한 줄, **더한 기술만 정리**(`organizeWork`), 적은 말 고치기(`MemoEditSheet`), 건너뛰어도 남는 글).
  - 8-6 「다시 볼래요」: 이 복습 끝에 한 번 더(밑 글 「이따 한 번 더」), 한 장은 한 번만, 전체 장수에 더한다. **끝에 다시 나온 장은 버튼 하나 「봤어요」(밑 글 「내일 다시 나와요」, Z씨 결정)**:
    평가가 아니라 `reviewSeen`에 「다시 봄」으로 남고(reviewLog 아님), 다음 복습은 1일 뒤 그대로(`review-repeat.test.ts`).
- **스펙 8 완료 확인(2026-12-14).** 10개 모두 통과. 1·2·3·4·6·7·9·10은 `shoot-first-week.mjs`(375×812, 넘침 320×568), 5는 `first-week.test.ts`·`scheduler`, 8은 `review-repeat.test.ts`와 화면(repeat 단계).
  구현 전 확인 두 가지(`check-first-week.mjs`, 캡처 `first-week-check-*.png`은 고치기 전 것): S씨 흐름(2기술, 첫 기술 「기억 안 나요」)에서 「정리 1 / 2」는 처음부터 보였다.
  정리한 기록에 기술을 더해 고치면 정리 흐름은 더한 기술만 물었지만(1 / 1) 이번 주 할 일 줄·Dock 어림은 기록 전체(「업어치기, 밭다리후리기 · 약 5분」)였다. 8-5에서 셋 다 더한 기술만으로 맞췄다(지금은 「밭다리후리기 · 약 3분」).
  새 클론(`3f5a9b0`)에서 `pnpm install --frozen-lockfile` → 6장 grep(비어 있음)·tsc·test(40파일 658)·`BASE_PATH=/monorepo/judo-log/ pnpm run build`·`packages/judo` build 통과.
  저장소 루트 변경은 `pnpm-lock.yaml` 3줄뿐(서비스 워커 등록에 쓰는 `workbox-window`를 judo-log 의존성으로 밝힘, 이미 vite-plugin-pwa가 쓰던 7.4.1).
- **서비스 워커(2026-12-14, Z씨 결정).** 새 버전은 첫 실행부터 보인다. 판단은 `lib/sw-update.ts` 한 곳:
  열고 손대기 전(첫 pointerdown·keydown·input 전이고 문서가 뜬 지 10초 안)이면 바로 바꾸고 새로고침, 시작했으면 앱이 뒤로 갈 때(hidden) 바꾼다. 앞으로 오면 `registration.update()`.
  **저장하지 않은 입력이 있으면(`useUnsavedInput`: 빠른 기록·고치기·목표 바꾸기·목표 만들기·대련 돌아보기·이름 찾기 칸·백업 불러오기·적은 말 고치기) hidden에도 기다린다.**
  새로 열 때는 이 표시와 상관없이 바로 바꾼다(표시가 안 꺼져 영영 못 바꾸는 일이 없게). 새로고침은 한 탭에서 1분에 한 번까지. 안내 문구·버튼 없음.
  vite-plugin-pwa는 `registerType: 'prompt'`, `injectRegister: false`(앱이 직접 등록). 원인과 재현은 92e8700, 확인은 `build-sw-pair.mjs` + `check-sw-update.mjs`.
- **화면 이동 스크롤(2026-12-13 #36, 2026-12-14 펼친 섹션).** 규칙은 `lib/scroll-memory.ts` 한 곳: 앞으로 가는 이동(쌓기·바꿔 쓰기·흐름 다음 단계)은 맨 위에서,
  뒤로 가기(앱 뒤로 단추와 브라우저·휴대폰 뒤로, 모두 popstate)는 그 기록 칸에서 보던 자리. 탭 바꾸기·시트 열고 닫기는 화면 열쇠가 같아 움직이지 않는다. 본문만, 움직임 없이.
  기록 칸은 history.state의 `key`, 최대 50칸. **상세의 펼친 섹션도 기록 칸마다 되살린다**(`openSections`, 열쇠 = 기록 칸 + 기술). 확인 `check-scroll.mjs`.
- **기술 찾아보기 2차 다듬기(2026-12-14, Z씨 결정들).** 확인은 `shoot-browse.mjs`(122개)와 `check-ellipsis.mjs`.
  1. 영상 멈춤은 그 프레임에: 사용자가 멈춘 것은 덮지 않고 같은 시각으로 seekTo해 YouTube 일시정지 표시를 지운다. 이어 튼 직후(시작 표시가 있는 동안) 멈추면 표시가 사라질 때까지 덮고 기다렸다 멈춘다.
     도구 한 줄 0.5배 · −0.2초 · 멈춤/재생 · +0.2초 · 소리, 360 미만은 재생/멈춤·소리 아이콘만. 「영상 준비 중」은 재생이 시작되면 내린다(`check-video-pause.mjs`).
  2. 헷갈리는 기술 시트: 고르기 → 영상 → 「무엇이 다른지」 → 비교 줄(설명 있는 기술이 둘 이상일 때만, `compare.ts`) → 「A · B는 아직 자세한 설명이 없어요」.
  3. 자세히 본문의 용어에 점선 밑줄(섹션마다 처음 나온 곳만, `TermText`), 누르면 낱말 풀이 시트. 용어 화면·시트 자체는 그대로.
  4. 이름 줄: 상세 머리는 일본어 읽기만, 한자·로마자는 자세히 맨 아래 「다른 이름」. 복습·정리 카드도 한자를 숨긴다(내 메모 카드 제외). 꼬리표 「내 기록 N번」. 규칙은 `name-display.ts` 한 곳. 기초 화면도 같은 규칙, 「영상에 나오는 순서」 줄은 한글 설명만.
  5. 다른 기술에서 온 상세의 뒤로 단추는 「‹ 그 기술」(history.back). 320에서 가장 긴 이름(업어떨어뜨리기 등)도 말줄임 없이 톱니와 겹치지 않는다.
  6. 「검증 데이터」는 8-3에서 이미 `?debug`로 숨겼다(코드 없음).
  - **본문 말줄임 없애기.** 목록 줄 이름·설명은 `components/ListItem.tsx`로 어절 단위 줄바꿈(Astryx 한 줄 자르기 대신). 한 줄로 두는 곳은 단추·칩·탭·입력·토큰과 「출처 전체」의 원 제목(Z씨 결정으로 그대로 말줄임).
  - **「입문 먼저」 → 「입문」**(고르기 칸·상세 꼬리표·빈 내 기술 안내). **내 기술 줄 「N회」 → 「기록 N번」**(줄이 좁아 「내 기록」 아님). 기록 수와 꼬리표(시합 금지)는 위아래로 쌓는다:
    옆으로 두면 320에서 「기록 12번」+「시합 금지」 때문에 「다리얽어비틀기」가 글자 단위로 세 줄이 됐다. 긴 이름 여섯 줄은 `check-ellipsis.mjs`가 375·320에서 잰다(`long-names-records-*.png`).
  - **기록이 0번이면 수를 감춘다**(목록 줄 「기록 N번」과 상세 꼬리표 「내 기록 N번」 모두, Z씨 결정). 기록을 지우고 메모만 남은 기술도 내 기술 목록에 남기 때문. 규칙은 `name-display.ts` `recordCountLabel` 한 곳(`name-display.test.ts`), 화면은 `shoot-browse.mjs counts`.
- **오교 순서 메치기 가이드(2026-12-16).** 가이드 7판: 옆으로떨어뜨리기·어깨로메치기·안오금띄기·오금대떨어뜨리기(가이드 36개, 새 출처 5개: 강도관 어깨로메치기 해설, IJF 4개). 가이드 없는 메치기 가운데 강도관 오교 순서로 앞선 것을 영상 있는 것부터 골랐다(3교 첫 기술 발뒤축걸기는 영상이 없어 뒤로).
  안전 등급은 .md 5장 29번: 넷 모두 high. 누우며 던지는 셋은 문부과학성 교본 2장 捨て身技 문장, 어깨로메치기는 받는 쪽을 두 어깨 높이까지 들어 올리는 기술이라 PO 결정(안전 문장은 공중에 높이 뜨는 기술 일반에서만, 이 기술만의 사고 자료 없음은 `gaps`). 메치기 넷이 계획 만들기 기술 칩에 들어간다(25개).
  연결·되치기·흔한 실수·혼자 하는 연습은 넷 모두 비움. 출처끼리 다른 말(어깨로메치기 형태, 안오금띄기 다리 대는 곳, 오금대떨어뜨리기 왼다리)은 .md 5장 30~32번. 가이드 없는 기술 예로 쓰던 테스트(plan·plan-materials)는 어깨로메치기 → 발뒤축걸기로 바꿈. 영상 단계 자리는 아직 없다(가이드 단계가 생겨 넷 모두 무너뜨리기·짓기·걸기 자리를 잴 수 있다. 재는 일은 따로).
- **자주 배우는 굳히기 가이드(2026-12-16).** 가이드 6판: 어깨누르기·세로누르기·죽지걸어조르기·팔얽어비틀기(가이드 32개, 새 출처 4개: IJF). 가이드 없는 누르기는 둘뿐이라 둘 다 넣고, 나머지는 문부과학성 교본 표 1이 고등학교에 두는 굳히기 가운데 가이드가 없던 조르기·꺾기 하나씩.
  안전 등급은 .md 5장 25번: 누르기 둘은 normal, 조르기·꺾기는 high(안전 문장은 같은 묶음 기존 가이드와 같다). 굳히기라 계획 만들기 기술 칩은 그대로(21개)이고, 영상 단계 자리는 두지 않는다(장면만).
  신호·실전 상황·연결·되치기·흔한 실수·혼자 하는 연습은 넷 모두 비움. 출처끼리 다른 말(세로누르기 자세, 죽지걸어조르기 왼손, 팔얽어비틀기 비트는 방향)은 .md 5장 26~28번.
- **자주 배우는 메치기 가이드(2026-12-16).** 가이드 5판: 모두걸기·발뒤축후리기·허리튀기·허리돌리기(가이드 28개, 새 출처 4개: IJF). 허리돌리기는 강도관 오교 2교에서 가이드가 없던 마지막 기술이라 골랐다.
  안전 등급은 .md 5장 20번: 허리튀기만 high(문부과학성 교본이 허벅다리걸기와 같은 묶음에 둠), 나머지 normal. 메치기 넷이 계획 만들기 기술 칩에 들어간다(21개).
  연결·흔한 실수·혼자 하는 연습은 넷 모두 비움. 출처끼리 다른 말(모두걸기 쓰는 부위, 발뒤축후리기 되치기 쓰임, 허리돌리기 오른팔)은 .md 5장 21~23번. 가이드 없는 기술 예로 쓰던 테스트(plan·plan-materials)는 발뒤축후리기 → 어깨로메치기로 바꿈.
- **헷갈리는 기술 채우기(2026-12-15).** 가이드 4판: 한팔업어치기·업어떨어뜨리기·밭다리걸기·고쳐곁누르기(가이드 24개, 새 출처 5개: 강도관 한팔업어치기 해설, IJF 4개).
  안전 등급은 .md 5장 10번 기준으로 업어떨어뜨리기·밭다리걸기 high(전일본유도연맹이 무릎 대는 낮은 업어치기·뒤로 넘기는 기술을 듦), 한팔업어치기·고쳐곁누르기 normal.
  메치기 셋이 계획 만들기 기술 칩에 들어간다(17개). 연결·되치기·흔한 실수·혼자 하는 연습은 비움(`gaps`와 사범님 질문).
  **새 글에 적용한 Z씨 원칙 두 가지**: 화면에 나오는 칸에 편집 메모(「출처 부족으로 비움」 등)를 쓰지 않고 비운다. 출처끼리 다른 말은 본문 괄호가 아니라 .md 5장에. 1~3판 글의 정리와 막는 테스트는 다음 작업.
  「무엇이 다른지」는 네 묶음 모두 차 있다: 업어치기 묶음 3문장(옛 「무릎이 매트에 닿은 채…」는 같은 뜻의 강도관 해설 문장으로 바꿈), 안다리·안뒤축 1, 밭다리후리기·밭다리걸기 1(IJF가 맞대어 말한 문장), 곁누르기·고쳐곁누르기 1.
  한 문장으로 맞댄 출처가 없는 묶음은 강도관 정의의 두 정의에서 다른 부분만 옮겼다(.md 5장 18번).
  320×568 비교 시트: 영상 칸 높이 상한 24svh(`VideoPlayer maxHeight`, 비교 시트만). 320×568에서 영상 286×161 → 242×136, 첫 차이 문장 끝 591 → 567. 375×812는 그대로(341×192). Z씨 확인.
  용어: 「짓기」·「걸기」 → 「들어가기·실행」 별칭(기술 이름 속 「걸기」는 낱말 경계로 풀지 않음). 「자연본체」는 별칭을 지우고 따로 된 용어(문부과학성 柔道指導の手引 4장: 자연체 = 자연본체·오른쪽 자연체·왼쪽 자연체), 자연체 풀이에 세 가지 한 줄(Z씨 결정).
  확인: `shoot-browse.mjs compare`(네 묶음 375·320, 320 첫 문장은 이제 실패로 본다), 새 가이드 상세·용어 화면 375·320 넘침 없음(`confusables-*.png`). `shoot-browse.mjs names`의 「이름 카드를 만났다」는 c60966c부터 날짜에 따라 실패했다(3차 써 보기 반영에서 스크립트 쪽으로 고침).
  새 클론(`21ceb78`)에서 `pnpm install --frozen-lockfile` → 6장 grep(비어 있음)·tsc·test(40파일 662)·`BASE_PATH=/monorepo/judo-log/ pnpm run build`·`packages/judo` build 통과.
- **3차 써 보기 반영(2026-12-15, Z씨 결정 1~9).** 확인은 `shoot-try3.mjs`(40개, 375·320 scrollWidth <= clientWidth), 데이터 규칙은 `visible-copy.test.ts`.
  1. 편집용 메모를 화면 칸에서 지웠다(1~3판 기술 가이드 43곳 + 막는 법 4곳, 목록은 `docs/content/try3-cleanup-report.md`). 가르치는 문장이 남지 않는 `situations[].why`·`counters[].howToAvoid`·업어치기 막는 법 `defenseCue.detail`은 **빈 글이고 화면이 감춘다**(되치기는 그 칸 「사범님께 물어보기」가 대신, 빈 칸 처리 방식 그대로). .md에는 「화면 칸은 비움(작성 메모: …)」.
     막는 법 `defenseTriggers[].detail`은 화면에 안 나와(계획 칩은 phrase만) 그대로 두고 검사에서 뺐다. 「강도관 설명은 ~하라고 해요」처럼 출처를 밝혀 가르치는 문장은 남겼다.(→ 아래 「출처 이름 주어 문장」에서 바꿨다.)
  2. 출처끼리 다른 말(본문 괄호·「A는 …, B는 …」)은 본문에서 빼고 technique-guides.md 5장 19번에(16곳). 테스트가 출처 이름 괄호와 두 출처 맞대기를 막는다.
  3. 비교 시트: 차이 문장이 없고 비교 줄이 둘 이상이면 「아래 칸을 나란히 비교해 보세요. 더 궁금하면 사범님께 물어봐요.」(Z씨 결정 A: 「무엇이 다른지」가 표 위라 「아래 칸」). 지금 네 묶음 모두 차이 문장이 있어 화면 확인은 `window.__JUDO_TEST_NO_DIFFERENCES__`(DEV만, 빌드에 없음 확인).
  4. 용어 「장심」(표준국어대사전 장심3 掌心 「손바닥이나 발바닥의 한가운데」, `shoshin`). 별칭 구즈시 → 무너뜨리기, 가케 → 들어가기·실행.
  5. 검색: 맞는 기술이 없으면 받침 ㅅ을 빼고 한 번 더(「안뒷축」 → 안뒤축후리기, `searchTechniques`).
  6. 「처음이에요」 카드 「배운 기술 찾아보기」는 ghost·글자 폭(높이 44 그대로), 주 버튼은 Dock 「첫 기록 남기기 · 30초」뿐.
  7. 낱말 밑줄은 **항목마다** 처음 나온 곳(Z씨 결정 A, 그 전엔 섹션마다). 한 칸에 같은 낱말 밑줄이 세 번 넘는 곳은 업어치기 「들어가는 법」 들어가기·실행 4번뿐.
  8. 「깃」 → 소매·깃 별칭(「옆깃」 속은 풀지 않음).
  9. 상세 머리: 「도장에선 「…」」 꼬리표를 없애고 이름 밑 한 줄 「코우치가리 · 도장에선 「코우치」」(`headerSubLine`). 줄바꿈 허용, 말줄임 없음.
  `shoot-browse.mjs names`의 「이름 카드를 만났다」는 수련 요일을 내일로 둔 상태로 찍어 날짜와 상관없이 통과한다(복습 큐는 요일에 따라 앞당기는 카드가 다르다, 앱 동작 그대로).
  새 클론(`36954b9`)에서 `pnpm install --frozen-lockfile` → 6장 grep(비어 있음)·tsc·test(40파일 676)·`BASE_PATH=/monorepo/judo-log/ pnpm run build`·`packages/judo` build 통과.
- **출처 이름 주어 문장 다듬기(2026-12-15, Z씨 결정).** 화면에 나오는 가이드·막는 법 글에서 「강도관 설명은 …」, 「IJF는 …」, 「이와테현 교원 연수 자료의 짝 연습이 …」, 「문부과학성 교본의 단원 계획 예시.」처럼
  출처 이름(학습지도요령 해설·교본·연맹 자료 포함)으로 시작하거나 주어로 쓴 문장은 출처 이름을 빼고 가르치는 내용만 쉬운 말로 바꿨다(51줄, 칸으로 53곳. 기술 가이드 37줄·막는 법 14줄). 출처 칸은 그대로.
  막는 법 신호 설명은 「거는 쪽은 …/받는 쪽은 …」으로 썼다(원문의 「상대」가 누구인지 헷갈리지 않게). 전후 목록과 「그대로 둠」(업어치기 요약의 「강도관에서 그냥 '세오이나게'라고 하면」, 허벅다리걸기 「전일본유도연맹 집계에서」, 연구 결과 문장 등)은 `docs/content/try3-cleanup-report.md` 8장.
  `visible-copy.test.ts` 「출처 이름으로 시작하거나 출처 이름을 주어로 쓴 문장이 없다」가 막는다(예외 2개는 이유와 함께 `SOURCE_SUBJECT_ALLOWED`, 고쳐지면 목록에서도 지우라고 실패한다). 연구 결과(「측정 연구에서는 …」)는 표본·조건이 뜻의 일부라 막지 않는다.
  확인은 `shoot-source-subject.mjs`(375·320 scrollWidth <= clientWidth).
- **8차 써 보기 반영(2026-12-20, PO 결정 1~10).** 확인은 `shoot-after-dojo.mjs`(375 스크린샷 + 320 넘침), 규칙은 `after-dojo.test.ts`.
  1. **저장 → 바로 정리.** 빠른 기록을 저장하면 정리할 것(기술·이름 없는 메모)이 있을 때 시트가 닫히지 않고 저장 화면으로 바뀐다:
     맨 위 「✓ 저장했어요(· 목표대로 해 봤어요 / · 복귀 첫 수련이에요)」, 제목 「오늘 배운 어깨로메치기, 지금 정리할까요?」(지난 날짜면 「12월 19일 (토)에 배운 …」),
     「기억이 생생할 때 적으면 그 문장이 그대로 복습 카드가 돼요.」, 밀린 기록이 있으면 「밀린 지난 기록 N개는 이어서 정리해요」, 아래 「지금 정리하기 · 약 N분」(그 기록 몫)·「나중에」.
     다녀온 것만 남긴 기록은 전처럼 알림만. 고치기 시트는 그대로. 「지금 정리하기」는 `#/log`를 `#/organize`로 바꾼다(뒤로 가면 홈).
     정리 순서는 `organizeOrder`: 「지금 정리하기」로 고른 기록 → 오늘 기록 → 밀린 지난 기록(원래 순서). 오늘 기록이면 정리 화면 머리가 「오늘 배운 기술」.
     홈 Dock은 「정리하기 · 오늘 · 어깨로메치기」(`organizeDockLabel`): 첫 기술 하나, 폭에 안 들어가면 「정리 · 오늘 · …」 → 「정리하기 · 오늘」(말줄임 없이, 320 확인).
     할 일 줄은 「약 3분 · 오늘 · 어깨로메치기」(시간은 그 기록 몫, 기술은 「·」로 둘까지, 셋부터 「외 N개」). 날짜는 「오늘」·「어제」·「12/12」.
     지난 기록을 쓰다 나가 오늘 기록을 먼저 정리해도 쓰던 글은 남는다: 다른 기록의 초안에 글이 있으면 덮지 않고 `parkedDrafts`(선택 키, 기록마다 하나)로 밀어 두고,
     그 기록을 다시 정리하면 `draftFor`가 꺼내 이어진다(`writeDraftState`). 기록 지우기·고치기·되돌리기·백업도 같이 다룬다.
  2. 같은 날이나 그 뒤 기록에서 같은 대련 목표에 이미 답했으면 정리 끝 「대련 돌아보기」를 묻지 않는다(`reflectPlanOf`). 진행 「정리 N / M」에서도 빠진다.
  3. 정리에서 그 기술에 들은 사범님 답이 있으면 입력칸 위에 「사범님 답 · 12월 20일」 인용(질문·답) + 「이 말 옮겨 쓰기」(비었으면 그대로, 적은 게 있으면 다음 줄에. 옮긴 뒤 「옮겨 썼어요」로 눌리지 않음).
     표준 설명과 달리 접지 않는다(내가 들은 말이라 베껴 쓰기 걱정이 없다).
  4. 「도장 가는 날」 카드: 오늘 기록이 있으면 당일·전날 카드 모두 안 보인다(`dojoDayOf`). 「닫기」 → 「오늘은 그만 보기」.
  5. 답 저장 알림은 그 답 카드가 실제로 나오는 날(`answerSavedToast`, `nextReviewDate`): 오늘이면 「답을 적었어요. 복습에 나와요」, 내일이면 「… 내일 복습에 나와요」, 그 뒤면 「… 12월 23일(수) 복습에 나와요」.
     수련 전날 앞당김에 걸리면 같은 날 나온다(동작은 그대로, 문구만 맞춤).
  6. 설정 시트: 제목 줄 오른쪽 「닫기」(ghost), 요일을 바꾸면 「도장 가는 요일」 오른쪽에 2초 「저장했어요」(보조 글자, aria-live). 다른 작업(알림 줄)과 겹치지 않게 이 두 곳만 바꿨다.
  7. 수련 요일을 바꾸면 그날을 `settings.weekdaysSetOn`(선택 키, v2에 더함)에 남기고, 그보다 앞선 수련일은 「○요일에 다녀왔어요?」(순위 2)로 묻지 않는다. 키가 없는 예전 저장값은 전처럼 묻는다.
  8. 빠른 기록 칩: 열린 물을 것(새것 먼저) → 들은 답 → 최근 본 기술(앞 3개) → 최근 기록 → 입문 공통에서 8개. 「목록에 없어요」로 고른 기술은 그 앞에 **더한다**(8개를 밀어내지 않음). 칩 자리는 시트를 열 때 정한다.
  9. 「뺀 질문 N개」: 물을 것 카드 맨 아래 줄(「답 없이 목록에서 뺀 질문이에요」). 누르면 들은 답 시트가 뺀 질문을 펼친 채 열린다. 물을 것이 없고 들은 답이 있으면 빈 안내 아래 같은 줄. 들은 답도 없으면 아래 단추가 이미 「뺀 질문 N개」라 줄은 없다.
  10. 영상 바로 가기 칩은 색이 바로 바뀐다(`transitionProperty: 'transform'`). Astryx 단추의 125ms 색 전환이 엇갈려 두 칩이 한순간 같은 회색이 됐다(헤드리스 30ms 시점 실측으로 재현).
- **9차 써 보기 반영(2026-12-21, PO 결정 1~9).** 확인은 `shoot-s9.mjs`(375 스크린샷 s9-*.png + 320 넘침), `check-pending-scene.mjs`(실제 YouTube),
  규칙은 `s9-fixes.test.ts`·`own-sentence.test.ts`.
  1. **준비 중에 누른 장면 칩.** 「준비 중…」(덮개가 처음 걷히기 전)에 누르면 칩은 눌린 표시로 기다리고, 시작 표시가 걷히는 순간(`revealTimer`) 그 자리로 가서 멈춘다.
     전에는 재생이 시작되면(PLAYING) 바로 `holdFrame`했는데, 불러오는 중(BUFFERING)이면 멈춤·옮김이 흘려져 처음 화면에 남은 채 칩만 눌려 있었다(S씨 9차 1).
     지금은 옮긴 뒤 `confirmHold`가 0.8초마다 실제 자리를 보고 다르면 다시 멈추고 옮긴다(6번까지). 서 있는 플레이어(멈춤)면 `playVideo`로 깨운다.
     `check-pending-scene.mjs`: 스미가에시에서 0.3·2.5초에 「짓기」를 누르고 iframe 안 `<video>`의 실제 시각이 17초·멈춤인지 본다(웹 보안을 끈 확인용 Chrome).
     `HALF=1`(0.5배), `SLOW=1`(Fast 3G), `SCROLL=내림ms:올림ms`, `DELAYS=…`로 바꿔 본다. 헤드리스 Chrome에서는 고치기 전에도 재현되지 않았다(실기기 확인 필요).
  2. **정리 끝 버튼.** 오늘 기록이 남았으면 「다음 기록 정리하기」. 오늘 것을 다 끝냈으면 큰 버튼 「오늘 만든 카드 N장 보기」(없으면 「이어서 복습 N장」) → 「이번 주로」,
     밀린 지난 기록은 맨 아래 작은 글 단추 「밀린 기록 N개 · 나중에 해도 돼요」(ghost lg, 누르는 높이 44, 글은 supporting).
     홈 Dock: 오늘 기록이 있고 그중 정리 전이 없으면 순위 3(정리)을 건너뛴다(`planDock` `pendingToday`). 큰 버튼은 순위 4~6 그대로, 밀린 기록은 이번 주 카드의 줄
     「밀린 기록 N개 · 나중에 해도 돼요 · 12/18 · 안다리후리기」(`DockPlan.laterOrganize`, 시계 아이콘).
  3. **오늘 만든 카드 보기**(`screens/CardPreview.tsx`). 정리 흐름 안의 한 단계(`organized.isPreviewing`, 주소 그대로). 복습과 같은 꼴(종류 꼬리표·앞면 큰 문장·흰 카드 뒷면)을
     앞뒤 함께 펴서 한 장씩, 「미리 보기 1 / 2」·진행 막대, 「다음 카드」/「다 봤어요」. 평가·일정·reviewLog는 건드리지 않는다. 끝은 「내일 복습에 나와요」
     (`previewEndTitle`: 그 카드들이 처음 나오는 날, 같은 `nextReviewDate`) + 「오늘은 여기까지예요. 푹 쉬어요」 + 「이번 주로」.
     「오늘 만든」은 App이 그날 정리로 만든 카드 ID를 모은 것(`madeToday`, 저장 안 함). 그래서 `organizeSession`이 저장과 돌려주는 값에 같은 카드 ID를 쓰게 고쳤다(전에는 ID를 두 번 만들었다).
  4. **이 말 옮겨 쓰기**: 끝의 전언 말투를 뗀다(`lib/own-sentence.ts` `asOwnSentence`). 시킨 말(-(으)라고 하심·하셨어요·함·했어요 / -래요 / -라셨어요)·권한 말(-자고 하심) → 「…하기」,
     알려 준 말(-다고 하심 / -ㄴ대요) → 「…다」. 줄마다 끝만, 마침표·물결은 떼고. 맞는 꼴이 없거나 「그래요」 같은 맞장구는 그대로. 옮긴 뒤 입력칸에 초점, 커서는 끝.
  5. 저장 화면 「저장했어요 · …」는 고른 칩대로(`savedReachLine`): 해 봤어요(tried)만 「목표대로 해 봤어요」, 해 봤는데 막힘(tried-blocked)은 고른 말 그대로(「잡았는데 금방 끊겼어요」), 막힘 칩은 없음.
     저장 화면 시트는 `height="hug"`(글 바로 아래 단추).
  6. 오늘 기록이 있고 다음 수련이 오늘이면(앞당김 없음) 이번 주 카드의 「오늘 도장 가는 날이에요 · 수련 요일 바꾸기」 줄을 감춘다. 요일은 설정에서.
  7. 「도장 가는 날」 카드: 「오늘은 그만 보기」를 카드 아래 오른쪽 작은 글 단추로(제목 줄 전체 폭, 375 한 줄·320 두 줄).
  8. 들은 답 시트의 기술 이름 → 테두리 단추 「안오금띄기 보기 ›」(secondary lg, 44).
  9. 답 저장 알림: S씨 흐름(월요일 수련일 당일 답 → 화요일)과 앞당김·최근에 안 배운 기술은 실제 큐와 맞았다(`s9-fixes.test.ts`가 날마다 큐를 돌려 처음 드는 날과 맞춘다).
     밀린 카드가 하루 상한(20장)을 넘으면 그날 큐에 안 들어 「내일」이 틀렸다 → 그때는 「답을 적었어요. 밀린 복습 다음에 나와요」.

---

## 10. 사람에게 물어야 할 것

**(9차 써 보기) 정한 문구·남은 것.** 「미리 보기 N / M」, 「다음 카드」·「다 봤어요」, 미리 보기 끝 설명 「오늘은 여기까지예요. 푹 쉬어요」, 미리 보기 아래 「복습 때는 앞면만 보고 먼저 떠올려 봐요」,
심상 카드 뒷면 자리 「눈 감고 30초 동안 떠올려 보는 카드예요」, 이번 주 줄 「밀린 기록 N개」·「나중에 해도 돼요 · …」, 답 알림 「밀린 복습 다음에 나와요」는 작업자가 정했다.
정리 끝 「내일 복습에 먼저 나와요」(`organizedCopy`)는 하루 상한을 보지 않는다(답 알림과 같은 문제가 남음, 정리로 만든 카드는 「먼저」라 고치지 않았다).
스크립트 상태(2026-12-21): shoot-r6·r7·r9·r10·toast-copy after·try3, shoot-first-week 3단계, shoot-s-fixes 비교 시트 말풍선은 origin/main 393bf10에서도 같은 줄로 실패한다(고치지 않음). shoot-push-notice는 알림 서버 빌드(5191)가 있어야 해 돌리지 않았다.
준비 중 칩 버그는 헤드리스에서 재현되지 않아, 시작 표시가 걷힌 뒤 옮기기 + 실제 자리 다시 보기로 막았다. 실기기(S씨 환경)에서 다시 확인 필요.

**(8차 써 보기) 정한 문구·남은 것.** 저장 화면 문구(위 9장 「8차 써 보기 반영」 1)와 「오늘은 그만 보기」, 「뺀 질문 N개 · 답 없이 목록에서 뺀 질문이에요」, 설정 「저장했어요」는 작업자가 정했다.
스크립트 상태(2026-12-20, origin/main 9bd503b에서도 같음): shoot-r4·r6·r7·r9·r10·toast-copy·try3, shoot-first-week 3단계, shoot-s-fixes 비교 시트 말풍선은 예전 문구·흐름을 기다려 실패한다(이 작업과 무관, 고치지 않음).
답 지우기 확인 없음(써 보기 9)은 되돌리기 8초로 충분하다는 보고라 그대로. 실기기에서 바로 가기 칩 깜박임이 사라졌는지 확인 필요.

**(스펙 8·2차 다듬기) 남은 질문.**
- 「몸 연습을 대신하지 않아요」 고지(7장)를 「처음이에요」 카드에 넣을지.
- 「봤어요」 기록(`reviewSeen`)은 아직 아무 화면·검증 숫자에도 쓰지 않는다. 검증 데이터에 셀지.
- 실기기: 홈 화면 앱(iOS 독립 실행)에서 hidden 때 새 버전으로 바뀌는지, 바뀐 뒤 돌아오면 보던 주소에서 열리는지(헤드리스에서만 확인).

**(스펙 7) 오너 확인.** 한눈에 한 줄 11개는 2026-12-14 확인됨(`glance-check.md` 「오너 확인」). 장면·단계 표는 2026-12-15 S씨가 43줄 모두 확인(재확인 포함, `VIDEO_SCENES`에 실음).

**(스펙 7) 정해 주면 좋을 것.**
- 글 속 출처 링크(높이 21 안팎)는 44 규칙 밖으로 두었다(예전부터 글자 높이). 바꿀지.

**(스펙 7) 예전부터 있던 틈.** 덮개 동안(재생 시작 4.5초 안) 「멈춤」을 누르고 ‹ ›를 누르면 위와 같은 이유로 YouTube 일시정지 화면이 프레임 위에 남을 수 있다
(헤드리스에서 단계 바로 가기로 재현). → 2차 다듬기 1(4713f3e)에서 멈춤은 시작 표시가 사라질 때까지 덮고 기다렸다 멈추게 바꿨다(`check-video-pause.mjs`). 단계 바로 가기 경로는 다시 재지 않았다.

**(스펙 7) 실기기에서 볼 것.** iOS Safari에서 멈춘 채 0.2초 seekTo하면 프레임이 다시 그려지는지(헤드리스 Chrome은 1~3초 안에 그려짐), 멈춘 상태에서
YouTube 「동영상 더보기」 겹침이 실제 기기에서 뜨는지(헤드리스에서는 안 보임), 「영상 준비 중」 실측(9장 「측정」은 데스크톱 흉내다).

**(1차 개선) 실기기에서 볼 것.** iOS에서 홈 화면에 추가했을 때와 Android 설치 아이콘이 잘리지 않는지.

**(디자인 라운드 6) 실기기 확인 목록**은 `docs/design-round6.md` 5장 끝. 특히 44px·Dock +8px의 무게, 시트를 튕겨 닫는 느낌,
iOS Safari에서 칩 `:active`가 누르는 순간 보이는지.

**(디자인 라운드 6) 사범님께 물을 것을 계획 카드 안으로 옮길지.** 설계 4-1은 카드 안 「사범님께 물을 것 2 ▾」였다. 이번엔 히어로를
가볍게 두려고 따로 두고 접었다. 회고에서 생기는 질문(U5)이 들어오면 계획에 딸린 질문만 카드 아래 한 줄로 붙이는 안을 추천.

**(9라운드) 영상 실기기 확인.** 헤드리스 Chrome에서는 60초 남짓에서 유튜브가 재생을 끊어, 1분 넘는 영상(업어치기·밭다리후리기 등)의
반복은 끝까지 보지 못했다(1분 안쪽 영상 3개는 반복까지 확인). 실제 휴대전화에서도 끊기는지, 시작 지점이 자연스러운지.
목록은 `docs/content/video-intro-check.md` 「사람이 볼 것」.

**(10라운드) 스펙에 없어 정한 것. 다르면 알려 주세요.**
- 리듬 시트의 주 칸: 쉬는 주를 「쉼」 칸으로 넣고 그만큼 앞 주를 더 보여서, 쉬는 주가 있으면 칸이 8개를 넘는다(4열이 한 줄 늘어난다).
- 복귀 중 Dock은 스펙 표대로 「어제 다녀왔어요?」(순위 2)도 건너뛴다. 공백 뒤 어제 다녀온 사람은 「오늘 도장 다녀왔어요」 줄에서 날짜를 바꿔 남긴다.
- 「가볍게 N장」 문구는 복귀 중(첫 기록 전)에만. 첫 기록 뒤 그 주는 5장 상한만 남고 문구는 「복습 N장」이다.
- 쉬는 주 판정은 오늘이 든 주뿐 아니라 **그 수련일이 든 주**에도 건다(일요일에 다음 주 월요일 수련을 쉬는 주로 정했으면 앞당기지 않는다).
- 고치기에서 날짜를 옮겨도 `isReturn`은 다시 계산하지 않는다(저장할 때 한 번 정한 값).
- 이미 정리한 기록에서 건너뛴 기술이 남은 채로 기술을 더하면, 정리에서는 더한 기술만 묻고 건너뛴 기술은 시트의 「건너뛴 기술 적기」에 계속 남는다.

**(10라운드) 실기기에서 볼 것.** 기록 시트의 날짜 칸(`DateInput`)은 휴대폰에서 기기 날짜 선택기가 열린다. iOS는 `max`(오늘)를 회색으로
막지 못할 수 있어 앱이 오늘 뒤 날짜를 받지 않는다(`QuickLog`). 기기 선택기의 「완료」 뒤 주소(`?date=`)가 바뀌는지, 시트 위 테두리가 손잡이에 잘리지 않는지.

**(9라운드) 사범님께 확인받을 막는 법.** 거는 쪽 조건을 뒤집어 읽은 신호(화면에 「사범님 확인 전」)와 비워 둔 칸(7장). 목록은 `docs/content/defense-guides.md`.

**(9라운드) 잊은 계획의 이틀 전 규칙.** 「쉽게」 제안이 떴는데 사용자가 문장만 고친 경우도 이틀 전부터 나온다. 따로 구분할지.

**(7라운드) 빠른 기록에서 계획 칩이 시트 아래에 있다.** 기술 칩 8개 아래라 375×812에서 보이지만 기술이 많아지면 스크롤 밖으로 갈 수 있다.
실사용에서 놓치면 계획 칩을 위로 올릴지.

**(6라운드) 「바꾸기」로 넘긴 다음 순간도 제안 수락과 같은 졸업(graduated)으로 친다.** 이력(U6)에서 둘을 구분할지.

**(5라운드) 실기기 확인 목록.** 홈 인디케이터 위 Dock 여백(34px), 시트 닫힘 곡선의 느낌, 길게 눌러도 버튼 글자가 안 잡히는지,
접근성 이름이 한국어로 읽히는지(VoiceOver), 상세 들어오기 225ms가 느리지 않은지, 저전력 모드에서 움직임.

**(4라운드) 답 적기 → 사범님 지도 출처 설계안(미구현).** 「답 들었어요」를 누를 때 선택으로 한 줄 답을 받는다.
저장은 `questions[].answer: { text, date, instructor }`, 그리고 가이드 표시용으로 `instructorNotes[]`
(`{id, techniqueId, section, text, date, instructor}`)를 사용자 데이터에 둔다. 상세는 원본 JSON의 instructor 출처(0개)와
사용자 instructorNotes를 합쳐 해당 칸 맨 위에 「사범님 지도」로 보여 준다(`collectSources`가 이미 instructor를 앞에 둔다).
원본 JSON에 옮겨 적는 건 사람이 검토해 공개해도 되는 것만. 사범님 실명은 지칭(「○○도장 사범님」)으로.

**(4라운드) 가이드 질문의 칸 배정은 키워드 규칙이다**(`classifyQuestion`). 원본 JSON에 `askInstructor[]`를
`{text, section}`으로 바꾸면 규칙이 필요 없다. 콘텐츠 작성 쪽에 형식 변경을 부탁할지.

**데아시바라이(出足払)의 국내 공식 명칭.** 자료마다 갈린다. judo 사전 앱이 「나오는발차기」로 영상과 함께
싣고 있어서, 기술을 잃지 않도록 통합 DB에 넣되 `nameNote`로 「이름 확인이 필요해요」를 띄운다.
모두걸기(送足払, 오쿠리아시바라이)와는 **다른** 기술이다. 별칭으로 섞지 말 것(테스트가 지킨다).

**送襟絞(오쿠리에리지메)의 한국어 명칭.** judo-log(기획서 부록)는 「죽지걸어조르기」, judo 사전 앱은
「안아조르기」였다. 부록 쪽을 주 표기로 두고 다른 쪽을 별칭 + `nameNote`로 남겼다. 「죽지걸어조르기」는
片羽絞(카타하지메)를 가리키는 자료도 있어 확인이 필요하다.

**표준 설명이 빈 기술 40개.** 통합 DB 49개 중 `steps`/`mistakes`가 있는 건 사람이 확인한 9개뿐이다.
(4라운드: 출처 달린 기술 가이드가 16개에 생겼다. 2026-12-14 입문 4개(배대뒤치기·십자조르기·맨손조르기·팔가로누워꺾기)를 더해 20개, 2026-12-15 헷갈리는 기술 4개(한팔업어치기·업어떨어뜨리기·밭다리걸기·고쳐곁누르기)를 더해 24개, 2026-12-16 자주 배우는 메치기 4개(모두걸기·발뒤축후리기·허리튀기·허리돌리기)를 더해 28개, 같은 날 자주 배우는 굳히기 4개(어깨누르기·세로누르기·죽지걸어조르기·팔얽어비틀기)를 더해 32개, 오교 순서 메치기 4개(옆으로떨어뜨리기·어깨로메치기·안오금띄기·오금대떨어뜨리기)를 더해 36개, 가이드 없는 기술은 13개. 네 기술은 안전 high, 실전 상황 등은 출처가 없어 비움. 용어에 강도관·같은 쪽 맞잡기(아이요쓰)·엇잡기(겐카요쓰), 「오른쪽 맞잡기」는 오른손잡이식으로 잡는다는 뜻이라 풀지 않는다(Z씨 결정).)
judo에만 있던 19개의 일본어 발음 한글 표기(`jp`)는 로마자를 judo-log 표기 관례대로 옮긴 것이라
이름 정보지 설명이 아니다.

**낙법·예법 카드의 깊이.** 지금은 이름과 심상 유도까지만 담았다. 지도자 없이 글로 따라 하면
다치는 영역이라 앱이 표준 설명을 자처할 자리가 아니라고 봤는데, 도해까지 갈지는 사람이 정할 일.

**옛 judo 사전 앱을 언제, 어떻게 새 앱으로 넘길지.** 안: `packages/judo`의 `index.html`을 해시를 보존한 채
`/monorepo/judo-log/#/...`로 보내는 정적 리다이렉트 페이지로 바꾸고(새 앱 라우터가 옛 경로를 받는다),
서비스 워커 캐시를 비우는 `selfDestroying` PWA 설정으로 한 번 배포한다. 배포 워크플로가 바뀌므로 사람이 결정할 것.
