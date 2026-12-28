import { useCallback, useMemo } from 'react';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { byId, groupOf } from '@/data/techniques';
import { usePreferences, useNowPlaying, type NowPlayingSession } from '@/context/PreferencesContext';
import { formatResumeTime, playlistNeighbors } from '@/lib/playlists';
import { groupTint, useThemeColors } from '@/theme/colors';

export type MiniPlayerTechnique = NonNullable<ReturnType<typeof byId>>;

export interface MiniPlayerModel {
  session: NowPlayingSession;
  technique: MiniPlayerTechnique;
  /** 연결 세트 안에서 볼 때 다음 기술 (마지막이거나 세트 밖이면 undefined) */
  nextTechnique: MiniPlayerTechnique | undefined;
  /** `이어보기 · 0:19` 또는 `세트 이름 · 2/5 · 0:19` */
  subtitle: string;
  /** 썸네일이 없을 때 한자 칸 색 */
  tint: { fg: string; bg: string };
  open: () => void;
  openNext: () => void;
  dismiss: () => void;
}

/**
 * 미니 플레이어의 세션 · 부제 · 큐 · 열기/다음/닫기 동작.
 * 떠 있는 미니 플레이어 막대(MiniPlayerBar)가 쓰고, 줄 모양은 MiniPlayerRow가 그린다.
 * 상태는 모두 컨텍스트에 있고, 여기서는 그 값으로 그릴 것만 만든다.
 *
 * `sessionOverride`를 주면 그 세션으로 그린다 (떠 있는 막대가 나가는 동안 마지막 세션을 붙잡아 둘 때).
 */
export function useMiniPlayer(sessionOverride?: NowPlayingSession | null): MiniPlayerModel | null {
  const colors = useThemeColors();
  const { playlistById } = usePreferences();
  const { nowPlaying, dismissNowPlaying } = useNowPlaying();
  const session = sessionOverride === undefined ? nowPlaying : sessionOverride;

  const technique = session ? byId(session.techniqueId) : undefined;
  const playlist = session?.playlistId ? playlistById(session.playlistId) : undefined;
  const queue = playlistNeighbors(playlist, technique?.id ?? '');
  const inPlaylist = playlist !== undefined && technique !== undefined && queue.index >= 0;
  const nextTechnique = inPlaylist && queue.nextId ? byId(queue.nextId) : undefined;

  const positionSec = session?.positionSec ?? 0;
  const resumeSec = Math.floor(positionSec);
  const techniqueId = technique?.id;
  const playlistId = inPlaylist ? playlist.id : undefined;
  const nextId = nextTechnique?.id;

  const open = useCallback(() => {
    if (!techniqueId) return;
    router.push({
      pathname: '/player/[id]',
      params: {
        id: techniqueId,
        resumeSec: String(resumeSec),
        ...(playlistId ? { playlistId } : {}),
      },
    });
  }, [techniqueId, resumeSec, playlistId]);

  const openNext = useCallback(() => {
    if (!nextId || !playlistId) return;
    void Haptics.selectionAsync();
    router.push({ pathname: '/player/[id]', params: { id: nextId, playlistId } });
  }, [nextId, playlistId]);

  const dismiss = useCallback(() => {
    void Haptics.selectionAsync();
    dismissNowPlaying();
  }, [dismissNowPlaying]);

  return useMemo(() => {
    if (!session || !technique) return null;
    const time = positionSec >= 1 ? formatResumeTime(positionSec) : null;
    const subtitle = inPlaylist
      ? `${playlist.name} · ${queue.index + 1}/${playlist.techniqueIds.length}${time ? ` · ${time}` : ''}`
      : time
        ? `이어보기 · ${time}`
        : '이어보기';
    return {
      session,
      technique,
      nextTechnique,
      subtitle,
      tint: groupTint(colors, groupOf(technique.category)),
      open,
      openNext,
      dismiss,
    };
  }, [
    session,
    technique,
    nextTechnique,
    positionSec,
    inPlaylist,
    playlist,
    queue.index,
    colors,
    open,
    openNext,
    dismiss,
  ]);
}
