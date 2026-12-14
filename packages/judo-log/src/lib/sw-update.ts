/**
 * 새 버전으로 언제 바꾸는가(서비스 워커 갱신, 2026-12-14 Z씨 결정). 판단은 여기 한 곳에만 둔다.
 * 브라우저 쪽(등록·이벤트)은 `components/ServiceWorkerUpdate.ts`가 붙인다.
 *
 * - 앱을 열고 아직 아무것도 하지 않았으면 새 버전이 오자마자 바꾼다(한 번 깜빡여도 된다).
 * - 무언가를 하기 시작했으면 바로 바꾸지 않는다(적던 글·정리·복습 진행). 앱이 뒤로 갈 때(hidden) 바꾸거나 다음에 열 때 바뀐다.
 * - 저장하지 않은 입력이 있는 동안(`lib/unsaved-input.ts`: 빠른 기록·고치기 시트 등)은 뒤로 가도 바꾸지 않고 기다린다.
 *   입력이 없어진 뒤의 다음 hidden이나 다음 열기에 바뀐다. 새로 열 때(손대기 전)는 이 표시와 상관없이 바로 바뀐다.
 * - 안내 문구나 버튼은 없다.
 * - 새로고침은 되풀이하지 않는다: 이 탭에서 `RELOAD_GUARD_MS` 안에 한 번 새로고침했으면 다시 하지 않는다.
 *
 * 「시작했다」: 첫 사용자 입력(pointerdown·keydown·input) 또는 문서가 뜬 지 `QUIET_WINDOW_MS`가 지남.
 * 손을 대지 않고 읽기만 하는 사람도 있어서, 읽던 화면이 한참 뒤 갑자기 깜빡이지 않게 시간으로도 끊는다.
 * 새 버전을 받는 데(사전 캐시) 보통 1~3초라 10초면 여는 순간의 갱신은 거의 다 이 창 안에 든다.
 */
export const QUIET_WINDOW_MS = 10_000;
export const RELOAD_GUARD_MS = 60_000;
/** 마지막으로 새 버전 때문에 새로고침한 때(sessionStorage). 탭마다 따로다 */
export const RELOAD_AT_KEY = 'judo-log:sw-reloaded-at';

export interface UpdateDeps {
  /** 문서가 뜬 뒤 지난 시간(ms) */
  sinceLoad: () => number;
  /** 지금 시각(ms, Date.now) */
  now: () => number;
  /** 대기 중인 새 서비스 워커에 skipWaiting을 보낸다. 맡는 워커가 바뀌면 `onControllerChanged`가 불린다 */
  activateWaiting: () => void;
  reload: () => void;
  /** sessionStorage 같은 것. 실패해도 된다 */
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  /** 저장하지 않은 입력이 있는가(`hasUnsavedInput`). 있으면 hidden에도 기다린다 */
  hasUnsavedInput: () => boolean;
}

export interface UpdateController {
  /** 첫 사용자 입력 */
  onUserInput: () => void;
  /** 새 서비스 워커가 깔려 기다린다 */
  onWaiting: () => void;
  /** 이 페이지를 맡는 서비스 워커가 새것으로 바뀌었다(이 탭이 보냈든 다른 탭이 보냈든) */
  onControllerChanged: () => void;
  /** 앱이 뒤로 갔다(visibilitychange hidden) */
  onHidden: () => void;
  /** 지금 상태(테스트용) */
  state: () => { hasStarted: boolean; pending: 'none' | 'waiting' | 'reload'; isApplying: boolean };
}

/** 아직 시작하지 않았는가 */
export function isUntouched(hasInput: boolean, sinceLoadMs: number): boolean {
  return !hasInput && sinceLoadMs < QUIET_WINDOW_MS;
}

/** 이 탭에서 새로고침해도 되는가(되풀이 막기) */
export function mayReload(lastReloadAt: number | null, now: number): boolean {
  return lastReloadAt === null || !Number.isFinite(lastReloadAt) || now - lastReloadAt > RELOAD_GUARD_MS;
}

export function createUpdateController(deps: UpdateDeps): UpdateController {
  let hasInput = false;
  /** 새 버전이 와 있지만 아직 안 보인다: 'waiting'은 skipWaiting 전, 'reload'는 워커는 바뀌었고 새로고침만 남음 */
  let pending: 'none' | 'waiting' | 'reload' = 'none';
  /** 이 탭이 바꾸기로 했다. 그 뒤 워커가 바뀌면 바로 새로고침한다 */
  let isApplying = false;

  const untouched = () => isUntouched(hasInput, deps.sinceLoad());

  const reload = () => {
    let last: number | null = null;
    try {
      const raw = deps.storage?.getItem(RELOAD_AT_KEY);
      last = raw === null || raw === undefined ? null : Number(raw);
    } catch {
      last = null;
    }
    const now = deps.now();
    if (!mayReload(last, now)) return;
    try {
      deps.storage?.setItem(RELOAD_AT_KEY, String(now));
    } catch {
      // 못 적어도 새로고침은 한다. 되풀이는 워커가 한 번만 바뀌는 것으로도 막힌다
    }
    pending = 'none';
    deps.reload();
  };

  const apply = () => {
    isApplying = true;
    deps.activateWaiting();
  };

  return {
    onUserInput: () => {
      hasInput = true;
    },
    onWaiting: () => {
      pending = 'waiting';
      if (untouched()) apply();
    },
    onControllerChanged: () => {
      if (isApplying || untouched()) reload();
      else pending = 'reload';
    },
    onHidden: () => {
      // 적던 것이 있으면 기다린다. 입력이 없어진 뒤의 다음 hidden이나 다음 열기에 바뀐다
      if (deps.hasUnsavedInput()) return;
      if (pending === 'reload') reload();
      else if (pending === 'waiting') apply();
    },
    state: () => ({ hasStarted: !untouched(), pending, isApplying }),
  };
}
