import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
  },
}));

import { TECHNIQUES } from '@/data/techniques';
import { DEFAULT_PREFS, STORAGE_KEY, loadPrefs } from '@/lib/storage';
import {
  MAX_DAY_NOTE_LENGTH,
  MAX_LOG_TECHNIQUES,
  categoryCoverage,
  normalizeDayNote,
  overallTrainingStats,
  MAX_STORED_LOGS,
  applyTrainingLogOp,
  buildMonthGrid,
  buildRollingWeeksGrid,
  formatShortMonthDay,
  latestLoggedDateInMonth,
  techniqueLogStats,
  toggleTechniqueInDateLogOp,
  dayDotKind,
  deleteTrainingLogOp,
  formatDateHeading,
  isValidDateKey,
  monthSummary,
  sanitizeTrainingLogs,
  toDateKey,
  upsertTrainingLogOp,
  type TrainingLog,
} from '@/lib/training-logs';

function log(date: string, techniqueIds: string[] = [], fundamentalIds: string[] = []): TrainingLog {
  return { date, techniqueIds, fundamentalIds, updatedAt: 1 };
}

describe('date keys', () => {
  it('toDateKey uses local calendar fields with zero padding (no UTC shift)', () => {
    expect(toDateKey(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28');
    expect(toDateKey(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01');
    expect(toDateKey(new Date(2024, 1, 29, 12))).toBe('2024-02-29');
  });

  it('isValidDateKey rejects malformed and impossible calendar days', () => {
    expect(isValidDateKey('2026-12-28')).toBe(true);
    expect(isValidDateKey('2024-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('2026-00-10')).toBe(false);
    expect(isValidDateKey('2026-04-31')).toBe(false);
    expect(isValidDateKey('2026-1-05')).toBe(false);
    expect(isValidDateKey('__proto__')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
  });

  it('formatDateHeading renders Korean month/day/weekday', () => {
    expect(formatDateHeading('2026-12-28')).toBe('12월 28일 (월)');
    expect(formatDateHeading('2026-01-04')).toBe('1월 4일 (일)');
  });
});

describe('sanitizeTrainingLogs', () => {
  it('keeps valid logs and returns {} for non-objects', () => {
    expect(sanitizeTrainingLogs(undefined)).toEqual({});
    expect(sanitizeTrainingLogs(null)).toEqual({});
    expect(sanitizeTrainingLogs([log('2026-12-28')])).toEqual({});
    expect(sanitizeTrainingLogs('x')).toEqual({});
    const valid = { '2026-12-28': log('2026-12-28', ['seoi-nage'], ['ukemi']) };
    expect(sanitizeTrainingLogs(valid)).toEqual(valid);
  });

  it('drops corrupt entries, invalid dates and prototype keys', () => {
    const raw = JSON.parse(
      '{"__proto__": {"techniqueIds": ["seoi-nage"]}, "constructor": {}, "prototype": {},' +
        '"2026-02-30": {"techniqueIds": []}, "bad": {}, "2026-12-01": 5,' +
        '"2026-12-02": {"techniqueIds": "seoi-nage", "fundamentalIds": ["ukemi", "nope"], "updatedAt": -1}}',
    );
    const out = sanitizeTrainingLogs(raw);
    expect(Object.keys(out)).toEqual(['2026-12-02']);
    expect(out['2026-12-02']).toEqual({
      date: '2026-12-02',
      techniqueIds: [],
      fundamentalIds: ['ukemi'],
      updatedAt: 0,
    });
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).techniqueIds).toBeUndefined();
  });

  it('dedupes, drops unknown ids and caps techniques at MAX_LOG_TECHNIQUES', () => {
    const many = TECHNIQUES.slice(0, MAX_LOG_TECHNIQUES + 5).map((t) => t.id);
    const out = sanitizeTrainingLogs({
      '2026-12-03': {
        techniqueIds: ['seoi-nage', 'seoi-nage', 'not-a-technique', 42, ...many],
        fundamentalIds: ['reiho', 'reiho', 'basic-movements'],
        updatedAt: 9,
      },
    });
    const ids = out['2026-12-03'].techniqueIds;
    expect(ids.length).toBe(MAX_LOG_TECHNIQUES);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('seoi-nage');
    expect(ids).not.toContain('not-a-technique');
    expect(out['2026-12-03'].fundamentalIds).toEqual(['reiho', 'basic-movements']);
  });

  it('keeps only the newest MAX_STORED_LOGS days', () => {
    const raw: Record<string, TrainingLog> = {};
    const start = new Date(2020, 0, 1);
    for (let i = 0; i < MAX_STORED_LOGS + 20; i++) {
      const key = toDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      raw[key] = log(key);
    }
    const out = sanitizeTrainingLogs(raw);
    const keys = Object.keys(out).sort();
    expect(keys.length).toBe(MAX_STORED_LOGS);
    expect(keys[0]).toBe(Object.keys(raw).sort()[20]);
  });
});

describe('loadPrefs backward compatibility', () => {
  beforeEach(() => store.clear());

  it('defaults trainingLogs to {} when missing from older JSON', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({ recentIds: ['uchi-mata'], bookmarkIds: [], videoPrefs: {}, playlists: [] }),
    );
    const loaded = await loadPrefs();
    expect(loaded.trainingLogs).toEqual({});
    expect(loaded.recentIds).toEqual(['uchi-mata']);
    expect(DEFAULT_PREFS.trainingLogs).toEqual({});
  });

  it('sanitizes stored trainingLogs', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        trainingLogs: {
          '2026-12-28': { techniqueIds: ['seoi-nage', 'seoi-nage'], fundamentalIds: [], updatedAt: 5 },
          '2026-02-30': { techniqueIds: [] },
        },
      }),
    );
    const loaded = await loadPrefs();
    expect(loaded.trainingLogs).toEqual({
      '2026-12-28': { date: '2026-12-28', techniqueIds: ['seoi-nage'], fundamentalIds: [], updatedAt: 5 },
    });
  });
});

describe('buildMonthGrid', () => {
  it('pads to full Sunday-first weeks', () => {
    // 2026-02-01 is a Sunday, 28 days -> exactly 4 rows, no padding
    const feb2026 = buildMonthGrid(2026, 2);
    expect(feb2026.length).toBe(28);
    expect(feb2026[0]).toEqual({ dateKey: '2026-02-01', day: 1 });
    expect(feb2026[27]).toEqual({ dateKey: '2026-02-28', day: 28 });

    // 2024-02-01 is a Thursday, leap year -> 4 leading blanks, 29 days
    const feb2024 = buildMonthGrid(2024, 2);
    expect(feb2024.length % 7).toBe(0);
    expect(feb2024.slice(0, 4)).toEqual([null, null, null, null]);
    expect(feb2024[4]).toEqual({ dateKey: '2024-02-01', day: 1 });
    expect(feb2024.filter((c) => c !== null).length).toBe(29);
    expect(feb2024.filter((c) => c !== null).at(-1)).toEqual({ dateKey: '2024-02-29', day: 29 });
  });

  it('aligns each date to its weekday column', () => {
    const dec2026 = buildMonthGrid(2026, 12);
    expect(dec2026.length % 7).toBe(0);
    dec2026.forEach((cell, idx) => {
      if (!cell) return;
      expect(new Date(2026, 11, cell.day).getDay()).toBe(idx % 7);
    });
  });
});

describe('dayDotKind', () => {
  it('maps techniques to throw / grapple / both, and tags-free days to neutral', () => {
    expect(dayDotKind(undefined)).toEqual({ hasThrow: false, hasGrapple: false, hasNeutral: false });
    expect(dayDotKind(log('2026-12-01', ['seoi-nage']))).toEqual({
      hasThrow: true,
      hasGrapple: false,
      hasNeutral: false,
    });
    expect(dayDotKind(log('2026-12-01', ['kesa-gatame']))).toEqual({
      hasThrow: false,
      hasGrapple: true,
      hasNeutral: false,
    });
    expect(dayDotKind(log('2026-12-01', ['seoi-nage', 'kesa-gatame']))).toEqual({
      hasThrow: true,
      hasGrapple: true,
      hasNeutral: false,
    });
    expect(dayDotKind(log('2026-12-01'))).toEqual({ hasThrow: false, hasGrapple: false, hasNeutral: true });
    expect(dayDotKind(log('2026-12-01', [], ['ukemi']))).toEqual({
      hasThrow: false,
      hasGrapple: false,
      hasNeutral: true,
    });
  });
});

describe('monthSummary', () => {
  const logs: Record<string, TrainingLog> = {
    '2026-11-30': log('2026-11-30', ['kesa-gatame', 'kesa-gatame']),
    '2026-12-01': log('2026-12-01', ['seoi-nage', 'o-uchi-gari'], ['ukemi']),
    '2026-12-05': log('2026-12-05', ['seoi-nage']),
    '2026-12-10': log('2026-12-10'),
    '2026-12-20': log('2026-12-20', ['uchi-mata'], ['ukemi', 'reiho']),
    '2027-01-02': log('2027-01-02', ['uchi-mata']),
  };

  it('counts visits and sorts by frequency then recency', () => {
    const s = monthSummary(logs, 2026, 12);
    expect(s.visitCount).toBe(4);
    expect(s.topTechniques).toEqual([
      { techniqueId: 'seoi-nage', count: 2 },
      { techniqueId: 'uchi-mata', count: 1 },
      { techniqueId: 'o-uchi-gari', count: 1 },
    ]);
    expect(s.topFundamentals).toEqual([
      { fundamentalId: 'ukemi', count: 2 },
      { fundamentalId: 'reiho', count: 1 },
    ]);
  });

  it('isolates months', () => {
    expect(monthSummary(logs, 2026, 11)).toEqual({
      visitCount: 1,
      topTechniques: [{ techniqueId: 'kesa-gatame', count: 2 }],
      topFundamentals: [],
    });
    expect(monthSummary(logs, 2027, 1).visitCount).toBe(1);
    expect(monthSummary(logs, 2026, 10)).toEqual({ visitCount: 0, topTechniques: [], topFundamentals: [] });
  });
});

describe('training log ops', () => {
  it('upserts sanitized logs and ignores invalid dates', () => {
    const empty: Record<string, TrainingLog> = {};
    const next = upsertTrainingLogOp(empty, '2026-12-28', ['seoi-nage', 'seoi-nage', 'x'], ['ukemi', 'y'], 7);
    expect(next).toEqual({
      '2026-12-28': { date: '2026-12-28', techniqueIds: ['seoi-nage'], fundamentalIds: ['ukemi'], updatedAt: 7 },
    });
    expect(empty).toEqual({});
    expect(upsertTrainingLogOp(next, '2026-02-30', ['seoi-nage'])).toBe(next);
    expect(upsertTrainingLogOp(next, '__proto__', [])).toBe(next);
  });

  it('saves attendance-only days with zero tags', () => {
    const next = upsertTrainingLogOp({}, '2026-12-28', [], [], 1);
    expect(next['2026-12-28'].techniqueIds).toEqual([]);
    expect(dayDotKind(next['2026-12-28']).hasNeutral).toBe(true);
  });

  it('deletes logs and replays queued ops in order', () => {
    const base = { '2026-12-01': log('2026-12-01', ['seoi-nage']) };
    expect(deleteTrainingLogOp(base, '2026-12-02')).toBe(base);
    expect(deleteTrainingLogOp(base, '2026-12-01')).toEqual({});
    const replayed = [
      { type: 'upsert' as const, date: '2026-12-02', techniqueIds: ['uchi-mata'], fundamentalIds: [], at: 2 },
      { type: 'delete' as const, date: '2026-12-01' },
    ].reduce(applyTrainingLogOp, base);
    expect(Object.keys(replayed)).toEqual(['2026-12-02']);
  });
});

describe('v6.0 techniqueLogStats', () => {
  it('collects valid dates containing the technique, newest first', () => {
    const logs = {
      '2026-11-14': log('2026-11-14', ['seoi-nage']),
      '2026-12-20': log('2026-12-20', ['seoi-nage', 'kesa-gatame']),
      '2026-12-01': log('2026-12-01', ['kesa-gatame']),
      '2026-10-02': log('2026-10-02', ['seoi-nage']),
      'bogus-key': log('bogus-key', ['seoi-nage']),
    };
    expect(techniqueLogStats(logs, 'seoi-nage')).toEqual({
      count: 3,
      lastDate: '2026-12-20',
      dates: ['2026-12-20', '2026-11-14', '2026-10-02'],
    });
  });

  it('returns zero stats when never logged', () => {
    expect(techniqueLogStats({}, 'seoi-nage')).toEqual({ count: 0, lastDate: null, dates: [] });
  });
});

describe('v6.0 toggleTechniqueInDateLogOp', () => {
  const day = '2026-12-28';

  it('creates a new log with the technique when the day has none', () => {
    const { logs, status } = toggleTechniqueInDateLogOp({}, day, 'seoi-nage', 5);
    expect(status).toBe('added');
    expect(logs[day]).toEqual({ date: day, techniqueIds: ['seoi-nage'], fundamentalIds: [], updatedAt: 5 });
  });

  it('appends to an existing log and keeps fundamentals', () => {
    const base = { [day]: log(day, ['kesa-gatame'], ['ukemi']) };
    const { logs, status } = toggleTechniqueInDateLogOp(base, day, 'seoi-nage', 7);
    expect(status).toBe('added');
    expect(logs[day].techniqueIds).toEqual(['kesa-gatame', 'seoi-nage']);
    expect(logs[day].fundamentalIds).toEqual(['ukemi']);
  });

  it('removes the last technique but keeps the attendance log alive', () => {
    const base = { [day]: log(day, ['seoi-nage'], ['reiho']) };
    const { logs, status } = toggleTechniqueInDateLogOp(base, day, 'seoi-nage', 9);
    expect(status).toBe('removed');
    expect(logs[day]).toEqual({ date: day, techniqueIds: [], fundamentalIds: ['reiho'], updatedAt: 9 });
    const bare = toggleTechniqueInDateLogOp({ [day]: log(day, ['seoi-nage']) }, day, 'seoi-nage');
    expect(bare.logs[day]?.techniqueIds).toEqual([]);
  });

  it('refuses a 13th technique with status full and unchanged logs', () => {
    const full = TECHNIQUES.slice(0, MAX_LOG_TECHNIQUES).map((t) => t.id);
    const extra = TECHNIQUES[MAX_LOG_TECHNIQUES].id;
    const base = { [day]: log(day, full) };
    const result = toggleTechniqueInDateLogOp(base, day, extra);
    expect(result.status).toBe('full');
    expect(result.logs).toBe(base);
    // 가득 차도 이미 있는 기술은 뺄 수 있다.
    expect(toggleTechniqueInDateLogOp(base, day, full[0]).status).toBe('removed');
  });

  it('rejects invalid dates and unknown techniques', () => {
    const base = {};
    expect(toggleTechniqueInDateLogOp(base, '2026-02-30', 'seoi-nage')).toEqual({ logs: base, status: 'invalid' });
    expect(toggleTechniqueInDateLogOp(base, day, 'nope-waza')).toEqual({ logs: base, status: 'invalid' });
  });
});

describe('v6.0 formatShortMonthDay', () => {
  it('drops leading zeros and falls back to the raw key', () => {
    expect(formatShortMonthDay('2026-12-28')).toBe('12/28');
    expect(formatShortMonthDay('2026-01-05')).toBe('1/5');
    expect(formatShortMonthDay('garbage')).toBe('garbage');
  });
});

describe('v6.0 buildRollingWeeksGrid', () => {
  it('builds 12 Sunday..Saturday columns ending on the Saturday of this week', () => {
    // 2026-12-28은 월요일
    const grid = buildRollingWeeksGrid({}, new Date(2026, 11, 28, 15), 12);
    expect(grid.columns.length).toBe(12);
    for (const col of grid.columns) {
      expect(col.length).toBe(7);
      col.forEach((cell, i) => {
        const [y, m, d] = cell.dateKey.split('-').map(Number);
        expect(new Date(y, m - 1, d).getDay()).toBe(i);
      });
    }
    expect(grid.columns[0][0].dateKey).toBe('2026-10-11');
    expect(grid.columns[11][6].dateKey).toBe('2027-01-02');
    const last = grid.columns[11];
    expect(last[1]).toMatchObject({ dateKey: '2026-12-28', isToday: true, isFuture: false });
    expect(last.slice(2).every((c) => c.isFuture && !c.visited)).toBe(true);
    expect(last[0].isFuture).toBe(false);
  });

  it('stays day-aligned across DST transitions (no skipped or repeated days)', () => {
    const grid = buildRollingWeeksGrid({}, new Date(2026, 10, 10, 0, 30), 12);
    const keys = grid.columns.flat().map((c) => c.dateKey);
    expect(new Set(keys).size).toBe(84);
    for (let i = 1; i < keys.length; i++) {
      const [y, m, d] = keys[i - 1].split('-').map(Number);
      expect(toDateKey(new Date(y, m - 1, d + 1))).toBe(keys[i]);
    }
  });

  it('maps kind and intensity, and tallies only the window up to today', () => {
    const logs = {
      '2026-12-01': log('2026-12-01', ['seoi-nage']),
      '2026-12-02': log('2026-12-02', ['kesa-gatame']),
      '2026-12-03': log('2026-12-03', ['seoi-nage', 'kesa-gatame', 'tai-otoshi']),
      '2026-12-04': log('2026-12-04', [], ['ukemi']),
      '2026-12-05': log('2026-12-05'),
      '2026-12-30': log('2026-12-30', ['seoi-nage']),
      '2026-01-01': log('2026-01-01', ['seoi-nage']),
    };
    const grid = buildRollingWeeksGrid(logs, new Date(2026, 11, 28), 12);
    const cell = (k: string) => grid.columns.flat().find((c) => c.dateKey === k)!;
    expect(cell('2026-12-01')).toMatchObject({ kind: 'throw', intensity: 1, visited: true });
    expect(cell('2026-12-02')).toMatchObject({ kind: 'grapple', intensity: 1 });
    expect(cell('2026-12-03')).toMatchObject({ kind: 'both', intensity: 2 });
    expect(cell('2026-12-04')).toMatchObject({ kind: 'neutral', intensity: 1 });
    expect(cell('2026-12-05')).toMatchObject({ kind: 'neutral', intensity: 1 });
    expect(cell('2026-12-30')).toMatchObject({ isFuture: true, visited: false, kind: 'none', intensity: 0 });
    expect(cell('2026-12-06')).toMatchObject({ visited: false, kind: 'none', intensity: 0 });
    expect(grid.visitCount).toBe(5);
    expect(grid.throwTagCount).toBe(3);
    expect(grid.grappleTagCount).toBe(2);
    expect(grid.fundamentalTagCount).toBe(1);
    expect(grid.totalAllTimeVisits).toBe(7);
  });
});

describe('v6.0 latestLoggedDateInMonth', () => {
  it('returns the newest logged day in that month or null', () => {
    const logs = {
      '2026-11-03': log('2026-11-03'),
      '2026-11-21': log('2026-11-21', ['seoi-nage']),
      '2026-12-01': log('2026-12-01'),
    };
    expect(latestLoggedDateInMonth(logs, 2026, 11)).toBe('2026-11-21');
    expect(latestLoggedDateInMonth(logs, 2026, 12)).toBe('2026-12-01');
    expect(latestLoggedDateInMonth(logs, 2026, 10)).toBeNull();
  });
});

describe('v8 day note', () => {
  it('normalizeDayNote collapses whitespace and newlines into one line', () => {
    expect(normalizeDayNote('  스파링 5판\n\n 오른쪽   잡기\t집중  ')).toBe('스파링 5판 오른쪽 잡기 집중');
    expect(normalizeDayNote('\r\n')).toBe('');
    expect(normalizeDayNote(42)).toBe('');
    expect(normalizeDayNote(undefined)).toBe('');
  });

  it('normalizeDayNote caps at MAX_DAY_NOTE_LENGTH code points (emoji safe)', () => {
    const long = '🥋'.repeat(MAX_DAY_NOTE_LENGTH + 10);
    const out = normalizeDayNote(long);
    expect(Array.from(out)).toHaveLength(MAX_DAY_NOTE_LENGTH);
    expect(out.endsWith('🥋')).toBe(true);
    expect(Array.from(normalizeDayNote('가'.repeat(200)))).toHaveLength(120);
  });

  it('sanitizeTrainingLogs keeps a note only when non-empty', () => {
    const out = sanitizeTrainingLogs({
      '2026-12-01': { techniqueIds: [], fundamentalIds: [], note: ' 오른쪽 잡기 ', updatedAt: 1 },
      '2026-12-02': { techniqueIds: [], fundamentalIds: [], note: '   ', updatedAt: 1 },
      '2026-12-03': { techniqueIds: [], fundamentalIds: [], note: 7, updatedAt: 1 },
      '2026-12-04': { techniqueIds: [], fundamentalIds: [], updatedAt: 1 },
    });
    expect(out['2026-12-01'].note).toBe('오른쪽 잡기');
    for (const key of ['2026-12-02', '2026-12-03', '2026-12-04']) {
      expect(out[key]).not.toHaveProperty('note');
    }
  });

  it('upsertTrainingLogOp omits note when empty and stores the normalized note otherwise', () => {
    const empty = upsertTrainingLogOp({}, '2026-12-05', ['seoi-nage'], [], 1, '  ');
    expect(empty['2026-12-05']).not.toHaveProperty('note');
    const none = upsertTrainingLogOp({}, '2026-12-05', ['seoi-nage'], [], 1);
    expect(none['2026-12-05']).not.toHaveProperty('note');
    const withNote = upsertTrainingLogOp({}, '2026-12-05', [], [], 1, '스파링\n5판');
    expect(withNote['2026-12-05'].note).toBe('스파링 5판');
    const viaOp = applyTrainingLogOp({}, {
      type: 'upsert',
      date: '2026-12-05',
      techniqueIds: [],
      fundamentalIds: [],
      at: 1,
      note: '메모',
    });
    expect(viaOp['2026-12-05'].note).toBe('메모');
  });

  it('toggleTechniqueInDateLogOp preserves the day note on add and on remove', () => {
    const day = '2026-12-06';
    const base = { [day]: { ...log(day, ['o-soto-gari'], ['ukemi']), note: '오른쪽 잡기 집중' } };
    const added = toggleTechniqueInDateLogOp(base, day, 'seoi-nage', 2);
    expect(added.status).toBe('added');
    expect(added.logs[day].note).toBe('오른쪽 잡기 집중');
    expect(added.logs[day].fundamentalIds).toEqual(['ukemi']);
    const removed = toggleTechniqueInDateLogOp(added.logs, day, 'seoi-nage', 3);
    expect(removed.status).toBe('removed');
    expect(removed.logs[day].note).toBe('오른쪽 잡기 집중');
    const removedLast = toggleTechniqueInDateLogOp(removed.logs, day, 'o-soto-gari', 4);
    expect(removedLast.logs[day].techniqueIds).toEqual([]);
    expect(removedLast.logs[day].note).toBe('오른쪽 잡기 집중');
  });

  it('toggleTechniqueInDateLogOp leaves no note on a log that had none', () => {
    const day = '2026-12-07';
    const { logs } = toggleTechniqueInDateLogOp({ [day]: log(day, ['o-soto-gari']) }, day, 'seoi-nage');
    expect(logs[day]).not.toHaveProperty('note');
  });
});

describe('v8 categoryCoverage', () => {
  it('excludes the forbidden technique from totals (kansetsu 10 - 1 = 9, sum 48)', () => {
    const rows = categoryCoverage({});
    expect(rows.map((r) => r.slug)).toEqual([
      'te-waza',
      'koshi-waza',
      'ashi-waza',
      'ma-sutemi-waza',
      'yoko-sutemi-waza',
      'osaekomi-waza',
      'shime-waza',
      'kansetsu-waza',
    ]);
    const kansetsuAll = TECHNIQUES.filter((t) => t.category === 'kansetsu-waza').length;
    expect(kansetsuAll).toBe(10);
    expect(rows.find((r) => r.slug === 'kansetsu-waza')?.total).toBe(kansetsuAll - 1);
    expect(rows.reduce((sum, r) => sum + r.total, 0)).toBe(48);
    expect(rows.every((r) => r.learned === 0)).toBe(true);
    expect(rows.find((r) => r.slug === 'te-waza')).toMatchObject({ label: '손기술', group: '메치기' });
    expect(rows.find((r) => r.slug === 'shime-waza')?.group).toBe('굳히기');
  });

  it('counts unique techniques across days and ignores forbidden or unknown ids', () => {
    const logs = {
      '2026-12-01': log('2026-12-01', ['seoi-nage', 'ashi-garami']),
      '2026-12-02': log('2026-12-02', ['seoi-nage', 'tai-otoshi']),
      '2026-12-03': log('2026-12-03', ['ude-hishigi-juji-gatame', 'ghost-waza']),
      'bad-key': log('bad-key', ['uchi-mata']),
    };
    const rows = categoryCoverage(logs);
    expect(rows.find((r) => r.slug === 'te-waza')?.learned).toBe(2);
    expect(rows.find((r) => r.slug === 'kansetsu-waza')?.learned).toBe(1);
    expect(rows.find((r) => r.slug === 'ashi-waza')?.learned).toBe(0);
    for (const row of rows) expect(row.learned).toBeLessThanOrEqual(row.total);
  });

  it('clamps learned to total when every technique is logged', () => {
    const all = TECHNIQUES.map((t) => t.id);
    const logs: Record<string, TrainingLog> = {};
    for (let i = 0; i < all.length; i += MAX_LOG_TECHNIQUES) {
      const key = `2026-11-${String(i / MAX_LOG_TECHNIQUES + 1).padStart(2, '0')}`;
      logs[key] = log(key, all.slice(i, i + MAX_LOG_TECHNIQUES));
    }
    const rows = categoryCoverage(logs);
    for (const row of rows) expect(row.learned).toBe(row.total);
  });
});

describe('v8 overallTrainingStats', () => {
  const today = new Date(2026, 11, 30, 12);

  it('returns zeros for empty logs with a practicable total of 48', () => {
    expect(overallTrainingStats({}, today)).toEqual({
      totalVisits: 0,
      practicedTechniqueCount: 0,
      practicableTechniqueTotal: 48,
      throwTagCount: 0,
      grappleTagCount: 0,
      fundamentalTagCount: 0,
      rolling12wWeeklyAvg: 0,
      topTechniques: [],
    });
  });

  it('counts visits, unique practiced techniques, all-time tags and ranks techniques', () => {
    const logs: Record<string, TrainingLog> = {
      '2025-06-01': log('2025-06-01', ['seoi-nage', 'kesa-gatame'], ['ukemi']),
      '2026-12-01': log('2026-12-01', ['o-soto-gari', 'ashi-garami'], ['ukemi', 'reiho']),
      '2026-12-10': log('2026-12-10', ['seoi-nage']),
      '2026-12-20': log('2026-12-20', ['o-soto-gari']),
      '2026-12-29': log('2026-12-29', [], []),
      'nope': log('nope', ['uchi-mata']),
    };
    const stats = overallTrainingStats(logs, today);
    expect(stats.totalVisits).toBe(5);
    // seoi-nage, kesa-gatame, o-soto-gari (ashi-garami is forbidden)
    expect(stats.practicedTechniqueCount).toBe(3);
    expect(stats.practicableTechniqueTotal).toBe(48);
    expect(stats.throwTagCount).toBe(4);
    expect(stats.grappleTagCount).toBe(2);
    expect(stats.fundamentalTagCount).toBe(3);
    // 4 visits inside the last 12 weeks → 4 / 12 = 0.333 → 0.3
    expect(stats.rolling12wWeeklyAvg).toBe(0.3);
    // seoi-nage and o-soto-gari both 2; o-soto-gari is more recent (12-20 > 12-10)
    expect(stats.topTechniques.slice(0, 2)).toEqual([
      { techniqueId: 'o-soto-gari', count: 2, lastDate: '2026-12-20' },
      { techniqueId: 'seoi-nage', count: 2, lastDate: '2026-12-10' },
    ]);
    expect(stats.topTechniques.map((t) => t.techniqueId)).not.toContain('uchi-mata');
  });

  it('rounds the rolling weekly average to one decimal', () => {
    const logs: Record<string, TrainingLog> = {};
    for (let d = 1; d <= 20; d++) {
      const key = `2026-12-${String(d).padStart(2, '0')}`;
      logs[key] = log(key);
    }
    // 20 / 12 = 1.666… → 1.7
    expect(overallTrainingStats(logs, today).rolling12wWeeklyAvg).toBe(1.7);
  });
});
