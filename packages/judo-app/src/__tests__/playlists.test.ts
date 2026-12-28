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
import {
  ROW_GAP,
  ROW_HEIGHT,
  ROW_STRIDE,
  computeDragTargetIndex,
  computeSiblingOffset,
  rubberBand,
  rubberBandDragDy,
} from '@/lib/drag-reorder';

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
    const bar = read('src/components/MiniPlayerBar.tsx');
    const row = read('src/components/MiniPlayerRow.tsx');
    const hook = read('src/lib/use-mini-player.ts');
    for (const src of [bar, row, hook]) {
      expect(src).not.toMatch(/react-native-webview|<WebView|<YoutubeVideoPlayer|YoutubeVideoPlayer'/);
    }
    expect(bar).toContain("from 'expo-router'");
    expect(hook).toContain("from 'expo-router'");
    expect(hook).toContain("pathname: '/player/[id]'");
    expect(row).toContain('scale: 1.45');
    // 밀어 닫기 힌트는 실제로 밀어 닫을 수 있는 막대에서만 알린다
    expect(row).toContain("swipeToDismiss ? '아래로 밀면 닫혀요' : undefined");
    expect(bar).toContain('swipeToDismiss');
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

describe('drag-handle reorder math (DraggableComboList)', () => {
  const read = (rel: string) => fs.readFileSync(path.join(APP_ROOT, rel), 'utf8');
  /** 놓은 뒤 화면에 보이는 순서: 각 행의 원래 칸 + 비켜 선 거리 */
  function visualOrder(n: number, from: number, target: number): number[] {
    const slots = Array.from({ length: n }, (_, i) => {
      const y = i === from ? target * ROW_STRIDE : i * ROW_STRIDE + computeSiblingOffset(i, from, target);
      return { i, slot: y / ROW_STRIDE };
    });
    return slots.sort((a, b) => a.slot - b.slot).map((x) => x.i);
  }

  it('uses a 68 + 8 = 76pt stride', () => {
    expect(ROW_HEIGHT).toBe(68);
    expect(ROW_GAP).toBe(8);
    expect(ROW_STRIDE).toBe(76);
  });

  it('no-op drag stays in place', () => {
    expect(computeDragTargetIndex(2, 0, 5)).toBe(2);
    expect(computeDragTargetIndex(2, 30, 5)).toBe(2);
    expect(computeDragTargetIndex(2, -37, 5)).toBe(2);
    for (let i = 0; i < 5; i += 1) expect(computeSiblingOffset(i, 2, 2)).toBe(0);
  });

  it('drag down crosses a slot past half a stride', () => {
    expect(computeDragTargetIndex(0, 38, 5)).toBe(1);
    expect(computeDragTargetIndex(0, 76 * 2, 5)).toBe(2);
    expect(computeDragTargetIndex(1, 76 * 2 + 10, 5)).toBe(3);
    // 0 → 2: 1·2번 행이 한 칸 위로, 나머지는 제자리
    expect([0, 1, 2, 3, 4].map((i) => computeSiblingOffset(i, 0, 2))).toEqual([0, -76, -76, 0, 0]);
    expect(visualOrder(5, 0, 2)).toEqual([1, 2, 0, 3, 4]);
    expect(visualOrder(5, 0, 2)).toEqual(moveItem([0, 1, 2, 3, 4], 0, 2));
  });

  it('drag up shifts the rows in between down by one stride', () => {
    expect(computeDragTargetIndex(4, -76, 5)).toBe(3);
    expect(computeDragTargetIndex(4, -76 * 3 - 20, 5)).toBe(1);
    expect([0, 1, 2, 3, 4].map((i) => computeSiblingOffset(i, 4, 1))).toEqual([0, 76, 76, 76, 0]);
    expect(visualOrder(5, 4, 1)).toEqual(moveItem([0, 1, 2, 3, 4], 4, 1));
  });

  it('clamps the target to the list bounds', () => {
    expect(computeDragTargetIndex(0, -500, 4)).toBe(0);
    expect(Object.is(computeDragTargetIndex(0, -30, 4), -0)).toBe(false);
    expect(computeDragTargetIndex(3, 900, 4)).toBe(3);
    expect(computeDragTargetIndex(1, 76 * 10, 4)).toBe(3);
    expect(computeDragTargetIndex(0, 50, 1)).toBe(0);
    expect(computeDragTargetIndex(0, Number.NaN, 3)).toBe(0);
  });

  it('matches moveItem for every from/target pair', () => {
    const base = [0, 1, 2, 3, 4, 5];
    for (let from = 0; from < base.length; from += 1) {
      for (let to = 0; to < base.length; to += 1) {
        expect(visualOrder(base.length, from, to), `${from} → ${to}`).toEqual(moveItem(base, from, to));
      }
    }
  });

  it('rubber-bands only past the first and last slots', () => {
    expect(rubberBandDragDy(40, 1, 4)).toBe(40);
    expect(rubberBandDragDy(-76, 1, 4)).toBe(-76);
    const pastTop = rubberBandDragDy(-76 - 200, 1, 4);
    expect(pastTop).toBeLessThan(-76);
    expect(pastTop).toBeGreaterThan(-76 - ROW_STRIDE);
    const pastBottom = rubberBandDragDy(76 * 2 + 400, 1, 4);
    expect(pastBottom).toBeGreaterThan(76 * 2);
    expect(pastBottom).toBeLessThan(76 * 2 + ROW_STRIDE);
    expect(rubberBand(0)).toBe(0);
    expect(rubberBand(50)).toBeLessThan(rubberBand(100));
    expect(computeDragTargetIndex(1, pastBottom, 4)).toBe(3);
  });

  it('builds on PanResponder + native-driver Animated without reanimated or arrows', () => {
    const list = read('src/components/DraggableComboList.tsx');
    expect(list).toContain('PanResponder.create');
    expect(list).toContain('useNativeDriver: true');
    expect(list).toContain('reorder-three-outline');
    expect(list).toContain('onPanResponderTerminationRequest: () => false');
    expect(list).toContain("name: 'increment'");
    expect(list).not.toMatch(/react-native-reanimated|react-native-gesture-handler/);
    const screen = read('src/app/playlist/[id].tsx');
    expect(screen).toContain('<DraggableComboList');
    expect(screen).toContain('scrollEnabled={!dragging}');
    expect(screen).not.toMatch(/arrow-up|arrow-down|연습 타이머/);
  });
});
