/** 맞는 구독 본문 */
export const validBody = (overrides: Record<string, unknown> = {}) => ({
  id: 'dev_abcdefghijklmnop',
  token: 'tok_' + 'a'.repeat(40),
  subscription: {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
    keys: { p256dh: 'BPx' + 'a'.repeat(80), auth: 'abcdefghijklmnopqrstuv' },
  },
  weekdays: [4, 2, 2],
  time: '07:30',
  timing: 'day',
  timeZone: 'Asia/Seoul',
  ...overrides,
});
