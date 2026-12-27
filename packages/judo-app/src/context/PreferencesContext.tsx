import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PREFS,
  MAX_CLIP_NOTE_LENGTH,
  MAX_CLIP_TITLE_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PERSONAL_CLIPS,
  MAX_RECENT_IDS,
  loadPrefs,
  sanitizePersonalMap,
  savePrefs,
  type LoadedPrefs,
  type PersonalClip,
  type PracticeStatus,
  type TechniquePersonal,
  type VideoPrefs,
} from '@/lib/storage';
import { MAX_START_SECONDS } from '@/lib/youtube-url';

type PersonalMap = Record<string, TechniquePersonal>;
type PersonalOp = (prev: PersonalMap) => PersonalMap;

interface PreferencesContextValue {
  loaded: boolean;
  recentIds: string[];
  bookmarkIds: string[];
  videoPrefs: VideoPrefs;
  personal: PersonalMap;
  recordRecent: (id: string) => void;
  toggleBookmark: (id: string) => boolean;
  isBookmarked: (id: string) => boolean;
  updateVideoPrefs: (patch: Partial<VideoPrefs>) => void;
  clearRecent: () => void;
  personalById: (id: string) => TechniquePersonal | undefined;
  setTechniqueStatus: (id: string, status: PracticeStatus | undefined) => void;
  setTechniqueNote: (id: string, note: string) => void;
  addPersonalClip: (id: string, clip: Omit<PersonalClip, 'id' | 'createdAt'>) => PersonalClip;
  removePersonalClip: (id: string, clipId: string) => void;
  // 비교 탭에서 슬롯 A/B를 선택할 때 화면 간 전달용 (영구 저장 불필요)
  compareSlots: { a?: string; b?: string };
  setCompareSlot: (slot: 'a' | 'b', id: string) => void;
  swapCompareSlots: () => void;
  clearCompareSlot: (slot: 'a' | 'b') => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function makeClipId(): string {
  return `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function updatePersonalEntry(
  prevMap: PersonalMap,
  id: string,
  mutate: (current: TechniquePersonal | undefined, now: number) => TechniquePersonal | undefined,
): PersonalMap {
  const now = Date.now();
  const nextEntry = mutate(prevMap[id], now);
  const nextMap: PersonalMap = { ...prevMap };

  const hasStatus = nextEntry?.status !== undefined;
  const hasNote = Boolean(nextEntry?.note && nextEntry.note.trim().length > 0);
  const hasClips = Boolean(nextEntry?.clips && nextEntry.clips.length > 0);

  if (!nextEntry || (!hasStatus && !hasNote && !hasClips)) {
    delete nextMap[id];
    return nextMap;
  }

  const normalized: TechniquePersonal = { updatedAt: nextEntry.updatedAt };
  if (hasStatus) normalized.status = nextEntry.status;
  if (hasNote && nextEntry.note) normalized.note = nextEntry.note;
  if (hasClips && nextEntry.clips) normalized.clips = nextEntry.clips;
  nextMap[id] = normalized;
  return nextMap;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState<LoadedPrefs>(DEFAULT_PREFS);
  const [compareSlots, setCompareSlots] = useState<{ a?: string; b?: string }>({});
  const prefsRef = useRef<LoadedPrefs>(DEFAULT_PREFS);
  const hydratedRef = useRef(false);
  const pendingRef = useRef<{
    dirty: boolean;
    clearedRecent: boolean;
    addedRecent: string[];
    toggledBookmarks: Map<string, boolean>;
    videoPrefsPatch: Partial<VideoPrefs>;
    personalOps: PersonalOp[];
  }>({
    dirty: false,
    clearedRecent: false,
    addedRecent: [],
    toggledBookmarks: new Map(),
    videoPrefsPatch: {},
    personalOps: [],
  });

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

      let mergedPersonal: PersonalMap = { ...stored.personal };
      for (const op of pending.personalOps) {
        mergedPersonal = op(mergedPersonal);
      }
      mergedPersonal = sanitizePersonalMap(mergedPersonal);

      const merged: LoadedPrefs = {
        recentIds: mergedRecent,
        bookmarkIds: mergedBookmarks,
        videoPrefs: { ...stored.videoPrefs, ...pending.videoPrefsPatch },
        personal: mergedPersonal,
      };

      pendingRef.current = {
        dirty: false,
        clearedRecent: false,
        addedRecent: [],
        toggledBookmarks: new Map(),
        videoPrefsPatch: {},
        personalOps: [],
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

  const applyPersonalOp = useCallback(
    (op: PersonalOp) => {
      if (!hydratedRef.current) {
        pendingRef.current.dirty = true;
        pendingRef.current.personalOps.push(op);
      }
      commit((prev) => ({
        ...prev,
        personal: op(prev.personal),
      }));
    },
    [commit],
  );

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

  const personalById = useCallback((id: string) => prefs.personal[id], [prefs.personal]);

  const setTechniqueStatus = useCallback(
    (id: string, status: PracticeStatus | undefined) => {
      applyPersonalOp((prevMap) =>
        updatePersonalEntry(prevMap, id, (cur, now) => {
          const nextStatus = cur?.status === status ? undefined : status;
          return {
            ...(cur ?? {}),
            status: nextStatus,
            updatedAt: now,
          };
        }),
      );
    },
    [applyPersonalOp],
  );

  const setTechniqueNote = useCallback(
    (id: string, rawNote: string) => {
      const cleaned = rawNote.trim().slice(0, MAX_NOTE_LENGTH);
      applyPersonalOp((prevMap) =>
        updatePersonalEntry(prevMap, id, (cur, now) => ({
          ...(cur ?? {}),
          note: cleaned.length > 0 ? cleaned : undefined,
          updatedAt: now,
        })),
      );
    },
    [applyPersonalOp],
  );

  const addPersonalClip = useCallback(
    (id: string, clipInput: Omit<PersonalClip, 'id' | 'createdAt'>): PersonalClip => {
      const title = clipInput.title.trim().slice(0, MAX_CLIP_TITLE_LENGTH) || '내 참고 영상';
      const note = clipInput.note?.trim().slice(0, MAX_CLIP_NOTE_LENGTH);
      const startSec =
        Number.isFinite(clipInput.startSec) && clipInput.startSec >= 0
          ? Math.min(Math.floor(clipInput.startSec), MAX_START_SECONDS)
          : 0;
      const created: PersonalClip = {
        id: makeClipId(),
        videoId: clipInput.videoId.trim(),
        title,
        startSec,
        createdAt: Date.now(),
        ...(note ? { note } : {}),
      };

      applyPersonalOp((prevMap) =>
        updatePersonalEntry(prevMap, id, (cur, now) => {
          const existing = cur?.clips ?? [];
          return {
            ...(cur ?? {}),
            clips: [created, ...existing].slice(0, MAX_PERSONAL_CLIPS),
            updatedAt: now,
          };
        }),
      );

      return created;
    },
    [applyPersonalOp],
  );

  const removePersonalClip = useCallback(
    (id: string, clipId: string) => {
      applyPersonalOp((prevMap) =>
        updatePersonalEntry(prevMap, id, (cur, now) => {
          if (!cur?.clips) return cur;
          const remaining = cur.clips.filter((c) => c.id !== clipId);
          return {
            ...cur,
            clips: remaining.length > 0 ? remaining : undefined,
            updatedAt: now,
          };
        }),
      );
    },
    [applyPersonalOp],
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
      personal: prefs.personal,
      recordRecent,
      toggleBookmark,
      isBookmarked,
      updateVideoPrefs,
      clearRecent,
      personalById,
      setTechniqueStatus,
      setTechniqueNote,
      addPersonalClip,
      removePersonalClip,
      compareSlots,
      setCompareSlot,
      swapCompareSlots,
      clearCompareSlot,
    }),
    [
      loaded,
      prefs,
      recordRecent,
      toggleBookmark,
      isBookmarked,
      updateVideoPrefs,
      clearRecent,
      personalById,
      setTechniqueStatus,
      setTechniqueNote,
      addPersonalClip,
      removePersonalClip,
      compareSlots,
      setCompareSlot,
      swapCompareSlots,
      clearCompareSlot,
    ],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
