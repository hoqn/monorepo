import AsyncStorage from '@react-native-async-storage/async-storage';
import { sanitizeTechniqueNotes, type TechniqueNote } from '@/lib/technique-notes';
import { sanitizeTrainingLogs, type TrainingLog } from '@/lib/training-logs';

export interface VideoPrefs {
  muted: boolean;
  halfSpeed: boolean;
  introSkip: boolean;
}

/** 「연결 세트」: 사용자가 직접 묶은 기술 순서 (예: 안다리후리기 → 업어치기 → 곁누르기) */
export interface ComboPlaylist {
  id: string;
  name: string;
  techniqueIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PersistedPrefs {
  recentIds: string[];
  bookmarkIds: string[];
  videoPrefs: VideoPrefs;
  playlists: ComboPlaylist[];
  /** 도장 기록 (날짜 키 'YYYY-MM-DD'). 이전 JSON에 없으면 {} */
  trainingLogs: Record<string, TrainingLog>;
  /** 기술별 내 메모 (기술 id 키). 이전 JSON에 없으면 {} */
  techniqueNotes: Record<string, TechniqueNote>;
}

export type UserPrefs = PersistedPrefs;
export type LoadedPrefs = PersistedPrefs;

export const STORAGE_KEY = 'judo-app:prefs:v1';
export const MAX_RECENT_IDS = 12;
export const MAX_PLAYLISTS = 12;
export const MAX_PLAYLIST_ITEMS = 12;
export const MAX_PLAYLIST_NAME_LENGTH = 30;
export const DEFAULT_PLAYLIST_NAME = '내 연결 세트';

export const DEFAULT_VIDEO_PREFS: VideoPrefs = {
  muted: true,
  halfSpeed: false,
  introSkip: true,
};

export const DEFAULT_PREFS: LoadedPrefs = {
  recentIds: [],
  bookmarkIds: [],
  videoPrefs: DEFAULT_VIDEO_PREFS,
  playlists: [],
  trainingLogs: {},
  techniqueNotes: {},
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** 세트 이름을 다듬는다: 앞뒤 공백·연속 공백 정리, 최대 길이 제한, 비면 기본 이름. */
export function normalizePlaylistName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PLAYLIST_NAME;
  const trimmed = Array.from(raw.replace(/\s+/g, ' ').trim())
    .slice(0, MAX_PLAYLIST_NAME_LENGTH)
    .join('')
    .trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_PLAYLIST_NAME;
}

/** 기술 id 목록: 비어 있지 않은 문자열만, 중복 제거, 최대 MAX_PLAYLIST_ITEMS개. */
export function sanitizePlaylistTechniqueIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= MAX_PLAYLIST_ITEMS) break;
  }
  return out;
}

function sanitizeTimestamp(raw: unknown, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : fallback;
}

/**
 * 저장된 연결 세트 배열을 검증한다. 손상된 항목은 버리고, 세트 id 중복은 앞의 것만 남기며,
 * 최대 MAX_PLAYLISTS개까지만 읽는다. `playlists` 키가 없는 이전 JSON은 빈 배열이 된다.
 */
export function sanitizePlaylists(raw: unknown): ComboPlaylist[] {
  if (!Array.isArray(raw)) return [];
  const out: ComboPlaylist[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!isPlainRecord(item)) continue;
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const createdAt = sanitizeTimestamp(item.createdAt, 0);
    out.push({
      id,
      name: normalizePlaylistName(item.name),
      techniqueIds: sanitizePlaylistTechniqueIds(item.techniqueIds),
      createdAt,
      updatedAt: sanitizeTimestamp(item.updatedAt, createdAt),
    });
    if (out.length >= MAX_PLAYLISTS) break;
  }
  return out;
}

/**
 * 저장된 JSON을 읽는다. 이전 버전이 남긴 필드(예: v2의 `personal`)는 읽지 않고 무시하며,
 * 다음 저장 시 자연스럽게 사라진다.
 */
export async function loadPrefs(): Promise<LoadedPrefs> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    if (!isPlainRecord(parsed)) return DEFAULT_PREFS;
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
      playlists: sanitizePlaylists(parsed.playlists),
      trainingLogs: sanitizeTrainingLogs(parsed.trainingLogs),
      techniqueNotes: sanitizeTechniqueNotes(parsed.techniqueNotes),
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
