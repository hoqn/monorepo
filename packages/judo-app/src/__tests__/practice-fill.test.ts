import { describe, expect, it } from 'vitest';
import {
  FIRST_RECORD_FILL_WINDOW_MS,
  clearFirstRecordFill,
  markFirstRecord,
  takeFirstRecordFill,
} from '@/lib/practice-fill';

describe('practice-fill (물듦 is shown once, only right after the first record of a day)', () => {
  it('returns the day once and then nothing', () => {
    markFirstRecord('2026-12-30', 1000);
    expect(takeFirstRecordFill(2000)).toBe('2026-12-30');
    expect(takeFirstRecordFill(2001)).toBeNull();
  });

  it('drops a stale mark', () => {
    markFirstRecord('2026-12-29', 0);
    expect(takeFirstRecordFill(FIRST_RECORD_FILL_WINDOW_MS + 1)).toBeNull();
  });

  it('clears only the matching day when a date is given', () => {
    markFirstRecord('2026-12-30', 1000);
    clearFirstRecordFill('2026-12-29');
    expect(takeFirstRecordFill(2000)).toBe('2026-12-30');
    markFirstRecord('2026-12-30', 1000);
    clearFirstRecordFill('2026-12-30');
    expect(takeFirstRecordFill(2000)).toBeNull();
  });

  it('clears any pending day when no date is given', () => {
    markFirstRecord('2026-12-30', 1000);
    clearFirstRecordFill();
    expect(takeFirstRecordFill(2000)).toBeNull();
  });
});
