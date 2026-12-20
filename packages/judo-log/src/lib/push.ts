import { useCallback, useEffect, useRef, useState } from 'react';
import { mirrorPushTiming } from './question-mirror';

/**
 * 「도장 가는 날」 잠금 화면 알림(질문 알림 2단계). 서버는 packages/judo-push.
 *
 * - 서버에 보내는 것: 푸시 구독(주소·키), 수련 요일, 알림 시각, 당일/전날, 시간대, 기기 무작위 id와 비밀 토큰.
 *   물을 것 내용·개수는 보내지 않는다. 문구는 서비스 워커가 기기 안에서 만든다(public/push-sw.js).
 * - 기기 id·토큰·설정은 이 브라우저 localStorage에만(`PUSH_PREF_KEY`). 앱 상태·백업에 넣지 않는다: 기기마다 다른 구독이라서.
 * - VITE_PUSH_API_URL·VITE_VAPID_PUBLIC_KEY가 없으면 `pushConfig`가 null이고 설정 줄 자체가 없다.
 */

export type PushTiming = 'day' | 'eve';

export interface PushConfig {
  apiUrl: string;
  vapidKey: string;
}

export function pushConfigFrom(env: { VITE_PUSH_API_URL?: string; VITE_VAPID_PUBLIC_KEY?: string }): PushConfig | null {
  const apiUrl = env.VITE_PUSH_API_URL?.trim().replace(/\/+$/, '') ?? '';
  const vapidKey = env.VITE_VAPID_PUBLIC_KEY?.trim() ?? '';
  if (apiUrl === '' || vapidKey === '') return null;
  return { apiUrl, vapidKey };
}

export const pushConfig: PushConfig | null = pushConfigFrom(import.meta.env);

// ── 시각 ──

export const DEFAULT_TIME: Record<PushTiming, string> = { day: '07:30', eve: '21:00' };

/** 고를 수 있는 시각(30분 간격). 서버는 15분 단위를 받는다 */
export function timeOptions(timing: PushTiming): string[] {
  const [from, to] = timing === 'day' ? [5, 12] : [17, 24];
  const out: string[] = [];
  for (let h = from; h < to; h += 1) {
    for (const m of ['00', '30']) out.push(`${String(h).padStart(2, '0')}:${m}`);
  }
  return out;
}

/** '07:30' → '오전 7:30', '21:00' → '오후 9:00' */
export function timeLabel(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const half = h < 12 ? '오전' : '오후';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${half} ${hour}:${String(m).padStart(2, '0')}`;
}

// ── 이 기기의 알림 설정 ──

export interface PushPref {
  id: string;
  token: string;
  timing: PushTiming;
  time: string;
  /** 서버에 마지막으로 보낸 요일 */
  weekdays: number[];
  /** 서버에 마지막으로 보낸 구독 주소. 브라우저가 구독을 바꿨는지 볼 때 쓴다 */
  endpoint: string;
}

export const PUSH_PREF_KEY = 'judo-log:push';

export function parsePushPref(raw: string | null): PushPref | null {
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as Partial<PushPref>;
    if (
      typeof v.id !== 'string' ||
      typeof v.token !== 'string' ||
      (v.timing !== 'day' && v.timing !== 'eve') ||
      typeof v.time !== 'string' ||
      !Array.isArray(v.weekdays) ||
      typeof v.endpoint !== 'string'
    ) {
      return null;
    }
    return {
      id: v.id,
      token: v.token,
      timing: v.timing,
      time: v.time,
      weekdays: v.weekdays.filter((d) => Number.isInteger(d)),
      endpoint: v.endpoint,
    };
  } catch {
    return null;
  }
}

export const pushPrefStore = {
  get(): PushPref | null {
    try {
      return parsePushPref(localStorage.getItem(PUSH_PREF_KEY));
    } catch {
      return null;
    }
  },
  set(pref: PushPref): void {
    try {
      localStorage.setItem(PUSH_PREF_KEY, JSON.stringify(pref));
    } catch {
      // 못 적으면 다음에 열 때 꺼진 것으로 보인다(서버 구독은 410으로 정리된다)
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(PUSH_PREF_KEY);
    } catch {
      // no-op
    }
  },
};

// ── 이 브라우저가 알림을 받을 수 있나 ──

/**
 * - ok: 켤 수 있다
 * - ios-home: iPhone·iPad에서 홈 화면 앱이 아니다(Safari 탭에서는 Web Push가 없다)
 * - unsupported: 서비스 워커·푸시·알림 중 하나가 없다
 * - denied: 사용자가 알림을 막았다
 */
export type PushAvailability = 'ok' | 'ios-home' | 'unsupported' | 'denied';

export interface AvailabilityInput {
  userAgent: string;
  maxTouchPoints: number;
  isStandalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  permission: NotificationPermission | null;
}

export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  // iPadOS는 데스크톱 Safari처럼 Macintosh라고 한다. 터치가 있으면 iPad다
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function availabilityOf(input: AvailabilityInput): PushAvailability {
  if (isIos(input.userAgent, input.maxTouchPoints) && !input.isStandalone) return 'ios-home';
  if (!input.hasServiceWorker || !input.hasPushManager || !input.hasNotification) return 'unsupported';
  if (input.permission === 'denied') return 'denied';
  return 'ok';
}

export function detectAvailability(): PushAvailability {
  const hasNotification = typeof Notification !== 'undefined';
  return availabilityOf({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    isStandalone:
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    hasNotification,
    permission: hasNotification ? Notification.permission : null,
  });
}

// ── 서버와 주고받기 ──

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const randomB64url = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));

export function b64urlToBytes(text: string): Uint8Array<ArrayBuffer> {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
  } catch {
    return 'Asia/Seoul';
  }
}

export function subscriptionBody(
  pref: Omit<PushPref, 'endpoint'>,
  subscription: PushSubscriptionJSON,
  timeZone: string,
) {
  return {
    id: pref.id,
    token: pref.token,
    subscription: {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.keys?.p256dh, auth: subscription.keys?.auth },
    },
    weekdays: pref.weekdays,
    time: pref.time,
    timing: pref.timing,
    timeZone,
  };
}

async function putSubscription(
  config: PushConfig,
  pref: Omit<PushPref, 'endpoint'>,
  subscription: PushSubscription,
): Promise<string> {
  const json = subscription.toJSON();
  const res = await fetch(`${config.apiUrl}/subscriptions`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscriptionBody(pref, json, localTimeZone())),
  });
  if (!res.ok) throw new Error(`push api ${res.status}`);
  return json.endpoint ?? subscription.endpoint;
}

async function currentSubscription(config: PushConfig): Promise<PushSubscription> {
  const registration = await navigator.serviceWorker.ready;
  const existing = await registration.pushManager.getSubscription();
  if (existing !== null) return existing;
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: b64urlToBytes(config.vapidKey),
  });
}

export type EnableResult = { ok: true; pref: PushPref } | { ok: false; reason: 'denied' | 'failed' };

/** 켜기: 권한 요청(이 탭에서) → 구독 → 서버 등록. 서버 등록에 실패하면 구독도 거둔다 */
export async function enablePush(
  config: PushConfig,
  choice: { timing: PushTiming; time: string; weekdays: number[] },
): Promise<EnableResult> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: permission === 'denied' ? 'denied' : 'failed' };
  let subscription: PushSubscription | null = null;
  try {
    subscription = await currentSubscription(config);
    const base = { id: randomB64url(16), token: randomB64url(32), ...choice };
    const endpoint = await putSubscription(config, base, subscription);
    const pref: PushPref = { ...base, endpoint };
    pushPrefStore.set(pref);
    await mirrorPushTiming(pref.timing);
    return { ok: true, pref };
  } catch {
    await subscription?.unsubscribe().catch(() => false);
    return { ok: false, reason: 'failed' };
  }
}

/** 시각·당일/전날·요일이 바뀌었거나 브라우저가 구독을 바꿨다 → PUT */
export async function updatePush(
  config: PushConfig,
  pref: PushPref,
  changes: Partial<Pick<PushPref, 'timing' | 'time' | 'weekdays'>>,
): Promise<PushPref> {
  const next = { ...pref, ...changes };
  const subscription = await currentSubscription(config);
  const endpoint = await putSubscription(config, next, subscription);
  const saved: PushPref = { ...next, endpoint };
  pushPrefStore.set(saved);
  await mirrorPushTiming(saved.timing);
  return saved;
}

/** 끄기: 서버에서 지우고(실패해도 이어 간다. 구독을 거두면 다음 발송 때 410으로 지워진다) 구독을 거둔다 */
export async function disablePush(config: PushConfig, pref: PushPref): Promise<void> {
  await fetch(`${config.apiUrl}/subscriptions/${encodeURIComponent(pref.id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${pref.token}` },
  }).catch(() => undefined);
  try {
    const registration = await navigator.serviceWorker.ready;
    await (await registration.pushManager.getSubscription())?.unsubscribe();
  } catch {
    // 구독이 이미 없다
  }
  pushPrefStore.clear();
}

// ── 화면에서 쓰는 훅 ──

export interface PushNotice {
  availability: PushAvailability;
  pref: PushPref | null;
  isBusy: boolean;
  enable: (choice: { timing: PushTiming; time: string }) => Promise<EnableResult>;
  change: (changes: { timing?: PushTiming; time?: string }) => Promise<boolean>;
  disable: () => Promise<void>;
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.join(',') === b.join(',');

/**
 * 알림 상태. App이 한 번 쥔다(설정 시트가 닫혀 있어도 요일이 바뀌면 서버에 알린다). 설정이 없으면 null.
 */
export function usePushNotice(trainingWeekdays: number[]): PushNotice | null {
  const config = pushConfig;
  const [pref, setPref] = useState<PushPref | null>(() => (config === null ? null : pushPrefStore.get()));
  const [availability, setAvailability] = useState<PushAvailability>(() =>
    config === null ? 'unsupported' : detectAvailability(),
  );
  const [isBusy, setIsBusy] = useState(false);
  const prefRef = useRef(pref);
  prefRef.current = pref;

  const daysKey = trainingWeekdays.join(',');
  // 수련 요일이 바뀌면 PUT. 브라우저가 구독을 바꿨으면(주소가 다르면) 그것도 같이
  useEffect(() => {
    const current = prefRef.current;
    if (config === null || current === null || availability !== 'ok') return;
    let cancelled = false;
    void (async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const live = await registration.pushManager.getSubscription();
        if (sameDays(current.weekdays, trainingWeekdays) && live?.endpoint === current.endpoint) return;
        const saved = await updatePush(config, current, { weekdays: trainingWeekdays });
        if (!cancelled) setPref(saved);
      } catch {
        // 다음에 열 때 다시 맞춘다
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, daysKey, availability]);

  const enable = useCallback(
    async (choice: { timing: PushTiming; time: string }) => {
      if (config === null) return { ok: false, reason: 'failed' } as const;
      setIsBusy(true);
      try {
        const result = await enablePush(config, { ...choice, weekdays: trainingWeekdays });
        if (result.ok) setPref(result.pref);
        setAvailability(detectAvailability());
        return result;
      } finally {
        setIsBusy(false);
      }
    },
    [config, trainingWeekdays],
  );

  const change = useCallback(
    async (changes: { timing?: PushTiming; time?: string }) => {
      const current = prefRef.current;
      if (config === null || current === null) return false;
      setIsBusy(true);
      try {
        setPref(await updatePush(config, current, { ...changes, weekdays: trainingWeekdays }));
        return true;
      } catch {
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [config, trainingWeekdays],
  );

  const disable = useCallback(async () => {
    const current = prefRef.current;
    if (config === null || current === null) return;
    setIsBusy(true);
    try {
      await disablePush(config, current);
      setPref(null);
    } finally {
      setIsBusy(false);
    }
  }, [config]);

  if (config === null) return null;
  return { availability, pref, isBusy, enable, change, disable };
}

// ── 알림을 눌러 들어왔을 때 ──

/** 서비스 워커가 열린 창에 보내는 메시지(public/push-sw.js) */
export const OPEN_QUESTIONS_MESSAGE = 'judo-log:open-questions';
/** 알림으로 열 주소(# 뒤). 이번 주 화면이고 「사범님께 물을 것」을 펼친다 */
export const OPEN_QUESTIONS_PATH = '/?open=questions';

export function isOpenQuestionsHash(hash: string): boolean {
  const query = hash.replace(/^#/, '').split('?')[1] ?? '';
  return new URLSearchParams(query).get('open') === 'questions';
}
