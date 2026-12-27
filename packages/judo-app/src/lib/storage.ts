import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAX_START_SECONDS, YOUTUBE_ID_RE } from './youtube-url';

export interface VideoPrefs {
  muted: boolean;
  halfSpeed: boolean;
  introSkip: boolean;
}

export type PracticeStatus = 'studying' | 'practicing' | 'ready';

export interface PersonalClip {
  id: string;
  videoId: string;
  title: string;
  startSec: number;
  note?: string;
  createdAt: number;
}

export interface TechniquePersonal {
  status?: PracticeStatus;
  note?: string;
  clips?: PersonalClip[];
  updatedAt: number;
}

export interface PersistedPrefs {
  recentIds: string[];
  bookmarkIds: string[];
  videoPrefs: VideoPrefs;
  personal?: Record<string, TechniquePersonal>;
}

export type UserPrefs = PersistedPrefs;
export type LoadedPrefs = Omit<PersistedPrefs, 'personal'> & {
  personal: Record<string, TechniquePersonal>;
};

export const STORAGE_KEY = 'judo-app:prefs:v1';
export const MAX_RECENT_IDS = 12;
export const MAX_PERSONAL_CLIPS = 12;
export const MAX_NOTE_LENGTH = 400;
export const MAX_CLIP_TITLE_LENGTH = 60;
export const MAX_CLIP_NOTE_LENGTH = 160;

const VALID_PRACTICE_STATUSES: ReadonlySet<string> = new Set<PracticeStatus>([
  'studying',
  'practicing',
  'ready',
]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

export const DEFAULT_VIDEO_PREFS: VideoPrefs = {
  muted: true,
  halfSpeed: false,
  introSkip: true,
};

export const DEFAULT_PREFS: LoadedPrefs = {
  recentIds: [],
  bookmarkIds: [],
  videoPrefs: DEFAULT_VIDEO_PREFS,
  personal: {},
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeClip(raw: unknown): PersonalClip | null {
  if (!isPlainRecord(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const videoId = typeof raw.videoId === 'string' ? raw.videoId.trim() : '';
  if (!id || !YOUTUBE_ID_RE.test(videoId)) return null;

  const title =
    typeof raw.title === 'string' ? raw.title.trim().slice(0, MAX_CLIP_TITLE_LENGTH) : '';
  const startSec =
    typeof raw.startSec === 'number' && Number.isFinite(raw.startSec) && raw.startSec >= 0
      ? Math.min(Math.floor(raw.startSec), MAX_START_SECONDS)
      : 0;
  const note =
    typeof raw.note === 'string' ? raw.note.trim().slice(0, MAX_CLIP_NOTE_LENGTH) : '';
  const createdAt =
    typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) && raw.createdAt >= 0
      ? Math.floor(raw.createdAt)
      : 0;

  const clip: PersonalClip = { id, videoId, title, startSec, createdAt };
  if (note) clip.note = note;
  return clip;
}

/**
 * 저장소의 `personal` 맵을 검증·정규화한다.
 * 구버전/손상 데이터는 안전하게 무시하고, 비어 있는 기술 항목(상태·메모·클립 모두 없음)은 제외한다.
 */
export function sanitizePersonalMap(raw: unknown): Record<string, TechniquePersonal> {
  if (!isPlainRecord(raw)) return {};

  const out: Record<string, TechniquePersonal> = {};
  for (const [techId, value] of Object.entries(raw)) {
    const key = techId.trim();
    if (!key || FORBIDDEN_KEYS.has(key) || !isPlainRecord(value)) continue;

    const status =
      typeof value.status === 'string' && VALID_PRACTICE_STATUSES.has(value.status)
        ? (value.status as PracticeStatus)
        : undefined;

    const noteRaw =
      typeof value.note === 'string' ? value.note.trim().slice(0, MAX_NOTE_LENGTH) : '';
    const note = noteRaw.length > 0 ? noteRaw : undefined;

    let clips: PersonalClip[] | undefined;
    if (Array.isArray(value.clips)) {
      const seenClipIds = new Set<string>();
      const validClips: PersonalClip[] = [];
      for (const item of value.clips) {
        if (validClips.length >= MAX_PERSONAL_CLIPS) break;
        const clip = sanitizeClip(item);
        if (!clip || seenClipIds.has(clip.id)) continue;
        seenClipIds.add(clip.id);
        validClips.push(clip);
      }
      if (validClips.length > 0) clips = validClips;
    }

    if (status === undefined && note === undefined && clips === undefined) continue;

    const updatedAt =
      typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) && value.updatedAt >= 0
        ? Math.floor(value.updatedAt)
        : 0;

    const entry: TechniquePersonal = { updatedAt };
    if (status !== undefined) entry.status = status;
    if (note !== undefined) entry.note = note;
    if (clips !== undefined) entry.clips = clips;
    out[key] = entry;
  }

  return out;
}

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
      personal: sanitizePersonalMap(parsed.personal),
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
