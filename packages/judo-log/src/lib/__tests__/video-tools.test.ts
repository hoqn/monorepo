import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FRAME_STEP_SECONDS, HALF_SPEED_RATE, SCRUB_SEEK_MS, formatVideoTime, halfSpeedPreference, stepFrom } from '../youtube';

const data = new Map<string, string>();
const memory = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
  removeItem: (k: string) => void data.delete(k),
};

describe('영상 도구(스펙 7-3)', () => {
  beforeEach(() => {
    data.clear();
    (globalThis as { localStorage?: unknown }).localStorage = memory;
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('0.5배는 기본 꺼짐, 켜면 기기에 남는다(기술을 옮겨도 유지)', () => {
    expect(halfSpeedPreference.get()).toBe(false);
    halfSpeedPreference.set(true);
    expect(halfSpeedPreference.get()).toBe(true);
    expect(localStorage.getItem('judo-log:video-half-speed')).toBe('true');
    expect(HALF_SPEED_RATE).toBe(0.5);
  });

  it('멈춘 뒤 0.2초씩, 0 밑으로는 가지 않는다', () => {
    expect(FRAME_STEP_SECONDS).toBe(0.2);
    expect(stepFrom(10, 0.2)).toBe(10.2);
    expect(stepFrom(10.2, -0.2)).toBe(10);
    expect(stepFrom(0.1, -0.2)).toBe(0);
    let t = 5;
    for (let i = 0; i < 5; i += 1) t = stepFrom(t, 0.2);
    expect(t).toBe(6);
  });

  it('막대 말풍선은 분:초.1자리, 끄는 동안 250ms에 한 번 옮긴다(스펙 9-2-1)', () => {
    expect(formatVideoTime(22)).toBe('0:22.0');
    expect(formatVideoTime(5.5)).toBe('0:05.5');
    expect(formatVideoTime(59.97)).toBe('1:00.0');
    expect(formatVideoTime(91.8)).toBe('1:31.8');
    expect(formatVideoTime(-1)).toBe('0:00.0');
    expect(SCRUB_SEEK_MS).toBe(250);
  });
});
