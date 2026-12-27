import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_PREFS,
  MAX_RECENT_IDS,
  loadPrefs,
  savePrefs,
  type PersistedPrefs,
  type VideoPrefs,
} from '@/lib/storage';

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
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState<PersistedPrefs>(DEFAULT_PREFS);
  const [compareSlots, setCompareSlots] = useState<{ a?: string; b?: string }>({});
  const prefsRef = useRef<PersistedPrefs>(DEFAULT_PREFS);
  const hydratedRef = useRef(false);
  const pendingRef = useRef<{
    dirty: boolean;
    clearedRecent: boolean;
    addedRecent: string[];
    toggledBookmarks: Map<string, boolean>;
    videoPrefsPatch: Partial<VideoPrefs>;
  }>({
    dirty: false,
    clearedRecent: false,
    addedRecent: [],
    toggledBookmarks: new Map(),
    videoPrefsPatch: {},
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

      const merged: PersistedPrefs = {
        recentIds: mergedRecent,
        bookmarkIds: mergedBookmarks,
        videoPrefs: { ...stored.videoPrefs, ...pending.videoPrefsPatch },
      };

      pendingRef.current = {
        dirty: false,
        clearedRecent: false,
        addedRecent: [],
        toggledBookmarks: new Map(),
        videoPrefsPatch: {},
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

  const commit = useCallback((updater: (prev: PersistedPrefs) => PersistedPrefs) => {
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
    ],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
