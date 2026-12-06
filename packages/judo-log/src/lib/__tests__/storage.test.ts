import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LEGACY_STORAGE_KEY_V1, STORAGE_KEY, clearAllState, loadState, saveState } from '../storage';
import { v1Fixture } from './fixtures';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

describe('localStorage 읽기·쓰기', () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
    (globalThis as { localStorage?: unknown }).localStorage = storage;
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('v1만 있으면 v2로 옮겨 저장하고, v1 원본은 지우지 않는다', () => {
    const raw = JSON.stringify(v1Fixture());
    storage.setItem(LEGACY_STORAGE_KEY_V1, raw);
    const { state, migrated } = loadState();
    expect(migrated).toEqual({ sessions: 2, cards: 4 });
    expect(state.sessions[1]?.techniqueIds).toContain('o-soto-gari');
    expect(storage.getItem(LEGACY_STORAGE_KEY_V1)).toBe(raw);
    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}').schemaVersion).toBe(2);
  });

  it('v2가 있으면 v1은 다시 옮기지 않는다', () => {
    storage.setItem(LEGACY_STORAGE_KEY_V1, JSON.stringify(v1Fixture()));
    loadState();
    const second = loadState();
    expect(second.migrated).toBeNull();
    expect(second.state.sessions).toHaveLength(2);
  });

  it('v2가 JSON으로 안 읽히면 원문을 따로 남기고 새로 시작한다', () => {
    storage.setItem(STORAGE_KEY, '{broken');
    const { state } = loadState();
    expect(state.sessions).toEqual([]);
    expect(storage.getItem(`${STORAGE_KEY}:corrupt`)).toBe('{broken');
  });

  it('저장하고 다시 읽으면 같다', () => {
    const { state } = loadState();
    expect(saveState(state)).toBe(true);
    expect(loadState().state).toEqual(state);
  });

  it('모든 데이터 지우기는 v1 키까지 지운다', () => {
    storage.setItem(LEGACY_STORAGE_KEY_V1, '{}');
    storage.setItem(STORAGE_KEY, '{}');
    clearAllState();
    expect(storage.getItem(LEGACY_STORAGE_KEY_V1)).toBeNull();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
