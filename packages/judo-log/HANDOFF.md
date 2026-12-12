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
디자인 라운드 6(apple-design 점검: 이번 주 세 층·누르는 높이 44px·영상 준비 중·끌어 닫는 시트·흐름 움직임), 9라운드(막는 법 자료·대련 계획 심상 카드·영상 시작 지점 실측·쓰리테와 히키테 풀이)까지 얹은 상태**다
(9라운드 브랜치 `hoqn/judo-defense-imagery`. 그 앞은 `feat/judo-design-r6`, 그 아래 `feat/judo-sparring-plan` → `feat/judo-polish` → `feat/judo-guides` → `feat/judo-design-pass`).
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
node packages/judo-log/scripts/video-first-play.mjs [주소] [이름 …]   # 실제 YouTube: 첫 재생 시점·덮개 걷힐 때 영상 시점·반복 시점·건너뛰기 끔(r10-video-*.png). 잠들면 다시 잰다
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
| `src/screens/Tech.tsx` | 「기술」: Dock 검색 결과(기술·기본기·용어), 내 기술, 기본과 용어, 전체 사전(분류 탭) |
| `src/screens/Detail.tsx` | 기술 상세: [안전 high 카드] → 영상(자동 재생) → 요약 → 가이드/내 메모/이력(가이드 없으면 내 메모/표준/이력), 누르기 탈출 영상 |
| `src/screens/Guide.tsx` | 가이드 화면 조각(맨 위 안전 카드·요약·가이드 탭). `React.lazy`로 따로 묶여 원본 JSON과 함께 지연 로딩 |
| `src/screens/Basics.tsx` `Glossary.tsx` | 기본기(낙법·예법·기본 움직임), 용어 37개. judo 사전 앱에서 옮김(쓰리테·히키테만 가이드 원문에서) |
| `src/screens/PlanCard.tsx` | 이번 주 맨 위 「대련 계획」 카드: 문장(display-3)·힘 줄 곳·사다리 「2 / 4」·지난 회고 한 줄·제안 배너(수락/「한 번 더」)·「바꾸기」 |
| `src/screens/PlanChangeSheet.tsx` | 「바꾸기」 시트: 다음 순간으로 / 한 단계 쉽게 / 처음부터 다시 / 문장만 고치기 / 이번 주는 계획 없이 |
| `src/screens/PlanBuilder.tsx` | 계획 만들기 흐름(P1 순간 고르기 → P2 칸 채우기). `React.lazy`로 가이드 원본과 함께 지연 로딩 |
| `src/lib/plan.ts` | **대련 계획 순수 함수**(가이드 JSON 안 씀): 문장 조립·길이, 회고 판정(사다리 상수는 파일 맨 위 한 곳), 제안, 계획 바꾸기, 회고 연결(U4·U5용 `planForSession`·`isLoopClosed` 포함) |
| `src/lib/plan-materials.ts` | 칸 재료(가이드 신호·힘 줄 곳·이어 갈 기술 허용 3쌍·출처 줄)와 계획에 담는 질문, 칸 맞추기(`settlePlan`), 막기 칸 기록순. 가이드 JSON을 쓰므로 빌더·R4와 함께 지연 로딩 |
| `src/lib/plan-cards.ts` | 대련 계획 심상 카드(U5): 활성 계획마다 한 장 맞추기(`syncPlanCards`, 불러올 때와 바꿀 때 같은 함수), 계획 바꾸기는 모두 `applyPlans`로, 잊었을 때 이틀 전(`rehearsalOf`) |
| `src/lib/review-state.ts` | 복습 큐와 진행 상태 순수 함수. 이번 주의 장수·복습 화면·하던 자리·「이어서 복습 N장」·계획 저장 알림이 모두 여기 하나로 계산 |
| `src/lib/origin-line.ts` `src/screens/SourceLinks.tsx` | 출처 한 줄, 출처 링크 목록(가이드와 막는 법이 같이 씀) |
| `src/screens/DefenseNotes.tsx` | 계획 만들기 「상대가 공격해 올 때」의 막는 법 근거(접힌 5칸). 확인 전 표시 포함 |
| `src/lib/plan-loop.ts` | 회고 연결 상태 바꾸기(빠른 기록 + 계획 칩, 정리 RP). `use-app-state`와 끝에서 끝까지 테스트(`plan-loop.test.ts`)가 같이 씀 |
| `src/screens/PlanChips.tsx` | 「어디까지 갔어요?」·「어디서 하얘졌어요?」 칩. 빠른 기록과 RP가 같이 씀 |
| `src/screens/PlanReflect.tsx` | 정리 RP 「계획 돌아보기」(기술 정리 다음). 탈의실 답이 골라진 채로 |
| `src/screens/NextPlan.tsx` | 정리 R4 「다음 계획」. 정리 끝(Handoff)을 대신한다. 지연 로딩(가이드 신호로 「다른 신호」 후보) |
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
| `src/components/VideoPlayer.tsx` | YouTube 래퍼. 무음 자동 재생(끄면 눌러서), 인트로 건너뛰기·반복, 누르면 소리, 정지 화면·오프라인 자리 표시. 16:9 상자 규칙은 파일 주석. div를 쓰는 곳 |
| `src/components/MediaIcons.tsx` | 재생·스피커 SVG (Astryx 이름 아이콘에 없음) |
| `src/components/Motion.tsx` | **들어오는 움직임 `Reveal` 하나**(5라운드). 프리셋 drop·push·next·rise(라운드 6), WAAPI로 transform·opacity만, 모션 토큰을 런타임에 읽음. `FlowEntryContext`(흐름에 들어간 시각). div를 쓰는 곳 |
| `src/data/astryx-ko.ts` | Astryx 자체 문구 한국어(26개, 자동 생성 `scripts/astryx-ko.mjs`). `App`의 `InternationalizationProvider overrides` |
| `src/components/GearIcon.tsx` | 톱니 SVG (Astryx 이름 아이콘에 settings가 없음) |
| `src/types.ts` | 도메인 타입 전부. `AppState.schemaVersion = 2`. `questions`·`settings.autoplayVideo`·`plans`·`planChecks`·`planOffWeeks`·`organizeDraft`와 선택 키 `Session.skippedTechniqueIds`·`Card.organizedAt`·`Card.planId`·`Card.rehearsedAt`·`Card.archivedAt`은 v2에 더한 키(버전 그대로) |
| `docs/content/technique-guides.json` `.md` | **기술 가이드 원본**(16개, 출처 41개, 질문 70개). 형식은 .md 0장. 내용은 여기서만 고친다 |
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
| `src/lib/organize.ts` | 정리 끝 → 카드 생성 순수 함수(`organizeState`, 건너뛴 기술의 카드 규칙 포함). 만든 카드 수 `made`도 여기서 센다. 초안에서 이어 쓸 자리 정하기(`resumeOrganize`), 다음 기술 초안(`advanceDraft`), 「되돌리기」(`undoSkipState`), 저장된 초안 확인 |
| `src/lib/step-cards.ts` | 「순서」 카드는 기술당 한 장. 저장된 중복 모으기(`dedupeStepCards`, `reconcile`·`migrateV1`이 부른다) |
| `src/lib/persist.ts` | 앱을 열 때 영구 저장 요청(`navigator.storage.persist`). 실패해도 조용히 넘어간다 |
| `src/lib/backup.ts` | 백업 JSON 만들기·읽기(봉투 없는 v1/v2 상태도 받음)·내려받기 |
| `src/lib/router.ts` | 해시 라우터. `parseHash`는 순수 함수, 옛 judo 주소 리다이렉트 포함 |
| `src/lib/primary-action.ts` | **Dock 주 버튼 규칙**(설계 3-4). 상태 → `DockPlan` 순수 함수 |
| `src/lib/scheduler.ts` | 간격 계산, 오늘 큐 만들기, 수련일 보정(`boostRule`), **계획 카드를 앞에 올릴지 정하는 단 하나의 판정(`planFirstRule`)**, 실제로 다음에 나오는 날(`nextReviewDate`), 하루 상한 |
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
`App` → `Theme` → `LayerProvider` → `Shell`(여기서 `useToast`) 구조다.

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

그리고 새로 쓴 컴포넌트마다 `pnpm exec astryx component <이름>`으로 prop 값을 대조한다.
화면 규칙(div/className/hex/px 금지)은 `screens/`와 `App.tsx`에만 걸린다. DOM을 직접 다뤄야 하는 것은
`components/`에 격리한다(설계 가정 A3).

**vitest를 넣은 이유**: 데이터 마이그레이션과 주 버튼 규칙은 틀려도 화면에서 바로 안 보이고, 틀리면
쓰던 복습 기록을 잃거나 엉뚱한 일을 시킨다. 순수 함수로 빼 두고 테스트로 묶었다. Vite와 설정을 공유해
별도 설정 파일이 필요 없다.

## 7. 아직 안 된 것

**막는 법에서 비워 둔 칸**(출처를 못 찾음, 화면은 질문으로 대신): 업어치기에서 이어지는 되치기, 네 기술 모두 버티는 막기 방법,
네 기술 밖의 막는 법. 자료가 생기면 `docs/content/defense-guides.json`만 고친다.

**대련 계획 U5~U6**(설계 `docs/design-round4-sparring-plan.md`): 회고에서 생기는 질문(U5의 남은 것), 관찰·복귀·휴식 주와
계획 이력(U6), 「오늘 못 가요」. 쉬는 주와 복귀 중에 계획 카드를 앞에 올리지 않는 조건은 `scheduler.ts`의 `planFirstRule`에 더한다. U4(7라운드)에서 빠진 것: 계획 없는 주의 S4 순간 칩(저장할 계획이 없다), 회고 R2 「넘어간 장면」
A/B 칩(1단계 미구현이라 설계 6-4의 순간 꼬리표는 R2를 만들 때 붙인다. `suggestMoment`는 이미 `sceneMoments`를 받는다),
R4 둘째 쉽게 후보가 빈 칸일 때 계획 만들기가 첫 후보로 열리는 것(지금 데이터에서는 생기지 않음).

**1단계(MVP) 기능 전부**: 대련 기록(S2~S4), 회고 칩 → 상황 카드, 다음 수련 목표, 사범님께 물을 것(가이드 질문 담기만 됨, 회고에서 생기는 질문·답 적기는 아직),
최근 8주 리듬 + 휴식 주, 복귀 모드, 기술 상세의 대련 횟수.
끼울 자리는 만들어 두었다.
- 주 버튼: `lib/primary-action.ts` 머리 주석의 「1단계에서 끼울 자리」. `isRestWeek`는 지금 늘 false
- 「못 갔어요」 답은 `AppState.checkins`에 남는다. 8주 리듬·복귀 모드의 재료다
- 빠른 기록 시트는 `BottomSheet` 하나다. S2~S4는 `BottomSheetSwitcher`로 바꿔 끼우면 된다

**0단계 안에서 줄인 것**
- Dock의 「이어서 하기」(순위 0)는 복습만 안다. 정리도 쓰던 자리부터 이어지지만(9장 「정리 초안」) 버튼 문구는 「정리하기」 그대로다
- 첫 사용(수련 요일 → 「지난번 뭐 했어요?」), 「몸 연습을 대신하지 않아요」 고지 `Banner`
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
- **정리로 새로 생긴 카드의 첫 복습은 3일 뒤(2차 개선).** 전에는 문구만 3일 뒤이고 날짜는 오늘이라 쓰자마자 다시 물었다.
  step 1의 간격(`INTERVALS`)이다. 이미 있던 카드의 날짜는 안 바꾼다.
- **방금 떠올린 카드는 그날 앞당기지 않는다(2차 개선).** 수련 1~2일 전 앞당김에서 그날 정리로 만들거나 당긴 카드(`Card.organizedAt`)와
  그날 이미 복습한 카드(`reviewLog`)를 뺀다. 다음 날부터는 원래 규칙대로다. 복습일이 된 카드는 상관없이 나온다.
  **수련 전날 정리한 카드가 그 수련 전에 다시 안 나오는 것은 의도한 동작이다.**
- **정리 끝 화면의 「다음 복습은 내일이에요 / N일 뒤예요」는 실제 날이다(2차 개선).** 큐와 같은 조건(`boostRule`)으로 계산하므로
  (`nextReviewDate`) 앞당김 규칙을 바꾸면 문구도 따라간다. 메모를 쓴 카드 중 가장 이른 날, 건너뛴 카드와 하루 상한은 세지 않는다.
  복습 평가 버튼 아래 「N일 후」는 그대로 간격만 보인다.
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
  사범님께 물을 것(수련일과 그다음 날만 펼침, 다른 날 「답 들었어요」는 +1탭) → 지난 기록(최근 한 주, 나머지 접힘).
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
  한 번만 둔다(내 기술·검색·시합 금지처럼 섞인 목록은 줄마다). 기록이 있으면 「기술」 기본 탭은 「내 기술」, 없으면 「입문 먼저」.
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
---

## 10. 사람에게 물어야 할 것

**(1차 개선) 실기기에서 볼 것.** iOS에서 홈 화면에 추가했을 때와 Android 설치 아이콘이 잘리지 않는지.

**(디자인 라운드 6) 실기기 확인 목록**은 `docs/design-round6.md` 5장 끝. 특히 44px·Dock +8px의 무게, 시트를 튕겨 닫는 느낌,
iOS Safari에서 칩 `:active`가 누르는 순간 보이는지.

**(디자인 라운드 6) 사범님께 물을 것을 계획 카드 안으로 옮길지.** 설계 4-1은 카드 안 「사범님께 물을 것 2 ▾」였다. 이번엔 히어로를
가볍게 두려고 따로 두고 접었다. 회고에서 생기는 질문(U5)이 들어오면 계획에 딸린 질문만 카드 아래 한 줄로 붙이는 안을 추천.

**(9라운드) 영상 실기기 확인.** 헤드리스 Chrome에서는 60초 남짓에서 유튜브가 재생을 끊어, 1분 넘는 영상(업어치기·밭다리후리기 등)의
반복은 끝까지 보지 못했다(1분 안쪽 영상 3개는 반복까지 확인). 실제 휴대전화에서도 끊기는지, 시작 지점이 자연스러운지.
목록은 `docs/content/video-intro-check.md` 「사람이 볼 것」.

**(9라운드) 사범님께 확인받을 막는 법.** 거는 쪽 조건을 뒤집어 읽은 신호(화면에 「사범님 확인 전」)와 비워 둔 칸(7장). 목록은 `docs/content/defense-guides.md`.

**(9라운드) 자연본체.** 업어치기 들어가는 법에 낱말만 있고 설명이 없어 풀지 않았다. 용어 데이터의 「자연체」와 같은 뜻으로 이어도 되는지.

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
(4라운드: 출처 달린 기술 가이드가 16개에 생겼다. 가이드 없는 기술은 33개.)
judo에만 있던 19개의 일본어 발음 한글 표기(`jp`)는 로마자를 judo-log 표기 관례대로 옮긴 것이라
이름 정보지 설명이 아니다.

**낙법·예법 카드의 깊이.** 지금은 이름과 심상 유도까지만 담았다. 지도자 없이 글로 따라 하면
다치는 영역이라 앱이 표준 설명을 자처할 자리가 아니라고 봤는데, 도해까지 갈지는 사람이 정할 일.

**옛 judo 사전 앱을 언제, 어떻게 새 앱으로 넘길지.** 안: `packages/judo`의 `index.html`을 해시를 보존한 채
`/monorepo/judo-log/#/...`로 보내는 정적 리다이렉트 페이지로 바꾸고(새 앱 라우터가 옛 경로를 받는다),
서비스 워커 캐시를 비우는 `selfDestroying` PWA 설정으로 한 번 배포한다. 배포 워크플로가 바뀌므로 사람이 결정할 것.
