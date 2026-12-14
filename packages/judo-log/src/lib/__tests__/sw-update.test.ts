import { describe, expect, it } from 'vitest';
import { hasUnsavedInput, setUnsavedInput } from '../unsaved-input';
import { QUIET_WINDOW_MS, RELOAD_AT_KEY, RELOAD_GUARD_MS, createUpdateController, isUntouched, mayReload } from '../sw-update';

/** 새 버전으로 언제 바꾸는가(서비스 워커 갱신) */

function setup(sinceLoad = 1_000) {
  const clock = { sinceLoad, now: 1_000_000, unsaved: false };
  const calls: string[] = [];
  const store = new Map<string, string>();
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const c = createUpdateController({
    sinceLoad: () => clock.sinceLoad,
    now: () => clock.now,
    activateWaiting: () => calls.push('activate'),
    reload: () => calls.push('reload'),
    storage,
    hasUnsavedInput: () => clock.unsaved,
  });
  return { c, calls, clock, store };
}

describe('「시작했다」 기준', () => {
  it('입력이 없고 문서가 뜬 지 10초 안이면 아직 시작 전', () => {
    expect(isUntouched(false, 0)).toBe(true);
    expect(isUntouched(false, QUIET_WINDOW_MS - 1)).toBe(true);
    expect(isUntouched(false, QUIET_WINDOW_MS)).toBe(false);
    expect(isUntouched(true, 10)).toBe(false);
  });
});

describe('열고 손대기 전에 새 버전이 오면 바로 바꾼다', () => {
  it('대기 중인 새 워커 → skipWaiting → 워커가 바뀌면 한 번 새로고침', () => {
    const { c, calls } = setup();
    c.onWaiting();
    expect(calls).toEqual(['activate']);
    c.onControllerChanged();
    expect(calls).toEqual(['activate', 'reload']);
  });
});

describe('시작한 뒤에 오면 바로 바꾸지 않는다', () => {
  it('입력한 뒤 새 워커가 오면 기다렸다가 뒤로 갈 때(hidden) 바꾼다', () => {
    const { c, calls } = setup();
    c.onUserInput();
    c.onWaiting();
    expect(calls).toEqual([]);
    expect(c.state().pending).toBe('waiting');
    c.onHidden();
    expect(calls).toEqual(['activate']);
    c.onControllerChanged();
    expect(calls).toEqual(['activate', 'reload']);
  });

  it('입력이 없어도 10초가 지났으면 시작한 것으로 본다(읽던 화면이 갑자기 깜빡이지 않게)', () => {
    const { c, calls } = setup(QUIET_WINDOW_MS + 1);
    c.onWaiting();
    expect(calls).toEqual([]);
  });

  it('다른 탭이 워커를 바꿨으면 이 탭은 뒤로 갈 때 새로고침만 한다', () => {
    const { c, calls } = setup();
    c.onUserInput();
    c.onControllerChanged();
    expect(calls).toEqual([]);
    expect(c.state().pending).toBe('reload');
    c.onHidden();
    expect(calls).toEqual(['reload']);
  });

  it('새 버전이 없으면 뒤로 가도 아무것도 하지 않는다', () => {
    const { c, calls } = setup();
    c.onUserInput();
    c.onHidden();
    expect(calls).toEqual([]);
  });
});

describe('새로고침은 되풀이하지 않는다', () => {
  it('이 탭에서 1분 안에 한 번 새로고침했으면 다시 하지 않는다', () => {
    const { c, calls, store, clock } = setup();
    store.set(RELOAD_AT_KEY, String(clock.now - 5_000));
    c.onWaiting();
    c.onControllerChanged();
    expect(calls).toEqual(['activate']);
  });

  it('새로고침할 때 시각을 남기고, 1분이 지나면 다시 할 수 있다', () => {
    const { c, calls, store, clock } = setup();
    c.onWaiting();
    c.onControllerChanged();
    expect(store.get(RELOAD_AT_KEY)).toBe(String(clock.now));
    expect(calls).toEqual(['activate', 'reload']);
    expect(mayReload(clock.now, clock.now + RELOAD_GUARD_MS)).toBe(false);
    expect(mayReload(clock.now, clock.now + RELOAD_GUARD_MS + 1)).toBe(true);
    expect(mayReload(null, clock.now)).toBe(true);
    expect(mayReload(Number('x'), clock.now)).toBe(true);
  });

  it('저장소를 못 쓰면 새로고침은 한다', () => {
    const calls: string[] = [];
    const c = createUpdateController({
      sinceLoad: () => 0,
      now: () => 1,
      activateWaiting: () => calls.push('activate'),
      reload: () => calls.push('reload'),
      hasUnsavedInput: () => false,
      storage: {
        getItem: () => {
          throw new Error('막힘');
        },
        setItem: () => {
          throw new Error('막힘');
        },
      },
    });
    c.onWaiting();
    c.onControllerChanged();
    expect(calls).toEqual(['activate', 'reload']);
  });
});

describe('저장하지 않은 입력이 있으면 뒤로 가도 기다린다', () => {
  it('빠른 기록 시트를 연 채 새 버전이 오면 hidden에도 그대로, 닫은 뒤의 hidden에 바꾼다', () => {
    const { c, calls, clock } = setup();
    c.onUserInput();
    clock.unsaved = true;
    c.onWaiting();
    c.onHidden();
    expect(calls).toEqual([]);
    expect(c.state().pending).toBe('waiting');
    clock.unsaved = false;
    c.onHidden();
    expect(calls).toEqual(['activate']);
    c.onControllerChanged();
    expect(calls).toEqual(['activate', 'reload']);
  });

  it('다른 탭이 워커를 바꿨어도 입력이 있는 동안은 새로고침하지 않는다', () => {
    const { c, calls, clock } = setup();
    c.onUserInput();
    clock.unsaved = true;
    c.onControllerChanged();
    c.onHidden();
    expect(calls).toEqual([]);
    clock.unsaved = false;
    c.onHidden();
    expect(calls).toEqual(['reload']);
  });

  it('새로 열고 손대기 전이면 표시가 켜져 있어도 바로 바꾼다(표시가 안 꺼져 영영 못 바꾸는 일이 없게)', () => {
    const { c, calls, clock } = setup();
    clock.unsaved = true;
    c.onWaiting();
    expect(calls).toEqual(['activate']);
  });
});

describe('등록처(unsaved-input)', () => {
  it('켜고 끈다. 여러 화면이 켜면 모두 꺼야 꺼진다', () => {
    expect(hasUnsavedInput()).toBe(false);
    setUnsavedInput('a', true);
    setUnsavedInput('b', true);
    setUnsavedInput('a', false);
    expect(hasUnsavedInput()).toBe(true);
    setUnsavedInput('b', false);
    expect(hasUnsavedInput()).toBe(false);
  });
});
