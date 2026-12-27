import fs from 'node:fs';
import path from 'node:path';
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
  DEFAULT_PLAYLIST_NAME,
  DEFAULT_PREFS,
  MAX_PLAYLISTS,
  MAX_PLAYLIST_ITEMS,
  MAX_PLAYLIST_NAME_LENGTH,
  STORAGE_KEY,
  loadPrefs,
  sanitizePlaylists,
  type ComboPlaylist,
} from '@/lib/storage';
import {
  applyPlaylistOp,
  buildPlaylist,
  formatResumeTime,
  insertAtIndex,
  moveItem,
  playlistNeighbors,
  type PlaylistOp,
} from '@/lib/playlists';

const APP_ROOT = path.resolve(__dirname, '../..');

function pl(partial: Partial<ComboPlaylist> & { id: string }): ComboPlaylist {
  return {
    name: '세트',
    techniqueIds: [],
    createdAt: 1,
    updatedAt: 1,
    ...partial,
  };
}

describe('sanitizePlaylists', () => {
  it('keeps valid playlists as-is', () => {
    const valid = [
      pl({ id: 'a', name: '내 주특기 연결', techniqueIds: ['o-uchi-gari', 'seoi-nage'], updatedAt: 5 }),
    ];
    expect(sanitizePlaylists(valid)).toEqual(valid);
  });

  it('returns [] for non-array or malformed input', () => {
    expect(sanitizePlaylists(undefined)).toEqual([]);
    expect(sanitizePlaylists(null)).toEqual([]);
    expect(sanitizePlaylists('x')).toEqual([]);
    expect(sanitizePlaylists({ id: 'a' })).toEqual([]);
    expect(sanitizePlaylists([null, 1, 'x', [], { name: 'no id' }, { id: '   ' }])).toEqual([]);
  });

  it('falls back to the default name for empty or whitespace names and caps the length', () => {
    const [empty, blank, nonString, long, spaced] = sanitizePlaylists([
      { id: 'a', name: '' },
      { id: 'b', name: '    ' },
      { id: 'c', name: 42 },
      { id: 'd', name: '가'.repeat(MAX_PLAYLIST_NAME_LENGTH + 10) },
      { id: 'e', name: '  시합   루틴  ' },
    ]);
    expect(empty.name).toBe(DEFAULT_PLAYLIST_NAME);
    expect(blank.name).toBe(DEFAULT_PLAYLIST_NAME);
    expect(nonString.name).toBe(DEFAULT_PLAYLIST_NAME);
    expect(long.name).toBe('가'.repeat(MAX_PLAYLIST_NAME_LENGTH));
    expect(spaced.name).toBe('시합 루틴');
  });

  it('filters techniqueIds to unique non-empty strings capped at MAX_PLAYLIST_ITEMS', () => {
    const many = Array.from({ length: MAX_PLAYLIST_ITEMS + 5 }, (_, i) => `t-${i}`);
    const [dupes, capped] = sanitizePlaylists([
      { id: 'a', techniqueIds: ['seoi-nage', '', 3, null, 'seoi-nage', '  ', 'uchi-mata'] },
      { id: 'b', techniqueIds: many },
    ]);
    expect(dupes.techniqueIds).toEqual(['seoi-nage', 'uchi-mata']);
    expect(capped.techniqueIds).toEqual(many.slice(0, MAX_PLAYLIST_ITEMS));
    expect(sanitizePlaylists([{ id: 'c', techniqueIds: 'seoi-nage' }])[0].techniqueIds).toEqual([]);
  });

  it('dedupes playlist ids (first wins) and caps at MAX_PLAYLISTS', () => {
    const deduped = sanitizePlaylists([
      { id: 'a', name: '첫째' },
      { id: 'a', name: '둘째' },
    ]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].name).toBe('첫째');

    const tooMany = Array.from({ length: MAX_PLAYLISTS + 4 }, (_, i) => ({ id: `p-${i}` }));
    const capped = sanitizePlaylists(tooMany);
    expect(capped).toHaveLength(MAX_PLAYLISTS);
    expect(capped.map((p) => p.id)).toEqual(tooMany.slice(0, MAX_PLAYLISTS).map((p) => p.id));
  });

  it('repairs invalid timestamps', () => {
    const [p] = sanitizePlaylists([{ id: 'a', createdAt: 'x', updatedAt: -1 }]);
    expect(p.createdAt).toBe(0);
    expect(p.updatedAt).toBe(0);
    const [q] = sanitizePlaylists([{ id: 'b', createdAt: 10 }]);
    expect(q.updatedAt).toBe(10);
  });
});

describe('loadPrefs playlists backward compatibility', () => {
  beforeEach(() => {
    store.clear();
    mockGetItem.mockReset();
    mockGetItem.mockImplementation(async (key: string) => store.get(key) ?? null);
  });

  it('defaults to [] when older stored JSON has no playlists key', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({
        recentIds: ['uchi-mata'],
        bookmarkIds: [],
        videoPrefs: { muted: true, halfSpeed: false, introSkip: true },
      }),
    );
    const loaded = await loadPrefs();
    expect(loaded.playlists).toEqual([]);
    expect(loaded.recentIds).toEqual(['uchi-mata']);
  });

  it('sanitizes stored playlists and survives corrupt JSON', async () => {
    store.set(
      STORAGE_KEY,
      JSON.stringify({ playlists: [{ id: 'a', name: ' ', techniqueIds: ['x', 'x'] }, 7] }),
    );
    const loaded = await loadPrefs();
    expect(loaded.playlists).toEqual([
      { id: 'a', name: DEFAULT_PLAYLIST_NAME, techniqueIds: ['x'], createdAt: 0, updatedAt: 0 },
    ]);

    store.set(STORAGE_KEY, '{"playlists": [');
    expect(await loadPrefs()).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS.playlists).toEqual([]);
  });
});

describe('playlist ops reducer', () => {
  const base = [pl({ id: 'a', techniqueIds: ['x', 'y', 'z'] })];

  it('creates (prepends), respects MAX_PLAYLISTS and ignores duplicate ids', () => {
    const created = buildPlaylist('  시합 루틴 ', ['seoi-nage', 'seoi-nage'], 100, 'b');
    expect(created).toEqual({
      id: 'b',
      name: '시합 루틴',
      techniqueIds: ['seoi-nage'],
      createdAt: 100,
      updatedAt: 100,
    });
    const next = applyPlaylistOp(base, { type: 'create', playlist: created });
    expect(next.map((p) => p.id)).toEqual(['b', 'a']);
    expect(applyPlaylistOp(next, { type: 'create', playlist: created })).toBe(next);

    const full = Array.from({ length: MAX_PLAYLISTS }, (_, i) => pl({ id: `p-${i}` }));
    expect(applyPlaylistOp(full, { type: 'create', playlist: created })).toBe(full);
  });

  it('adds, removes, renames, moves and deletes', () => {
    let state = applyPlaylistOp(base, { type: 'add', playlistId: 'a', techniqueId: 'w', at: 2 });
    expect(state[0].techniqueIds).toEqual(['x', 'y', 'z', 'w']);
    expect(state[0].updatedAt).toBe(2);
    // 중복 추가는 변화 없음 (같은 참조)
    expect(applyPlaylistOp(state, { type: 'add', playlistId: 'a', techniqueId: 'w', at: 3 })).toBe(state);

    state = applyPlaylistOp(state, { type: 'remove', playlistId: 'a', techniqueId: 'x', at: 4 });
    expect(state[0].techniqueIds).toEqual(['y', 'z', 'w']);

    state = applyPlaylistOp(state, { type: 'move', playlistId: 'a', fromIndex: 2, toIndex: 0, at: 5 });
    expect(state[0].techniqueIds).toEqual(['w', 'y', 'z']);
    expect(
      applyPlaylistOp(state, { type: 'move', playlistId: 'a', fromIndex: 0, toIndex: 9, at: 6 }),
    ).toBe(state);

    state = applyPlaylistOp(state, { type: 'rename', playlistId: 'a', name: '   ', at: 7 });
    expect(state[0].name).toBe(DEFAULT_PLAYLIST_NAME);

    state = applyPlaylistOp(state, { type: 'delete', playlistId: 'a' });
    expect(state).toEqual([]);
  });

  it('caps additions at MAX_PLAYLIST_ITEMS', () => {
    const full = [
      pl({ id: 'a', techniqueIds: Array.from({ length: MAX_PLAYLIST_ITEMS }, (_, i) => `t-${i}`) }),
    ];
    expect(applyPlaylistOp(full, { type: 'add', playlistId: 'a', techniqueId: 'new', at: 1 })).toBe(full);
  });

  it('restores the original combo index when re-adding with insertAt', () => {
    // 시트에서 실수로 'y'(index 1)를 뺐다가 다시 담는 흐름
    let state = applyPlaylistOp(base, { type: 'remove', playlistId: 'a', techniqueId: 'y', at: 2 });
    expect(state[0].techniqueIds).toEqual(['x', 'z']);
    state = applyPlaylistOp(state, { type: 'add', playlistId: 'a', techniqueId: 'y', at: 3, insertAt: 1 });
    expect(state[0].techniqueIds).toEqual(['x', 'y', 'z']);

    // 범위를 벗어난 insertAt은 0..length로 보정된다
    expect(
      applyPlaylistOp(base, { type: 'add', playlistId: 'a', techniqueId: 'w', at: 4, insertAt: 99 })[0]
        .techniqueIds,
    ).toEqual(['x', 'y', 'z', 'w']);
    expect(
      applyPlaylistOp(base, { type: 'add', playlistId: 'a', techniqueId: 'w', at: 4, insertAt: -5 })[0]
        .techniqueIds,
    ).toEqual(['w', 'x', 'y', 'z']);
    // insertAt이 없으면 기존처럼 맨 뒤
    expect(insertAtIndex(['x'], 'y')).toEqual(['x', 'y']);
  });

  it('replays cold-start ops on top of hydrated storage in order', () => {
    const created = buildPlaylist('오늘 도장 복습', ['o-soto-gari'], 10, 'c');
    const ops: PlaylistOp[] = [
      { type: 'create', playlist: created },
      { type: 'add', playlistId: 'c', techniqueId: 'kesa-gatame', at: 11 },
      { type: 'add', playlistId: 'a', techniqueId: 'w', at: 12 },
    ];
    const merged = ops.reduce(applyPlaylistOp, base);
    expect(merged.map((p) => p.id)).toEqual(['c', 'a']);
    expect(merged[0].techniqueIds).toEqual(['o-soto-gari', 'kesa-gatame']);
    expect(merged[1].techniqueIds).toEqual(['x', 'y', 'z', 'w']);
  });
});

describe('playlist helpers', () => {
  it('moveItem moves within bounds only', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    const same = ['a', 'b'];
    expect(moveItem(same, -1, 0)).toBe(same);
    expect(moveItem(same, 1, 1)).toBe(same);
  });

  it('playlistNeighbors returns prev/next around a technique', () => {
    const p = pl({ id: 'a', techniqueIds: ['x', 'y', 'z'] });
    expect(playlistNeighbors(p, 'x')).toEqual({ index: 0, prevId: undefined, nextId: 'y' });
    expect(playlistNeighbors(p, 'y')).toEqual({ index: 1, prevId: 'x', nextId: 'z' });
    expect(playlistNeighbors(p, 'z')).toEqual({ index: 2, prevId: 'y', nextId: undefined });
    expect(playlistNeighbors(p, 'q')).toEqual({ index: -1 });
    expect(playlistNeighbors(undefined, 'x')).toEqual({ index: -1 });
  });

  it('formatResumeTime renders whole seconds without decimals', () => {
    expect(formatResumeTime(0)).toBe('0:00');
    expect(formatResumeTime(34.9)).toBe('0:34');
    expect(formatResumeTime(75)).toBe('1:15');
    expect(formatResumeTime(-3)).toBe('0:00');
  });
});

describe('v4 mini player & combo playlist invariants', () => {
  const read = (rel: string) => fs.readFileSync(path.join(APP_ROOT, rel), 'utf8');

  it('MiniPlayerBar never renders a WebView and uses expo-router only', () => {
    const src = read('src/components/MiniPlayerBar.tsx');
    expect(src).not.toMatch(/react-native-webview|<WebView|<YoutubeVideoPlayer|YoutubeVideoPlayer'/);
    expect(src).toContain("from 'expo-router'");
    expect(src).toContain('scale: 1.45');
  });

  it('registers new routes with the safe sheet pattern and mounts the mini player', () => {
    const layout = read('src/app/_layout.tsx');
    expect(layout).toContain('name="playlist/[id]"');
    expect(layout).toContain('name="add-to-playlist"');
    expect(layout).toContain('<MiniPlayerBar />');
    const sheetBlock = /name="add-to-playlist"[\s\S]*?\}\}/.exec(layout)?.[0] ?? '';
    expect(sheetBlock).toContain("presentation: 'formSheet'");
    expect(sheetBlock).toContain('headerShown: false');
  });

  it('keeps resumeAt out of the player WebView reload deps', () => {
    const player = read('src/components/YoutubeVideoPlayer.tsx');
    expect(player).toContain('resumeAtRef');
    expect(player).toContain('[videoId, retryNonce, clearTimers]');
    expect(player).toMatch(/buildEmbedHtml\(videoId, startAtRef\.current[\s\S]*?\[videoId, retryNonce\]/);
  });
});
