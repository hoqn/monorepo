import { describe, expect, it } from 'vitest';
import { dueDate, localNow, type Schedule } from '../src/schedule';

const seoul = (overrides: Partial<Schedule> = {}): Schedule => ({
  weekdays: [2, 4], // 화·목
  time: '07:30',
  timing: 'day',
  timeZone: 'Asia/Seoul',
  lastSent: null,
  ...overrides,
});

// 2026-12-22는 화요일. 서울 07:30 = UTC 전날 22:30
const at = (iso: string) => new Date(iso);

describe('localNow', () => {
  it('시간대의 날짜·요일·분', () => {
    expect(localNow(at('2026-12-21T22:30:00Z'), 'Asia/Seoul')).toEqual({
      date: '2026-12-22',
      weekday: 2,
      minutes: 450,
    });
    expect(localNow(at('2026-12-21T22:30:00Z'), 'America/New_York')).toEqual({
      date: '2026-12-21',
      weekday: 1,
      minutes: 17 * 60 + 30,
    });
  });
  it('자정은 0분', () => {
    expect(localNow(at('2026-12-21T15:00:00Z'), 'Asia/Seoul').minutes).toBe(0);
  });
});

describe('dueDate', () => {
  it('당일: 수련 요일 알림 시각의 15분 창 안이면 그날 날짜', () => {
    expect(dueDate(seoul(), at('2026-12-21T22:30:00Z'))).toBe('2026-12-22');
    expect(dueDate(seoul(), at('2026-12-21T22:30:40Z'))).toBe('2026-12-22'); // Cron이 조금 늦어도
    expect(dueDate(seoul(), at('2026-12-21T22:44:59Z'))).toBe('2026-12-22');
  });
  it('창 밖이면 안 보낸다', () => {
    expect(dueDate(seoul(), at('2026-12-21T22:15:00Z'))).toBeNull();
    expect(dueDate(seoul(), at('2026-12-21T22:45:00Z'))).toBeNull();
  });
  it('수련 요일이 아니면 안 보낸다', () => {
    expect(dueDate(seoul(), at('2026-12-22T22:30:00Z'))).toBeNull(); // 수요일 아침
  });
  it('같은 날 두 번 안 보낸다', () => {
    expect(dueDate(seoul({ lastSent: '2026-12-22' }), at('2026-12-21T22:30:00Z'))).toBeNull();
    expect(dueDate(seoul({ lastSent: '2026-12-17' }), at('2026-12-21T22:30:00Z'))).toBe('2026-12-22');
  });
  it('전날: 내일이 수련 요일이면 오늘 저녁', () => {
    const eve = seoul({ timing: 'eve', time: '21:00' });
    // 월요일 21:00 서울 = UTC 12:00 → 내일 화요일
    expect(dueDate(eve, at('2026-12-21T12:00:00Z'))).toBe('2026-12-21');
    // 화요일 21:00 → 내일 수요일이라 안 보낸다
    expect(dueDate(eve, at('2026-12-22T12:00:00Z'))).toBeNull();
  });
  it('전날: 토요일 저녁 → 일요일 수련(요일 넘김)', () => {
    expect(dueDate(seoul({ timing: 'eve', time: '21:00', weekdays: [0] }), at('2026-12-26T12:00:00Z'))).toBe(
      '2026-12-26',
    );
  });
  it('요일이 비면 안 보낸다', () => {
    expect(dueDate(seoul({ weekdays: [] }), at('2026-12-21T22:30:00Z'))).toBeNull();
  });
  it('오프셋이 :45인 시간대도 15분 Cron 한 번에 맞는다', () => {
    // 카트만두 +05:45. 화요일 07:30 = UTC 01:45
    expect(dueDate(seoul({ timeZone: 'Asia/Kathmandu' }), at('2026-12-22T01:45:00Z'))).toBe('2026-12-22');
  });
  it('서머타임 시간대는 그 날의 로컬 시각으로', () => {
    // 뉴욕 7월(EDT -4) 화요일 07:30 = 11:30Z, 12월(EST -5) = 12:30Z
    const ny = seoul({ timeZone: 'America/New_York' });
    expect(dueDate(ny, at('2026-07-07T11:30:00Z'))).toBe('2026-07-07');
    expect(dueDate(ny, at('2026-12-22T12:30:00Z'))).toBe('2026-12-22');
    expect(dueDate(ny, at('2026-12-22T11:30:00Z'))).toBeNull();
  });
});
