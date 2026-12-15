import { SCHEMA_VERSION, type AppState } from '../types';
import { createSeedCards } from '../data/seed-cards';
import { addDays, todayISO } from './date';
import { reconcile, summarize, upgrade, type MigrationSummary } from './migrate';
import { createObservePlan } from './plan';

/**
 * 기록은 전부 이 브라우저 localStorage에만 남는다 (서버 없음, 로컬 전용).
 * 프라이빗 브라우징 등으로 접근이 막혀도 앱이 죽지 않도록, 읽기는 초기 상태로
 * 쓰기는 실패 신호만 돌려주고 조용히 넘어간다.
 *
 * 키
 * - `judo-log:state:v2` 지금 쓰는 키
 * - `judo-log:state:v1` 통합 전 judo-log가 쓰던 키. 첫 실행 때 v2로 옮기고, **지우지 않는다**.
 *   옮기다 뭔가 틀려도 원본이 남아 있어야 되돌릴 수 있다. 「모든 데이터 지우기」만 이 키를 지운다.
 * - v2가 JSON으로 읽히지 않으면 그 원문을 `judo-log:state:v2:corrupt`에 남겨 두고 새로 시작한다.
 */
export const STORAGE_KEY = 'judo-log:state:v2';
export const LEGACY_STORAGE_KEY_V1 = 'judo-log:state:v1';
const CORRUPT_KEY = `${STORAGE_KEY}:corrupt`;

export function createInitialState(today = todayISO()): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    cards: createSeedCards(today, addDays),
    sessions: [],
    notes: {},
    reps: {},
    reviewLog: [],
    settings: { trainingWeekdays: [], autoplayVideo: false },
    reviewProgress: null,
    checkins: [],
    questions: [],
    // 첫 계획은 관찰(사용자 확정 1): 「어디서 하얘지는지 봐 두기」로 0탭 시작한다.
    // 예전 사용자도 `plans` 키가 없으면 키 단위 복구가 이 값을 받아 같은 출발선에 선다.
    plans: [createObservePlan(FIRST_PLAN_ID, new Date(`${today}T00:00:00`).toISOString())],
    planChecks: [],
    planOffWeeks: [],
    restWeeks: [],
    organizeDraft: null,
  };
}

/** 처음 만들어지는 관찰 계획의 ID. 한 사람에게 하나뿐이라 고정해도 겹치지 않는다. */
export const FIRST_PLAN_ID = 'plan-first-observe';

export interface LoadResult {
  state: AppState;
  /** v1 데이터를 옮겼으면 그 요약. 「기록 N개, 카드 N장을 가져왔어요」에 쓴다. */
  migrated: MigrationSummary | null;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadState(): LoadResult {
  const fallback = createInitialState();

  const stored = read(STORAGE_KEY);
  if (stored !== null) {
    try {
      return { state: reconcile(JSON.parse(stored), fallback), migrated: null };
    } catch {
      write(CORRUPT_KEY, stored);
      return { state: fallback, migrated: null };
    }
  }

  const legacy = read(LEGACY_STORAGE_KEY_V1);
  if (legacy !== null) {
    try {
      const state = upgrade(JSON.parse(legacy), fallback);
      write(STORAGE_KEY, JSON.stringify(state));
      return { state, migrated: summarize(state) };
    } catch {
      return { state: fallback, migrated: null };
    }
  }

  return { state: fallback, migrated: null };
}

/** 저장에 실패하면 false. 화면은 「저장 공간이 꽉 찼어요」를 띄운다. */
export function saveState(state: AppState): boolean {
  return write(STORAGE_KEY, JSON.stringify(state));
}

export function clearAllState(): void {
  [STORAGE_KEY, LEGACY_STORAGE_KEY_V1, CORRUPT_KEY].forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // no-op
    }
  });
}

let counter = 0;

export function createId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}
