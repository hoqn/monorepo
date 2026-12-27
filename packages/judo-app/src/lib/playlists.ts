import {
  MAX_PLAYLISTS,
  MAX_PLAYLIST_ITEMS,
  normalizePlaylistName,
  sanitizePlaylistTechniqueIds,
  type ComboPlaylist,
} from '@/lib/storage';

/**
 * 연결 세트 변경 연산. PreferencesContext가 저장소 복원 전(콜드 스타트)에 받은 연산을
 * 그대로 기록했다가, 복원된 목록 위에 같은 순서로 다시 적용한다.
 */
export type PlaylistOp =
  | { type: 'create'; playlist: ComboPlaylist }
  | { type: 'rename'; playlistId: string; name: string; at: number }
  | { type: 'delete'; playlistId: string }
  | { type: 'add'; playlistId: string; techniqueId: string; at: number; insertAt?: number }
  | { type: 'remove'; playlistId: string; techniqueId: string; at: number }
  | { type: 'move'; playlistId: string; fromIndex: number; toIndex: number; at: number };

export const PLAYLIST_NAME_PRESETS = ['내 주특기 연결', '시합 루틴', '오늘 도장 복습'] as const;

export function createPlaylistId(now: number = Date.now()): string {
  return `pl-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function buildPlaylist(
  name: string,
  initialTechniqueIds: readonly string[] = [],
  now: number = Date.now(),
  id: string = createPlaylistId(now),
): ComboPlaylist {
  return {
    id,
    name: normalizePlaylistName(name),
    techniqueIds: sanitizePlaylistTechniqueIds(initialTechniqueIds),
    createdAt: now,
    updatedAt: now,
  };
}

/** 지정 위치 항목을 다른 위치로 옮긴다. 범위를 벗어나면 원본을 그대로 돌려준다. */
export function moveItem<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list as T[];
  }
  const next = [...list];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

function updateOne(
  playlists: ComboPlaylist[],
  playlistId: string,
  updater: (p: ComboPlaylist) => ComboPlaylist,
): ComboPlaylist[] {
  let changed = false;
  const next = playlists.map((p) => {
    if (p.id !== playlistId) return p;
    const updated = updater(p);
    if (updated !== p) changed = true;
    return updated;
  });
  return changed ? next : playlists;
}

/**
 * `insertAt`이 주어지면 그 위치(0..length로 보정)에 끼워 넣고, 없으면 맨 뒤에 붙인다.
 * 시트에서 실수로 뺐다가 다시 담을 때 원래 연결 순서를 되살리는 데 쓴다.
 */
export function insertAtIndex<T>(list: readonly T[], item: T, insertAt?: number): T[] {
  if (insertAt === undefined || !Number.isFinite(insertAt)) return [...list, item];
  const index = Math.min(Math.max(0, Math.floor(insertAt)), list.length);
  const next = [...list];
  next.splice(index, 0, item);
  return next;
}

/** 순수 리듀서: 변경이 없으면 같은 배열 참조를 돌려준다. */
export function applyPlaylistOp(playlists: ComboPlaylist[], op: PlaylistOp): ComboPlaylist[] {
  switch (op.type) {
    case 'create': {
      if (playlists.length >= MAX_PLAYLISTS) return playlists;
      if (playlists.some((p) => p.id === op.playlist.id)) return playlists;
      return [op.playlist, ...playlists];
    }
    case 'rename': {
      const name = normalizePlaylistName(op.name);
      return updateOne(playlists, op.playlistId, (p) =>
        p.name === name ? p : { ...p, name, updatedAt: op.at },
      );
    }
    case 'delete': {
      const next = playlists.filter((p) => p.id !== op.playlistId);
      return next.length === playlists.length ? playlists : next;
    }
    case 'add':
      return updateOne(playlists, op.playlistId, (p) =>
        p.techniqueIds.includes(op.techniqueId) || p.techniqueIds.length >= MAX_PLAYLIST_ITEMS
          ? p
          : { ...p, techniqueIds: insertAtIndex(p.techniqueIds, op.techniqueId, op.insertAt), updatedAt: op.at },
      );
    case 'remove':
      return updateOne(playlists, op.playlistId, (p) =>
        p.techniqueIds.includes(op.techniqueId)
          ? { ...p, techniqueIds: p.techniqueIds.filter((x) => x !== op.techniqueId), updatedAt: op.at }
          : p,
      );
    case 'move':
      return updateOne(playlists, op.playlistId, (p) => {
        const moved = moveItem(p.techniqueIds, op.fromIndex, op.toIndex);
        return moved === p.techniqueIds ? p : { ...p, techniqueIds: moved, updatedAt: op.at };
      });
    default:
      return playlists;
  }
}

/** 세트 안에서 기술의 앞·뒤 기술 id */
export function playlistNeighbors(
  playlist: ComboPlaylist | undefined,
  techniqueId: string,
): { index: number; prevId?: string; nextId?: string } {
  if (!playlist) return { index: -1 };
  const index = playlist.techniqueIds.indexOf(techniqueId);
  if (index < 0) return { index: -1 };
  return {
    index,
    prevId: index > 0 ? playlist.techniqueIds[index - 1] : undefined,
    nextId:
      index < playlist.techniqueIds.length - 1 ? playlist.techniqueIds[index + 1] : undefined,
  };
}

/** 미니 플레이어·세트 표기용 `0:34` (소수점 없이, 초 단위 내림) */
export function formatResumeTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, '0');
  return `${minutes}:${rest}`;
}
