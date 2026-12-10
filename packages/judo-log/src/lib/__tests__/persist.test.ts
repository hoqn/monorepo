import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from '../persist';

describe('영구 저장 요청', () => {
  it('지원하면 요청하고 결과를 돌려준다. 거절해도 예외가 없다', async () => {
    for (const granted of [true, false]) {
      const persist = vi.fn(async () => granted);
      expect(await requestPersistentStorage({ storage: { persist, persisted: async () => false } })).toBe(granted);
      expect(persist).toHaveBeenCalledOnce();
    }
  });

  it('이미 켜져 있으면 다시 요청하지 않는다', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistentStorage({ storage: { persist, persisted: async () => true } })).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it('지원하지 않는 브라우저면 조용히 넘어간다', async () => {
    expect(await requestPersistentStorage({})).toBe(false);
    expect(await requestPersistentStorage({ storage: {} })).toBe(false);
  });

  it('동기·비동기 예외와 접근 자체가 막힌 경우도 밖으로 새지 않는다', async () => {
    const boom = () => {
      throw new Error('막힘');
    };
    expect(await requestPersistentStorage({ storage: { persist: boom } })).toBe(false);
    expect(await requestPersistentStorage({ storage: { persist: async () => boom() } })).toBe(false);
    expect(await requestPersistentStorage({ storage: { persist: async () => true, persisted: boom } })).toBe(false);
    expect(await requestPersistentStorage(Object.defineProperty({}, 'storage', { get: boom }))).toBe(false);
  });
});
