import { describe, expect, it } from 'vitest';
import { isAllowedEndpoint, validateSubscription } from '../src/validate';
import { isAllowedOrigin } from '../src/cors';
import { validBody } from './fixtures';

describe('validateSubscription', () => {
  it('맞는 본문은 요일을 정리해 돌려준다', () => {
    const r = validateSubscription(validBody());
    expect(r).toEqual({
      ok: true,
      value: {
        id: 'dev_abcdefghijklmnop',
        token: 'tok_' + 'a'.repeat(40),
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
        weekdays: [2, 4],
        time: '07:30',
        timing: 'day',
        timeZone: 'Asia/Seoul',
      },
    });
  });
  it.each([
    ['짧은 id', { id: 'short' }],
    ['짧은 토큰', { token: 'abc' }],
    ['요일 범위', { weekdays: [7] }],
    ['요일 소수', { weekdays: [1.5] }],
    ['요일 너무 많음', { weekdays: [0, 1, 2, 3, 4, 5, 6, 0] }],
    ['15분 단위 아님', { time: '07:20' }],
    ['시각 꼴', { time: '7:30' }],
    ['24시', { time: '24:00' }],
    ['timing', { timing: 'noon' }],
    ['없는 시간대', { timeZone: 'Mars/Olympus' }],
    ['푸시 주소 아님', { subscription: { endpoint: 'https://evil.example.com/x', keys: { p256dh: 'a', auth: 'b' } } }],
    ['http 주소', { subscription: { endpoint: 'http://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } } }],
    ['keys 없음', { subscription: { endpoint: 'https://fcm.googleapis.com/x' } }],
  ])('거절: %s', (_name, overrides) => {
    expect(validateSubscription(validBody(overrides)).ok).toBe(false);
  });
  it('객체가 아니면 거절', () => {
    expect(validateSubscription(null).ok).toBe(false);
    expect(validateSubscription([]).ok).toBe(false);
  });
});

describe('isAllowedEndpoint', () => {
  it('주요 브라우저 푸시 서비스', () => {
    expect(isAllowedEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(isAllowedEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isAllowedEndpoint('https://web.push.apple.com/Qx')).toBe(true);
    expect(isAllowedEndpoint('https://wns2-par02p.notify.windows.com/w/?token=x')).toBe(true);
  });
  it('비슷한 이름·포트·계정 정보는 거절', () => {
    expect(isAllowedEndpoint('https://push.apple.com.evil.com/x')).toBe(false);
    expect(isAllowedEndpoint('https://fcm.googleapis.com:8443/x')).toBe(false);
    expect(isAllowedEndpoint('https://u:p@fcm.googleapis.com/x')).toBe(false);
  });
  it('로컬 주소는 시험 설정에서만', () => {
    expect(isAllowedEndpoint('http://127.0.0.1:9999/push')).toBe(false);
    expect(isAllowedEndpoint('http://127.0.0.1:9999/push', { allowLocal: true })).toBe(true);
  });
});

describe('isAllowedOrigin', () => {
  it('Pages와 로컬만', () => {
    expect(isAllowedOrigin('https://hoqn.github.io')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isAllowedOrigin('https://hoqn.github.io.evil.com')).toBe(false);
    expect(isAllowedOrigin('https://example.com')).toBe(false);
    expect(isAllowedOrigin('https://example.com', 'https://example.com, https://b.dev')).toBe(true);
  });
});
