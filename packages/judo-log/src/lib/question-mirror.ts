/**
 * 열린 「사범님께 물을 것」 수를 IndexedDB에도 적어 둔다(질문 알림 2단계 Web Push, `public/push-sw.js`가 읽는다).
 * 서비스 워커는 localStorage를 못 읽는다. 푸시를 받았을 때 「사범님께 물을 것 N개」를 알림 문구에 넣으려면 여기서 읽는다.
 *
 * DB `judo-log-sw` · 저장소 `kv` · 열쇠 `openQuestionCount` → `{ count, updatedAt }`(updatedAt은 ISO 시각).
 * 실패해도(IndexedDB 없음·막힘·용량) 앱은 그대로: 던지지 않고 false로 끝난다.
 */

export const MIRROR_DB = 'judo-log-sw';
export const MIRROR_STORE = 'kv';
export const OPEN_QUESTION_COUNT_KEY = 'openQuestionCount';

export interface OpenQuestionCountRecord {
  count: number;
  updatedAt: string;
}

export function mirrorOpenQuestionCount(count: number, now: Date = new Date()): Promise<boolean> {
  const record: OpenQuestionCountRecord = { count, updatedAt: now.toISOString() };
  return putMirror(OPEN_QUESTION_COUNT_KEY, record);
}

/** 알림이 당일 아침용인지 전날 저녁용인지. 푸시에 내용이 없어서 서비스 워커가 「오늘」·「내일」을 여기서 안다 */
export const PUSH_TIMING_KEY = 'pushTiming';

export function mirrorPushTiming(timing: 'day' | 'eve'): Promise<boolean> {
  return putMirror(PUSH_TIMING_KEY, timing);
}

/** `judo-log-sw`/`kv`에 값 하나. 실패하면 false */
export function putMirror(key: string, value: unknown): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const idb = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
      if (idb === undefined) {
        resolve(false);
        return;
      }
      const open = idb.open(MIRROR_DB, 1);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains(MIRROR_STORE)) open.result.createObjectStore(MIRROR_STORE);
      };
      open.onerror = () => resolve(false);
      open.onblocked = () => resolve(false);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction(MIRROR_STORE, 'readwrite');
          tx.objectStore(MIRROR_STORE).put(value, key);
          tx.oncomplete = () => {
            db.close();
            resolve(true);
          };
          tx.onerror = () => {
            db.close();
            resolve(false);
          };
          tx.onabort = () => {
            db.close();
            resolve(false);
          };
        } catch {
          db.close();
          resolve(false);
        }
      };
    } catch {
      resolve(false);
    }
  });
}
