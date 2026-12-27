import { beforeEach, describe, expect, it, vi } from 'vitest';

const { store, mockGetItem, mockSetItem } = vi.hoisted(() => {
  const map = new Map<string, string>();
  return {
    store: map,
    mockGetItem: vi.fn(async (key: string) => map.get(key) ?? null),
    mockSetItem: vi.fn(async (key: string, value: string) => {
      map.set(key, value);
    }),
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: mockGetItem,
    setItem: mockSetItem,
  },
}));

import {
  MAX_START_SECONDS,
  YOUTUBE_ID_RE,
  parseStartTimeInput,
  parseYoutubeUrl,
} from '@/lib/youtube-url';
import {
  DEFAULT_PREFS,
  MAX_CLIP_NOTE_LENGTH,
  MAX_CLIP_TITLE_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PERSONAL_CLIPS,
  STORAGE_KEY,
  loadPrefs,
  sanitizePersonalMap,
  savePrefs,
  type PersistedPrefs,
} from '@/lib/storage';

const SAMPLE_ID = 'zIq0xI0ogxk';
const SAMPLE_ID_2 = 'c-A_nP7mKAc';

describe('parseStartTimeInput', () => {
  it.each([
    ['0', 0],
    ['45', 45],
    ['45s', 45],
    ['83.9', 83],
    ['1:23', 83],
    ['01:02:03', 3723],
    ['1:02:03', 3723],
    ['2m15s', 135],
    ['1h2m3s', 3723],
    ['1h', 3600],
    ['2m', 120],
    ['83s', 83],
    [' 1m23s ', 83],
    ['999999', MAX_START_SECONDS],
  ])('parses "%s" -> %d', (input, expected) => {
    expect(parseStartTimeInput(input)).toBe(expected);
  });

  it.each(['', '   ', '-5', 'abc', '1:60', '1:60:00', '1:00:60', '1:2:3:4', '1m2h', 's'])(
    'returns null for invalid time "%s"',
    (input) => {
      expect(parseStartTimeInput(input)).toBeNull();
    },
  );
});

describe('parseYoutubeUrl', () => {
  it.each([
    ['https://youtu.be/zIq0xI0ogxk', SAMPLE_ID, 0],
    ['https://youtu.be/zIq0xI0ogxk?t=83', SAMPLE_ID, 83],
    ['https://youtu.be/zIq0xI0ogxk?t=1m23s', SAMPLE_ID, 83],
    ['https://www.youtube.com/watch?v=zIq0xI0ogxk', SAMPLE_ID, 0],
    ['https://www.youtube.com/watch?v=zIq0xI0ogxk&t=1h2m3s', SAMPLE_ID, 3723],
    ['https://m.youtube.com/watch?v=zIq0xI0ogxk&start=45', SAMPLE_ID, 45],
    ['https://www.youtube.com/shorts/zIq0xI0ogxk', SAMPLE_ID, 0],
    ['https://www.youtube.com/live/zIq0xI0ogxk?t=90s', SAMPLE_ID, 90],
    ['https://www.youtube.com/embed/zIq0xI0ogxk?start=45', SAMPLE_ID, 45],
    ['https://www.youtube-nocookie.com/embed/zIq0xI0ogxk?start=12', SAMPLE_ID, 12],
    ['youtu.be/c-A_nP7mKAc?t=1m05s', SAMPLE_ID_2, 65],
    ['youtube.com/watch?v=c-A_nP7mKAc#t=2m15s', SAMPLE_ID_2, 135],
    ['  zIq0xI0ogxk  ', SAMPLE_ID, 0],
  ])('extracts videoId and startSec from "%s"', (input, videoId, startSec) => {
    const parsed = parseYoutubeUrl(input);
    expect(parsed).toEqual({ videoId, startSec });
    expect(YOUTUBE_ID_RE.test(parsed!.videoId)).toBe(true);
  });

  it.each([
    '',
    '   ',
    'not-a-url',
    'https://vimeo.com/123456789',
    'https://evil-youtube.com/watch?v=zIq0xI0ogxk',
    'https://www.youtube.com/watch?v=tooShort',
    'https://www.youtube.com/watch?v=wayTooLongVideoId123',
    'https://www.youtube.com/channel/UC12345678901',
    'https://youtu.be/',
    'javascript:alert(1)',
    'ftp://youtube.com/watch?v=zIq0xI0ogxk',
  ])('rejects invalid URL or non-YouTube host "%s"', (input) => {
    expect(parseYoutubeUrl(input)).toBeNull();
  });
});

describe('storage.ts personal notes, status, and clips persistence', () => {
  beforeEach(() => {
    store.clear();
    mockGetItem.mockReset();
    mockSetItem.mockReset();
    mockGetItem.mockImplementation(async (key: string) => store.get(key) ?? null);
    mockSetItem.mockImplementation(async (key: string, value: string) => {
      store.set(key, value);
    });
  });

  it('keeps STORAGE_KEY frozen and defaults missing legacy personal field to {}', async () => {
    expect(STORAGE_KEY).toBe('judo-app:prefs:v1');

    // Legacy v1 payload stored before `personal` existed
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        recentIds: ['seoi-nage'],
        bookmarkIds: ['o-soto-gari'],
        videoPrefs: { muted: true, halfSpeed: false, introSkip: true },
      }),
    );

    const loaded = await loadPrefs();
    expect(loaded.recentIds).toEqual(['seoi-nage']);
    expect(loaded.bookmarkIds).toEqual(['o-soto-gari']);
    expect(loaded.personal).toEqual({});
  });

  it('round-trips valid personal status, cue note, and reference clips', async () => {
    const prefs: PersistedPrefs = {
      ...DEFAULT_PREFS,
      recentIds: ['seoi-nage'],
      personal: {
        'seoi-nage': {
          status: 'practicing',
          note: '팔꿈치 높이를 어깨 아래로 유지',
          clips: [
            {
              id: 'clip-1',
              videoId: SAMPLE_ID,
              title: '올림픽 결승 업어치기',
              startSec: 83,
              note: '짓기 직전 왼발 디딤',
              createdAt: 1700000000000,
            },
          ],
          updatedAt: 1700000000100,
        },
        'o-soto-gari': {
          status: 'ready',
          updatedAt: 1700000000200,
        },
      },
    };

    await savePrefs(prefs);
    const loaded = await loadPrefs();
    expect(loaded).toEqual(prefs);
  });

  it('sanitizes corrupt personal data, filters invalid videoIds, clamps strings, caps clips at 12, and drops empty entries', () => {
    const manyClips = Array.from({ length: MAX_PERSONAL_CLIPS + 4 }, (_, i) => ({
      id: `c-${i}`,
      videoId: i === 2 ? 'bad-id' : SAMPLE_ID,
      title: `  ${'가'.repeat(MAX_CLIP_TITLE_LENGTH + 10)}  `,
      startSec: i === 0 ? -10 : 12.9,
      note: i === 1 ? '나'.repeat(MAX_CLIP_NOTE_LENGTH + 20) : '   ',
      createdAt: 1000 + i,
    }));

    const sanitized = sanitizePersonalMap({
      'seoi-nage': {
        status: 'invalid-status',
        note: `  ${'다'.repeat(MAX_NOTE_LENGTH + 30)}  `,
        clips: [
          ...manyClips,
          { id: 'c-0', videoId: SAMPLE_ID, title: 'dup', startSec: 5, createdAt: 1 },
          { id: '', videoId: SAMPLE_ID, title: 'missing id', startSec: 5, createdAt: 1 },
          null,
        ],
        updatedAt: 1700000000000,
      },
      'empty-tech': {
        status: 'nope',
        note: '   ',
        clips: [{ id: 'x', videoId: 'invalid', title: 'bad', startSec: 0, createdAt: 1 }],
        updatedAt: 123,
      },
      'bad-shape': 'not-an-object',
      'o-uchi-gari': {
        status: 'studying',
        updatedAt: -50,
      },
    });

    // Empty and invalid entries omitted
    expect(sanitized['empty-tech']).toBeUndefined();
    expect(sanitized['bad-shape']).toBeUndefined();

    // Status validated, note trimmed & clamped, clips filtered & capped at 12
    const seoi = sanitized['seoi-nage'];
    expect(seoi).toBeDefined();
    expect(seoi!.status).toBeUndefined();
    expect(seoi!.note?.length).toBe(MAX_NOTE_LENGTH);
    expect(seoi!.clips?.length).toBe(MAX_PERSONAL_CLIPS);
    expect(seoi!.clips?.every((c) => YOUTUBE_ID_RE.test(c.videoId))).toBe(true);
    expect(seoi!.clips?.[0]?.title.length).toBe(MAX_CLIP_TITLE_LENGTH);
    expect(seoi!.clips?.[0]?.startSec).toBe(0); // negative clamped to 0
    expect(seoi!.clips?.[0]?.note).toBeUndefined(); // whitespace-only omitted
    expect(seoi!.clips?.[1]?.startSec).toBe(12); // floored
    expect(seoi!.clips?.[1]?.note?.length).toBe(MAX_CLIP_NOTE_LENGTH);

    // Valid status preserved, invalid updatedAt normalized to 0
    expect(sanitized['o-uchi-gari']).toEqual({
      status: 'studying',
      updatedAt: 0,
    });

    // Non-object roots return {}
    expect(sanitizePersonalMap(null)).toEqual({});
    expect(sanitizePersonalMap([])).toEqual({});
    expect(sanitizePersonalMap('corrupt')).toEqual({});
  });
});
