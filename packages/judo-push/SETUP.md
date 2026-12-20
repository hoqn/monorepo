# judo-push 설정 (오너가 할 일)

유도 복습(judo-log)의 「도장 가는 날」 잠금 화면 알림 서버예요. Cloudflare Workers 무료 플랜(Cron 15분 + KV)으로 돌아가고, 내용 없는 Web Push만 보내요(질문 내용·개수는 서버로 가지 않아요).
아래를 다 하기 전까지 앱에는 알림 설정 줄이 보이지 않아요(지금 배포 그대로).

모든 명령은 `packages/judo-push`에서 실행해요.

1. Cloudflare 가입: https://dash.cloudflare.com/sign-up (무료 플랜이면 충분)
2. 로그인: `npx wrangler login`
3. KV 만들기: `npx wrangler kv namespace create SUBSCRIPTIONS` → 나온 `id`를 `wrangler.toml`의 `REPLACE_WITH_KV_NAMESPACE_ID` 자리에 넣고 커밋
4. VAPID 키 만들기: `node scripts/gen-vapid.mjs` → 비밀키 한 줄과 공개키 한 줄이 나와요(어디에도 커밋하지 말 것)
5. 비밀키 넣기: `npx wrangler secret put VAPID_PRIVATE_KEY` → 4의 비밀키(JSON 한 줄) 붙여 넣기
6. 연락처 넣기: `npx wrangler secret put VAPID_SUBJECT` → `mailto:본인 메일` (푸시 서비스가 문제 있을 때 연락하는 곳)
7. 배포: `npx wrangler deploy` → 나온 주소(`https://judo-push.<계정>.workers.dev`)를 적어 두기
8. 확인: `curl https://judo-push.<계정>.workers.dev/` → `{"ok":true}`
9. GitHub 저장소 → Settings → Secrets and variables → Actions → **Variables** 탭에 두 개 추가
   - `VITE_PUSH_API_URL` = 7의 주소(끝에 / 없이)
   - `VITE_VAPID_PUBLIC_KEY` = 4의 공개키
10. Actions에서 「GitHub Pages build & deploy」를 Run workflow로 한 번 돌리기(`pages-deploy.yml`이 두 변수를 읽어 빌드해요. 변수가 없으면 알림 없이 지금처럼 빌드)
11. 폰에서 확인: 앱 → 톱니 → 「도장 가는 날 알림」 → 켜기 (iPhone은 Safari 공유 → 홈 화면에 추가 후 홈 화면 아이콘으로 열어야 해요)

## 알아 둘 것

- 비밀값은 `wrangler secret`에만 있어요. 저장소·`wrangler.toml`에 적지 마세요. 로컬 시험용 `.dev.vars`는 `.gitignore`에 있어요.
- Vercel 등 다른 주소에서도 쓰려면 `wrangler.toml`에 `[vars] EXTRA_ORIGINS = "https://…"`(쉼표로 여러 개)를 더하고 다시 배포해요.
- 무료 플랜 한도: Cron 한 번에 바깥 요청 50개 → 한 번에 최대 45대까지 보내요(같은 15분 칸에 더 있으면 그날은 빠져요). KV 쓰기 하루 1,000번(보낼 때·설정 바꿀 때 한 번씩).
- 키를 바꾸면(4~5 다시) 기존 구독은 전부 무효가 돼요. 앱에서 알림을 껐다 다시 켜야 해요.
- 로그: `npx wrangler tail` (Cron마다 `{"event":"schedule","due":…,"sent":…}` 한 줄)

## 로컬에서 돌려 보기

```sh
node scripts/gen-vapid.mjs   # 시험용 키
# .dev.vars (커밋 금지)
#   VAPID_PRIVATE_KEY='<비밀키 JSON>'
#   VAPID_SUBJECT=mailto:test@example.com
npx wrangler dev --test-scheduled --port 8799
curl "http://localhost:8799/__scheduled?cron=*/15+*+*+*+*"   # Cron 한 번
```

앱은 `VITE_PUSH_API_URL=http://127.0.0.1:8799 VITE_VAPID_PUBLIC_KEY=<공개키>`로 빌드해 `vite preview`로 열어요(서비스 워커가 필요해서 dev 서버로는 안 돼요).
화면 확인: `packages/judo-log/scripts/shoot-push-notice.mjs`.

## API

| 요청 | 본문/헤더 | 응답 |
|---|---|---|
| `POST`·`PUT /subscriptions` | `{ id, token, subscription: { endpoint, keys }, weekdays: [0~6], time: "HH:MM"(15분 단위), timing: "day"\|"eve", timeZone }` | 201 새로 / 200 고침 / 400 검증 / 403 토큰 다름 / 413 4KB 넘음 |
| `DELETE /subscriptions/:id` | `Authorization: Bearer <token>` | 204 / 403 |

- KV 키 하나 = 구독 하나(`sub:<id>`). 값에는 푸시 주소와 토큰 해시(SHA-256)만, 스케줄은 메타데이터에 둬서 Cron이 list 한 번으로 판정해요.
- 푸시 주소는 FCM·Mozilla·Apple·WNS 호스트만 받아요.
- 404/410을 받으면 그 구독을 지우고, 보낸 날(그 시간대 날짜)을 적어 같은 날 두 번 보내지 않아요.
