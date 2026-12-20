import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { VitePWA } from 'vite-plugin-pwa';

// @vitejs/plugin-react(babel)는 astryx CLI가 물고 있는 jscodeshift의 Babel 버전과
// 충돌해 설치되지 않는다. swc 플러그인으로 우회한 상태이니 되돌리지 말 것.
//
// base는 배포처마다 다르다.
//   - Vercel: 도메인 루트에 올라가므로 '/' (기본값)
//   - GitHub Pages: 모노레포 저장소의 Pages 루트를 독차지하지 않도록 서브패스에 올라가고,
//     워크플로가 BASE_PATH=/monorepo/judo-log/ 를 넣어준다
// 서브패스 값을 코드에 박아두면 Vercel에서 에셋이 전부 404가 나므로 환경변수로 받는다.
// 로컬 dev 서버는 편의를 위해 항상 루트로 둔다.
export default defineConfig(({ command }) => {
  const isPreview = process.argv.includes('preview');
  const useProdBase = command === 'build' || isPreview;
  const base = useProdBase ? (process.env.BASE_PATH ?? '/') : '/';

  return {
    base,
    plugins: [
      react(),
      // 지하철·지하 구간에서 쓰는 앱이라 오프라인 우선이 전제다(기획서 2장).
      VitePWA({
        // 새 워커는 기다리게 두고 언제 바꿀지는 앱이 정한다(src/lib/sw-update.ts). autoUpdate + 자동 주입 registerSW.js는
        // 열린 페이지를 옛 사전 캐시로 둔 채 워커만 바꿔, 배포 뒤 처음 열면 옛 버전이었다(scripts/check-sw-update.mjs)
        registerType: 'prompt',
        injectRegister: false,
        // 아이콘은 아래 globPatterns(png)가 이미 담는다. 켜 두면 사전 캐시 목록에 두 번 들어간다.
        includeManifestIcons: false,
        manifest: {
          name: '유도 복습 — 출퇴근길에 머리로 굴리는 유도',
          short_name: '유도 복습',
          description: '도장에서 30초 기록하고, 출퇴근길에 정리하고 복습하는 유도 입문자용 간격 반복 앱',
          lang: 'ko',
          // 배포 경로와 무관하게 매니페스트 위치 기준 상대경로로 계산되도록 함
          start_url: '.',
          scope: '.',
          display: 'standalone',
          background_color: '#F6F1E7',
          theme_color: '#F6F1E7',
          // 주소는 start_url과 같은 이유로 상대경로
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          // 「도장 가는 날」 잠금 화면 알림의 push·notificationclick(public/push-sw.js). 사전 캐시·업데이트 흐름은
          // generateSW 그대로 두고 핸들러만 더한다(injectManifest로 바꾸면 sw-update 흐름을 다시 짜야 해서)
          importScripts: ['push-sw.js'],
        },
      }),
    ],
  };
});
