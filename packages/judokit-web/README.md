# @hoqn/judokit-web

JudoKit 웹: 검색과 공유 링크로 여는 유도 기술 참고 페이지. 1단계는 기술 상세(`/techniques/[id]/`) 49장만.

- 내용은 `../judo-app/src/data/*`와 `../judo-app/src/lib/*`의 순수 함수에서 그대로 읽는다(복사하지 않는다).
- Astro 정적 출력, 일반 CSS(앱 토큰을 옮긴 `src/styles/tokens.css`), 클라이언트 JS는 영상 재생용 작은 스크립트 하나.

## 실행

```sh
nvm use            # Node 22.24 (Astro 7.5는 22.23.4 이상)
pnpm install
pnpm dev           # http://localhost:4321/techniques/o-soto-gari/
pnpm verify        # astro check → build → vitest
```

## 설정 (`site.config.mjs`)

- `JUDOKIT_SITE_URL`: 캐노니컬·OG 주소. 기본은 자리표시자 `https://judokit.example`.
- `JUDOKIT_INDEX=1`: 출시 때만. 꺼져 있으면 모든 페이지 `noindex`, 사이트맵 없음.

## 스크립트

- `node scripts/screenshots.mjs <폴더>`: 네 기준 페이지 × 360/768/1440 × 라이트/다크 (dev 또는 preview 서버가 4321에 떠 있어야 함, 헤드리스 Chrome)
- `node scripts/interact.mjs <폴더>`: 용어 풀이 키보드 열기·닫기, 단계 시각 → 플레이어
