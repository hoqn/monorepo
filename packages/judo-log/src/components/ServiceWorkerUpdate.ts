import { registerSW } from 'virtual:pwa-register';
import { createUpdateController } from '../lib/sw-update';
import { hasUnsavedInput } from '../lib/unsaved-input';

/**
 * 서비스 워커 등록과 새 버전 바꾸기(판단은 `lib/sw-update.ts`). main.tsx가 한 번 부른다.
 *
 * 예전에는 vite-plugin-pwa가 넣는 registerSW.js(autoUpdate)가 등록만 했다. 새 워커가 깔려도 열린 페이지는 옛 사전 캐시의
 * JS로 떠 있어서, 배포 뒤 처음 열면 옛 버전이고 두 번째에야 새 버전이었다(scripts/check-sw-update.mjs로 재현).
 * 지금은 `registerType: 'prompt'`로 새 워커를 기다리게 두고, 언제 바꿀지를 앱이 정한다.
 */
export function startServiceWorkerUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  let registration: ServiceWorkerRegistration | undefined;

  const updates = createUpdateController({
    sinceLoad: () => performance.now(),
    now: () => Date.now(),
    activateWaiting: () => void updateSW(),
    reload: () => window.location.reload(),
    storage: safeSessionStorage(),
    hasUnsavedInput,
  });

  const markInput = () => {
    updates.onUserInput();
    INPUT_EVENTS.forEach((type) => window.removeEventListener(type, markInput, true));
  };
  INPUT_EVENTS.forEach((type) => window.addEventListener(type, markInput, { capture: true, passive: true }));

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh: () => updates.onWaiting(),
    // 맡는 워커가 바뀌었다. 기본(바로 새로고침) 대신 판단에 맡긴다
    onNeedReload: () => updates.onControllerChanged(),
    onRegisteredSW: (_url, r) => {
      registration = r;
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') updates.onHidden();
    // 앞으로 왔다: 새 버전이 있는지 본다(받으면 onNeedRefresh)
    else void registration?.update().catch(() => undefined);
  });
}

/** 「무언가를 하기 시작했다」로 치는 입력 */
const INPUT_EVENTS = ['pointerdown', 'keydown', 'input'] as const;

function safeSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
