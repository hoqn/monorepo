import AsyncStorage from '@react-native-async-storage/async-storage';

export interface VideoPrefs {
  muted: boolean;
  halfSpeed: boolean;
  introSkip: boolean;
}

export interface PersistedPrefs {
  recentIds: string[];
  bookmarkIds: string[];
  videoPrefs: VideoPrefs;
}

export const STORAGE_KEY = 'judo-app:prefs:v1';
export const MAX_RECENT_IDS = 12;

export const DEFAULT_VIDEO_PREFS: VideoPrefs = {
  muted: true,
  halfSpeed: false,
  introSkip: true,
};

export const DEFAULT_PREFS: PersistedPrefs = {
  recentIds: [],
  bookmarkIds: [],
  videoPrefs: DEFAULT_VIDEO_PREFS,
};

export async function loadPrefs(): Promise<PersistedPrefs> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    return {
      recentIds: Array.isArray(parsed.recentIds)
        ? parsed.recentIds.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT_IDS)
        : [],
      bookmarkIds: Array.isArray(parsed.bookmarkIds)
        ? parsed.bookmarkIds.filter((x): x is string => typeof x === 'string')
        : [],
      videoPrefs: {
        muted: typeof parsed.videoPrefs?.muted === 'boolean' ? parsed.videoPrefs.muted : DEFAULT_VIDEO_PREFS.muted,
        halfSpeed:
          typeof parsed.videoPrefs?.halfSpeed === 'boolean' ? parsed.videoPrefs.halfSpeed : DEFAULT_VIDEO_PREFS.halfSpeed,
        introSkip:
          typeof parsed.videoPrefs?.introSkip === 'boolean' ? parsed.videoPrefs.introSkip : DEFAULT_VIDEO_PREFS.introSkip,
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function savePrefs(prefs: PersistedPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 저장 실패는 사용자 탐색을 막지 않는다.
  }
}
