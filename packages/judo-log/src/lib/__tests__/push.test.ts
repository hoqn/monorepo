import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  availabilityOf,
  b64urlToBytes,
  isOpenQuestionsHash,
  parsePushPref,
  pushConfigFrom,
  subscriptionBody,
  timeLabel,
  timeOptions,
  type AvailabilityInput,
} from '../push';
import { parseHash } from '../router';

describe('pushConfigFrom', () => {
  it('둘 다 있어야 켠다(없으면 알림 설정 줄을 숨긴다)', () => {
    expect(pushConfigFrom({})).toBeNull();
    expect(pushConfigFrom({ VITE_PUSH_API_URL: 'https://p.example.dev' })).toBeNull();
    expect(pushConfigFrom({ VITE_PUSH_API_URL: ' ', VITE_VAPID_PUBLIC_KEY: 'BA' })).toBeNull();
    expect(pushConfigFrom({ VITE_PUSH_API_URL: 'https://p.example.dev/', VITE_VAPID_PUBLIC_KEY: 'BAx' })).toEqual({
      apiUrl: 'https://p.example.dev',
      vapidKey: 'BAx',
    });
  });
});

describe('시각', () => {
  it('당일 아침·전날 저녁 고를 수 있는 시각은 30분 간격(서버는 15분 단위만 받는다)', () => {
    expect(timeOptions('day')[0]).toBe('05:00');
    expect(timeOptions('day').at(-1)).toBe('11:30');
    expect(timeOptions('eve')[0]).toBe('17:00');
    expect(timeOptions('eve').at(-1)).toBe('23:30');
    expect([...timeOptions('day'), ...timeOptions('eve')].every((t) => /^([01]\d|2[0-3]):(00|30)$/.test(t))).toBe(true);
  });
  it('보이는 이름', () => {
    expect(timeLabel('07:30')).toBe('오전 7:30');
    expect(timeLabel('12:00')).toBe('오후 12:00');
    expect(timeLabel('21:00')).toBe('오후 9:00');
    expect(timeLabel('00:30')).toBe('오전 12:30');
  });
});

describe('availabilityOf', () => {
  const base: AvailabilityInput = {
    userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131',
    maxTouchPoints: 5,
    isStandalone: false,
    hasServiceWorker: true,
    hasPushManager: true,
    hasNotification: true,
    permission: 'default',
  };
  it('안드로이드 크롬은 탭에서도 켤 수 있다', () => {
    expect(availabilityOf(base)).toBe('ok');
  });
  it('iPhone Safari 탭이면 홈 화면에 추가하라고', () => {
    const iphone = {
      ...base,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari',
      hasPushManager: false,
      hasNotification: false,
    };
    expect(availabilityOf(iphone)).toBe('ios-home');
    expect(availabilityOf({ ...iphone, isStandalone: true, hasPushManager: true, hasNotification: true })).toBe('ok');
  });
  it('iPadOS는 Macintosh + 터치로 안다', () => {
    expect(availabilityOf({ ...base, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari' })).toBe(
      'ios-home',
    );
    expect(
      availabilityOf({
        ...base,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari',
        maxTouchPoints: 0,
      }),
    ).toBe('ok');
  });
  it('지원 안 함·거부', () => {
    expect(availabilityOf({ ...base, hasPushManager: false })).toBe('unsupported');
    expect(availabilityOf({ ...base, permission: 'denied' })).toBe('denied');
  });
});

describe('서버로 보내는 것', () => {
  it('물을 것 내용·개수는 없다', () => {
    const body = subscriptionBody(
      { id: 'id_1234567890abcdef', token: 't'.repeat(43), timing: 'eve', time: '21:00', weekdays: [2, 4] },
      { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'P', auth: 'A' } },
      'Asia/Seoul',
    );
    expect(body).toEqual({
      id: 'id_1234567890abcdef',
      token: 't'.repeat(43),
      subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'P', auth: 'A' } },
      weekdays: [2, 4],
      time: '21:00',
      timing: 'eve',
      timeZone: 'Asia/Seoul',
    });
    expect(JSON.stringify(body)).not.toMatch(/question|count/i);
  });
  it('저장한 설정이 망가졌으면 꺼진 것으로', () => {
    expect(parsePushPref(null)).toBeNull();
    expect(parsePushPref('{')).toBeNull();
    expect(parsePushPref('{"id":"a"}')).toBeNull();
    const ok = { id: 'a', token: 'b', timing: 'day', time: '07:30', weekdays: [1], endpoint: 'e' };
    expect(parsePushPref(JSON.stringify(ok))).toEqual(ok);
  });
  it('VAPID 공개키 base64url → 바이트', () => {
    expect([...b64urlToBytes('BAEC_-8')]).toEqual([4, 1, 2, 255, 239]);
  });
});

describe('알림을 눌러 들어온 주소', () => {
  it('#/?open=questions는 이번 주 화면이고, 물을 것을 펼치라는 뜻', () => {
    expect(isOpenQuestionsHash('#/?open=questions')).toBe(true);
    expect(isOpenQuestionsHash('#/')).toBe(false);
    expect(isOpenQuestionsHash('#/tech?open=x')).toBe(false);
    expect(parseHash('#/?open=questions', () => true)).toEqual({ route: { name: 'week' } });
  });
});

// ── 서비스 워커 쪽(public/push-sw.js) ──

type Listener = (event: unknown) => void;

function loadPushWorker(kv: Record<string, unknown>) {
  const listeners: Record<string, Listener> = {};
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const posted: unknown[] = [];
  const opened: string[] = [];
  let windows: { url: string; postMessage: (m: unknown) => void; focus: () => Promise<void> }[] = [];
  // IndexedDB 흉내: open → onsuccess, get → onsuccess
  const indexedDB = {
    open() {
      const req: Record<string, unknown> = {};
      const db = {
        objectStoreNames: { contains: () => true },
        close() {},
        transaction: () => ({
          objectStore: () => ({
            get(key: string) {
              const g: Record<string, unknown> = { result: kv[key] };
              queueMicrotask(() => (g.onsuccess as () => void)());
              return g;
            },
          }),
        }),
      };
      req.result = db;
      queueMicrotask(() => (req.onsuccess as () => void)());
      return req;
    },
  };
  const self = {
    indexedDB,
    addEventListener: (type: string, fn: Listener) => {
      listeners[type] = fn;
    },
    registration: {
      scope: 'https://hoqn.github.io/monorepo/judo-log/',
      showNotification: async (title: string, options: Record<string, unknown>) => {
        shown.push({ title, options });
      },
    },
    clients: {
      matchAll: async () => windows,
      openWindow: async (url: string) => {
        opened.push(url);
      },
    },
  };
  const src = readFileSync(fileURLToPath(new URL('../../../public/push-sw.js', import.meta.url)), 'utf8');
  new Function('self', src)(self);
  const fire = async (type: string, extra: Record<string, unknown> = {}) => {
    let wait: Promise<unknown> = Promise.resolve();
    listeners[type]?.({ waitUntil: (p: Promise<unknown>) => (wait = p), ...extra });
    await wait;
  };
  return {
    listeners,
    shown,
    posted,
    opened,
    fire,
    setWindows: (w: typeof windows) => {
      windows = w;
    },
  };
}

describe('push-sw.js', () => {
  it('당일: 물을 것 수를 넣는다', async () => {
    const sw = loadPushWorker({ pushTiming: 'day', openQuestionCount: { count: 3, updatedAt: '' } });
    await sw.fire('push');
    expect(sw.shown[0]?.title).toBe('오늘 도장 가는 날 · 사범님께 물을 것 3개');
    expect(sw.shown[0]?.options.data).toEqual({ url: 'https://hoqn.github.io/monorepo/judo-log/#/?open=questions' });
  });
  it('0개면 「오늘 도장 가는 날이에요」, 값이 없어도 당일로', async () => {
    const sw = loadPushWorker({});
    await sw.fire('push');
    expect(sw.shown[0]?.title).toBe('오늘 도장 가는 날이에요');
  });
  it('전날이면 「내일」', async () => {
    const a = loadPushWorker({ pushTiming: 'eve', openQuestionCount: { count: 1, updatedAt: '' } });
    await a.fire('push');
    expect(a.shown[0]?.title).toBe('내일 도장 가는 날 · 사범님께 물을 것 1개');
    const b = loadPushWorker({ pushTiming: 'eve', openQuestionCount: { count: 0, updatedAt: '' } });
    await b.fire('push');
    expect(b.shown[0]?.title).toBe('내일 도장 가는 날이에요');
  });
  it('누르면: 열린 창이 있으면 메시지를 보내고 앞으로, 없으면 이번 주 화면을 새로 연다', async () => {
    const sw = loadPushWorker({});
    let closed = false;
    const notification = { close: () => (closed = true) };
    await sw.fire('notificationclick', { notification });
    expect(closed).toBe(true);
    expect(sw.opened).toEqual(['https://hoqn.github.io/monorepo/judo-log/#/?open=questions']);

    const messages: unknown[] = [];
    let focused = false;
    sw.setWindows([
      { url: 'https://hoqn.github.io/monorepo/judo/', postMessage: () => undefined, focus: async () => undefined },
      {
        url: 'https://hoqn.github.io/monorepo/judo-log/#/tech',
        postMessage: (m) => messages.push(m),
        focus: async () => void (focused = true),
      },
    ]);
    await sw.fire('notificationclick', { notification });
    expect(messages).toEqual([{ type: 'judo-log:open-questions' }]);
    expect(focused).toBe(true);
    expect(sw.opened).toHaveLength(1);
  });
});
