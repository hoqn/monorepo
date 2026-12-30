import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { clearFirstRecordFill, markFirstRecord } from '@/lib/practice-fill';
import {
  DEFAULT_PREFS,
  MAX_PLAYLISTS,
  MAX_PLAYLIST_ITEMS,
  MAX_RECENT_IDS,
  loadPrefs,
  savePrefs,
  type ComboPlaylist,
  type LoadedPrefs,
  type VideoPrefs,
} from '@/lib/storage';
import { applyPlaylistOp, buildPlaylist, type PlaylistOp } from '@/lib/playlists';
import {
  applyTechniqueNoteOp,
  type TechniqueNote,
  type TechniqueNoteOp,
} from '@/lib/technique-notes';
import {
  applyTrainingLogOp,
  toDateKey,
  toggleTechniqueInDateLogOp,
  type TrainingLog,
  type TrainingLogOp,
} from '@/lib/training-logs';

export type NowPlayingVideoSource = 'main' | 'escape';

/** 지금 보던 기술 (메모리에만 두고 저장하지 않는다). 미니 플레이어가 이 값을 그린다. */
export interface NowPlayingSession {
  techniqueId: string;
  positionSec: number;
  videoSource: NowPlayingVideoSource;
  playlistId?: string;
}

interface NowPlayingContextValue {
  nowPlaying: NowPlayingSession | null;
  setNowPlaying: (session: NowPlayingSession | null) => void;
  updateNowPlayingPosition: (
    techniqueId: string,
    positionSec: number,
    videoSource: NowPlayingVideoSource,
  ) => void;
  dismissNowPlaying: () => void;
}

interface PreferencesContextValue {
  loaded: boolean;
  recentIds: string[];
  bookmarkIds: string[];
  videoPrefs: VideoPrefs;
  recordRecent: (id: string) => void;
  toggleBookmark: (id: string) => boolean;
  isBookmarked: (id: string) => boolean;
  updateVideoPrefs: (patch: Partial<VideoPrefs>) => void;
  clearRecent: () => void;
  // 비교 탭에서 슬롯 A/B를 선택할 때 화면 간 전달용 (영구 저장 불필요)
  compareSlots: { a?: string; b?: string };
  setCompareSlot: (slot: 'a' | 'b', id: string) => void;
  swapCompareSlots: () => void;
  clearCompareSlot: (slot: 'a' | 'b') => void;
  // 연결 세트
  playlists: ComboPlaylist[];
  /** 세트 수가 MAX_PLAYLISTS에 닿았으면 null */
  createPlaylist: (name: string, initialTechniqueIds?: string[]) => ComboPlaylist | null;
  renamePlaylist: (playlistId: string, name: string) => void;
  deletePlaylist: (playlistId: string) => void;
  /** 담았으면 true, 뺐으면 false. `insertAt`은 담을 때만 쓰는 위치(없으면 맨 뒤) */
  toggleTechniqueInPlaylist: (playlistId: string, techniqueId: string, insertAt?: number) => boolean;
  /** 새로 담았으면 true (이미 있거나 가득 찼으면 false). `insertAt`이 없으면 맨 뒤 */
  addTechniqueToPlaylist: (playlistId: string, techniqueId: string, insertAt?: number) => boolean;
  removeTechniqueFromPlaylist: (playlistId: string, techniqueId: string) => void;
  moveTechniqueInPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  playlistById: (playlistId: string) => ComboPlaylist | undefined;
  // 도장 기록 (날짜 + 기술·기초 태그만)
  trainingLogs: Record<string, TrainingLog>;
  logByDate: (dateKey: string) => TrainingLog | undefined;
  /** 태그 0개로 저장하면 출석만 남긴다. `note`가 비면 그날 메모를 두지 않는다 */
  saveTrainingLog: (
    dateKey: string,
    techniqueIds: string[],
    fundamentalIds?: string[],
    note?: string,
  ) => void;
  deleteTrainingLog: (dateKey: string) => void;
  /** 오늘 기록에 기술을 넣거나 뺀다. 마지막 기술을 빼도 출석은 남는다. 12개가 차 있으면 'full' */
  toggleTechniqueToday: (techniqueId: string) => 'added' | 'removed' | 'full';
  /** 저장된 수련 기록을 모두 지운다 (복원 전에 불려도 복원 뒤 그대로 반영) */
  clearTrainingLogs: () => void;
  // 기술별 내 메모 (집중 포인트 + 수련 메모)
  techniqueNotes: Record<string, TechniqueNote>;
  noteForTechnique: (techniqueId: string) => TechniqueNote | undefined;
  /** 둘 다 비면 메모를 지운다 */
  saveTechniqueNote: (techniqueId: string, focus: string, memo: string) => void;
  deleteTechniqueNote: (techniqueId: string) => void;
  /** 저장된 기술 메모를 모두 지운다 (복원 전에 불려도 복원 뒤 그대로 반영) */
  clearTechniqueNotes: () => void;
  /** 미니 플레이어가 떠 있을 수 있는지 (하단 여백 계산용, 재생 위치 갱신으로는 바뀌지 않음) */
  hasNowPlaying: boolean;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);
// 재생 위치는 초마다 바뀌므로 별도 컨텍스트로 분리해 화면 전체가 다시 그려지지 않게 한다.
const NowPlayingContext = createContext<NowPlayingContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState<LoadedPrefs>(DEFAULT_PREFS);
  const [compareSlots, setCompareSlots] = useState<{ a?: string; b?: string }>({});
  const prefsRef = useRef<LoadedPrefs>(DEFAULT_PREFS);
  const hydratedRef = useRef(false);
  const pendingRef = useRef<{
    dirty: boolean;
    clearedRecent: boolean;
    clearedLogs: boolean;
    clearedNotes: boolean;
    addedRecent: string[];
    toggledBookmarks: Map<string, boolean>;
    videoPrefsPatch: Partial<VideoPrefs>;
    playlistOps: PlaylistOp[];
    logOps: TrainingLogOp[];
    noteOps: TechniqueNoteOp[];
  }>({
    dirty: false,
    clearedRecent: false,
    clearedLogs: false,
    clearedNotes: false,
    addedRecent: [],
    toggledBookmarks: new Map(),
    videoPrefsPatch: {},
    playlistOps: [],
    logOps: [],
    noteOps: [],
  });
  const [nowPlaying, setNowPlayingState] = useState<NowPlayingSession | null>(null);

  useEffect(() => {
    let active = true;
    loadPrefs().then((stored) => {
      if (!active) return;
      hydratedRef.current = true;
      const pending = pendingRef.current;

      if (!pending.dirty) {
        prefsRef.current = stored;
        setPrefs(stored);
        setLoaded(true);
        return;
      }

      const baseRecent = pending.clearedRecent ? [] : stored.recentIds;
      const mergedRecent = [
        ...pending.addedRecent,
        ...baseRecent.filter((id) => !pending.addedRecent.includes(id)),
      ].slice(0, MAX_RECENT_IDS);

      let mergedBookmarks = [...stored.bookmarkIds];
      for (const [id, shouldExist] of pending.toggledBookmarks) {
        if (shouldExist) {
          if (!mergedBookmarks.includes(id)) {
            mergedBookmarks = [id, ...mergedBookmarks];
          }
        } else {
          mergedBookmarks = mergedBookmarks.filter((x) => x !== id);
        }
      }

      const mergedPlaylists = pending.playlistOps.reduce(applyPlaylistOp, stored.playlists);
      const baseLogs = pending.clearedLogs ? {} : stored.trainingLogs;
      const mergedLogs = pending.logOps.reduce(applyTrainingLogOp, baseLogs);
      const baseNotes = pending.clearedNotes ? {} : stored.techniqueNotes;
      const mergedNotes = pending.noteOps.reduce(applyTechniqueNoteOp, baseNotes);

      const merged: LoadedPrefs = {
        recentIds: mergedRecent,
        bookmarkIds: mergedBookmarks,
        videoPrefs: { ...stored.videoPrefs, ...pending.videoPrefsPatch },
        playlists: mergedPlaylists,
        trainingLogs: mergedLogs,
        techniqueNotes: mergedNotes,
      };

      pendingRef.current = {
        dirty: false,
        clearedRecent: false,
        clearedLogs: false,
        clearedNotes: false,
        addedRecent: [],
        toggledBookmarks: new Map(),
        videoPrefsPatch: {},
        playlistOps: [],
        logOps: [],
        noteOps: [],
      };
      prefsRef.current = merged;
      setPrefs(merged);
      setLoaded(true);
      void savePrefs(merged);
    });
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((updater: (prev: LoadedPrefs) => LoadedPrefs) => {
    const next = updater(prefsRef.current);
    prefsRef.current = next;
    setPrefs(next);
    if (hydratedRef.current) {
      void savePrefs(next);
    }
    return next;
  }, []);

  const recordRecent = useCallback(
    (id: string) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.addedRecent = [
          id,
          ...pendingRef.current.addedRecent.filter((x) => x !== id),
        ].slice(0, MAX_RECENT_IDS);
      }
      commit((prev) => {
        if (prev.recentIds[0] === id) return prev;
        return {
          ...prev,
          recentIds: [id, ...prev.recentIds.filter((x) => x !== id)].slice(0, MAX_RECENT_IDS),
        };
      });
    },
    [commit],
  );

  const toggleBookmark = useCallback(
    (id: string) => {
      let added = false;
      commit((prev) => {
        const exists = prev.bookmarkIds.includes(id);
        added = !exists;
        return {
          ...prev,
          bookmarkIds: exists ? prev.bookmarkIds.filter((x) => x !== id) : [id, ...prev.bookmarkIds],
        };
      });
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.toggledBookmarks.set(id, added);
      }
      return added;
    },
    [commit],
  );

  const isBookmarked = useCallback((id: string) => prefs.bookmarkIds.includes(id), [prefs.bookmarkIds]);

  const updateVideoPrefs = useCallback(
    (patch: Partial<VideoPrefs>) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.videoPrefsPatch = {
          ...pendingRef.current.videoPrefsPatch,
          ...patch,
        };
      }
      commit((prev) => ({
        ...prev,
        videoPrefs: { ...prev.videoPrefs, ...patch },
      }));
    },
    [commit],
  );

  const clearRecent = useCallback(() => {
    if (!hydratedRef.current) {
      pendingRef.current.dirty = true;
      pendingRef.current.clearedRecent = true;
      pendingRef.current.addedRecent = [];
    }
    commit((prev) => ({ ...prev, recentIds: [] }));
  }, [commit]);

  const commitPlaylistOp = useCallback(
    (op: PlaylistOp) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.playlistOps.push(op);
      }
      commit((prev) => {
        const playlists = applyPlaylistOp(prev.playlists, op);
        return playlists === prev.playlists ? prev : { ...prev, playlists };
      });
    },
    [commit],
  );

  const createPlaylist = useCallback(
    (name: string, initialTechniqueIds: string[] = []) => {
      if (prefsRef.current.playlists.length >= MAX_PLAYLISTS) return null;
      const playlist = buildPlaylist(name, initialTechniqueIds);
      commitPlaylistOp({ type: 'create', playlist });
      return playlist;
    },
    [commitPlaylistOp],
  );

  const renamePlaylist = useCallback(
    (playlistId: string, name: string) => {
      commitPlaylistOp({ type: 'rename', playlistId, name, at: Date.now() });
    },
    [commitPlaylistOp],
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      commitPlaylistOp({ type: 'delete', playlistId });
      setNowPlayingState((prev) => {
        if (!prev || prev.playlistId !== playlistId) return prev;
        const { playlistId: _removed, ...rest } = prev;
        return rest;
      });
    },
    [commitPlaylistOp],
  );

  const addTechniqueToPlaylist = useCallback(
    (playlistId: string, techniqueId: string, insertAt?: number) => {
      const target = prefsRef.current.playlists.find((p) => p.id === playlistId);
      if (
        !target ||
        target.techniqueIds.includes(techniqueId) ||
        target.techniqueIds.length >= MAX_PLAYLIST_ITEMS
      ) {
        return false;
      }
      commitPlaylistOp({
        type: 'add',
        playlistId,
        techniqueId,
        at: Date.now(),
        ...(insertAt !== undefined ? { insertAt } : {}),
      });
      return true;
    },
    [commitPlaylistOp],
  );

  const removeTechniqueFromPlaylist = useCallback(
    (playlistId: string, techniqueId: string) => {
      commitPlaylistOp({ type: 'remove', playlistId, techniqueId, at: Date.now() });
    },
    [commitPlaylistOp],
  );

  const toggleTechniqueInPlaylist = useCallback(
    (playlistId: string, techniqueId: string, insertAt?: number) => {
      const target = prefsRef.current.playlists.find((p) => p.id === playlistId);
      if (!target) return false;
      if (target.techniqueIds.includes(techniqueId)) {
        removeTechniqueFromPlaylist(playlistId, techniqueId);
        return false;
      }
      return addTechniqueToPlaylist(playlistId, techniqueId, insertAt);
    },
    [addTechniqueToPlaylist, removeTechniqueFromPlaylist],
  );

  const moveTechniqueInPlaylist = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      commitPlaylistOp({ type: 'move', playlistId, fromIndex, toIndex, at: Date.now() });
    },
    [commitPlaylistOp],
  );

  const playlistById = useCallback(
    (playlistId: string) => prefs.playlists.find((p) => p.id === playlistId),
    [prefs.playlists],
  );

  const commitLogOp = useCallback(
    (op: TrainingLogOp) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.logOps.push(op);
      }
      commit((prev) => {
        const trainingLogs = applyTrainingLogOp(prev.trainingLogs, op);
        return trainingLogs === prev.trainingLogs ? prev : { ...prev, trainingLogs };
      });
    },
    [commit],
  );

  const saveTrainingLog = useCallback(
    (dateKey: string, techniqueIds: string[], fundamentalIds: string[] = [], note?: string) => {
      // 그날의 첫 기록이면 기록 탭으로 돌아왔을 때 그 칸만 한 번 물들인다 (저장 데이터는 그대로).
      if (!Object.prototype.hasOwnProperty.call(prefsRef.current.trainingLogs, dateKey)) {
        markFirstRecord(dateKey);
      }
      commitLogOp({
        type: 'upsert',
        date: dateKey,
        techniqueIds,
        fundamentalIds,
        at: Date.now(),
        ...(note !== undefined ? { note } : {}),
      });
    },
    [commitLogOp],
  );

  const toggleTechniqueToday = useCallback(
    (techniqueId: string): 'added' | 'removed' | 'full' => {
      const todayKey = toDateKey(new Date());
      const { logs, status } = toggleTechniqueInDateLogOp(
        prefsRef.current.trainingLogs,
        todayKey,
        techniqueId,
      );
      if (status === 'added' || status === 'removed') {
        const updated = logs[todayKey];
        // 그날 한 줄 메모를 그대로 넘겨야 「오늘 배움」을 눌러도 메모가 지워지지 않는다.
        if (updated) {
          saveTrainingLog(todayKey, updated.techniqueIds, updated.fundamentalIds, updated.note);
        }
        return status;
      }
      return 'full';
    },
    [saveTrainingLog],
  );

  const deleteTrainingLog = useCallback(
    (dateKey: string) => {
      clearFirstRecordFill(dateKey);
      commitLogOp({ type: 'delete', date: dateKey });
    },
    [commitLogOp],
  );

  const clearTrainingLogs = useCallback(() => {
    clearFirstRecordFill();
    if (!hydratedRef.current) {
      pendingRef.current.dirty = true;
      pendingRef.current.clearedLogs = true;
      // 지우기 전에 쌓인 기록 변경은 의미가 없으므로 버린다.
      pendingRef.current.logOps = [];
    }
    commit((prev) =>
      Object.keys(prev.trainingLogs).length === 0 ? prev : { ...prev, trainingLogs: {} },
    );
  }, [commit]);

  const logByDate = useCallback(
    (dateKey: string) =>
      Object.prototype.hasOwnProperty.call(prefs.trainingLogs, dateKey)
        ? prefs.trainingLogs[dateKey]
        : undefined,
    [prefs.trainingLogs],
  );

  const commitNoteOp = useCallback(
    (op: TechniqueNoteOp) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.noteOps.push(op);
      }
      commit((prev) => {
        const techniqueNotes = applyTechniqueNoteOp(prev.techniqueNotes, op);
        return techniqueNotes === prev.techniqueNotes ? prev : { ...prev, techniqueNotes };
      });
    },
    [commit],
  );

  const saveTechniqueNote = useCallback(
    (techniqueId: string, focus: string, memo: string) => {
      commitNoteOp({ type: 'upsert', techniqueId, focus, memo, at: Date.now() });
    },
    [commitNoteOp],
  );

  const deleteTechniqueNote = useCallback(
    (techniqueId: string) => {
      commitNoteOp({ type: 'delete', techniqueId });
    },
    [commitNoteOp],
  );

  const clearTechniqueNotes = useCallback(() => {
    if (!hydratedRef.current) {
      pendingRef.current.dirty = true;
      pendingRef.current.clearedNotes = true;
      pendingRef.current.noteOps = [];
    }
    commit((prev) =>
      Object.keys(prev.techniqueNotes).length === 0 ? prev : { ...prev, techniqueNotes: {} },
    );
  }, [commit]);

  const noteForTechnique = useCallback(
    (techniqueId: string) =>
      Object.prototype.hasOwnProperty.call(prefs.techniqueNotes, techniqueId)
        ? prefs.techniqueNotes[techniqueId]
        : undefined,
    [prefs.techniqueNotes],
  );

  const setNowPlaying = useCallback((session: NowPlayingSession | null) => {
    setNowPlayingState(session);
  }, []);

  const updateNowPlayingPosition = useCallback(
    (techniqueId: string, positionSec: number, videoSource: NowPlayingVideoSource) => {
      if (!Number.isFinite(positionSec)) return;
      setNowPlayingState((prev) => {
        if (!prev || prev.techniqueId !== techniqueId) return prev;
        const next = Math.max(0, positionSec);
        if (Math.floor(prev.positionSec) === Math.floor(next) && prev.videoSource === videoSource) {
          return prev;
        }
        return { ...prev, positionSec: next, videoSource };
      });
    },
    [],
  );

  const dismissNowPlaying = useCallback(() => {
    setNowPlayingState(null);
  }, []);

  const hasNowPlaying = nowPlaying !== null;

  const nowPlayingValue = useMemo<NowPlayingContextValue>(
    () => ({ nowPlaying, setNowPlaying, updateNowPlayingPosition, dismissNowPlaying }),
    [nowPlaying, setNowPlaying, updateNowPlayingPosition, dismissNowPlaying],
  );

  const setCompareSlot = useCallback((slot: 'a' | 'b', id: string) => {
    setCompareSlots((prev) => ({ ...prev, [slot]: id }));
  }, []);

  const swapCompareSlots = useCallback(() => {
    setCompareSlots((prev) => ({ a: prev.b, b: prev.a }));
  }, []);

  const clearCompareSlot = useCallback((slot: 'a' | 'b') => {
    setCompareSlots((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      loaded,
      recentIds: prefs.recentIds,
      bookmarkIds: prefs.bookmarkIds,
      videoPrefs: prefs.videoPrefs,
      recordRecent,
      toggleBookmark,
      isBookmarked,
      updateVideoPrefs,
      clearRecent,
      compareSlots,
      setCompareSlot,
      swapCompareSlots,
      clearCompareSlot,
      playlists: prefs.playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      toggleTechniqueInPlaylist,
      addTechniqueToPlaylist,
      removeTechniqueFromPlaylist,
      moveTechniqueInPlaylist,
      playlistById,
      trainingLogs: prefs.trainingLogs,
      logByDate,
      saveTrainingLog,
      deleteTrainingLog,
      toggleTechniqueToday,
      clearTrainingLogs,
      techniqueNotes: prefs.techniqueNotes,
      noteForTechnique,
      saveTechniqueNote,
      deleteTechniqueNote,
      clearTechniqueNotes,
      hasNowPlaying,
    }),
    [
      loaded,
      prefs,
      recordRecent,
      toggleBookmark,
      isBookmarked,
      updateVideoPrefs,
      clearRecent,
      compareSlots,
      setCompareSlot,
      swapCompareSlots,
      clearCompareSlot,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      toggleTechniqueInPlaylist,
      addTechniqueToPlaylist,
      removeTechniqueFromPlaylist,
      moveTechniqueInPlaylist,
      playlistById,
      logByDate,
      saveTrainingLog,
      deleteTrainingLog,
      toggleTechniqueToday,
      clearTrainingLogs,
      noteForTechnique,
      saveTechniqueNote,
      deleteTechniqueNote,
      clearTechniqueNotes,
      hasNowPlaying,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      <NowPlayingContext.Provider value={nowPlayingValue}>{children}</NowPlayingContext.Provider>
    </PreferencesContext.Provider>
  );
}

/** 지금 보던 기술 세션 (미니 플레이어 · 기술 상세 전용) */
export function useNowPlaying(): NowPlayingContextValue {
  const ctx = useContext(NowPlayingContext);
  if (!ctx) throw new Error('useNowPlaying must be used within PreferencesProvider');
  return ctx;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
