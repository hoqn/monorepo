export interface ParsedYoutubeUrl {
  videoId: string;
  startSec: number;
}

export const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
export const MAX_START_SECONDS = 86400;

const ALLOWED_HOSTS = new Set([
  'youtu.be',
  'youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
]);

function clampSeconds(sec: number): number | null {
  if (!Number.isFinite(sec) || sec < 0) return null;
  return Math.min(Math.floor(sec), MAX_START_SECONDS);
}

/**
 * 시작 시각 문자열을 정수 초(0..86400)로 변환한다.
 * 지원 형식: "45", "45s", "1:23", "1:02:03", "1h2m3s", "2m15s", "83s".
 */
export function parseStartTimeInput(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;

  // 1) 순수 숫자 또는 "45s" / "83.5s"
  if (/^\d+(?:\.\d+)?s?$/i.test(s)) {
    const value = Number(s.replace(/s$/i, ''));
    return clampSeconds(value);
  }

  // 2) mm:ss 또는 hh:mm:ss
  const colonMatch = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(s);
  if (colonMatch) {
    if (colonMatch[3] !== undefined) {
      const h = Number(colonMatch[1]);
      const m = Number(colonMatch[2]);
      const sec = Number(colonMatch[3]);
      if (m >= 60 || sec >= 60) return null;
      return clampSeconds(h * 3600 + m * 60 + sec);
    }
    const m = Number(colonMatch[1]);
    const sec = Number(colonMatch[2]);
    if (sec >= 60) return null;
    return clampSeconds(m * 60 + sec);
  }

  // 3) YouTube 1h2m3s / 2m15s / 1h 형식 (최소 한 단위 필수)
  const hmsMatch = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(s);
  if (hmsMatch && (hmsMatch[1] !== undefined || hmsMatch[2] !== undefined || hmsMatch[3] !== undefined)) {
    const h = hmsMatch[1] !== undefined ? Number(hmsMatch[1]) : 0;
    const m = hmsMatch[2] !== undefined ? Number(hmsMatch[2]) : 0;
    const sec = hmsMatch[3] !== undefined ? Number(hmsMatch[3]) : 0;
    return clampSeconds(h * 3600 + m * 60 + sec);
  }

  return null;
}

function extractTimeParam(url: URL): number {
  const fromQuery = url.searchParams.get('t') ?? url.searchParams.get('start');
  if (fromQuery !== null) {
    return parseStartTimeInput(fromQuery) ?? 0;
  }

  const hash = url.hash.replace(/^#/, '').trim();
  if (!hash) return 0;

  const hashParams = new URLSearchParams(hash);
  const fromHash = hashParams.get('t') ?? hashParams.get('start');
  if (fromHash !== null) {
    return parseStartTimeInput(fromHash) ?? 0;
  }

  const inlineMatch = /(?:^|[&?])(?:t|start)=([^&]+)/i.exec(hash);
  if (inlineMatch?.[1]) {
    return parseStartTimeInput(inlineMatch[1]) ?? 0;
  }
  return 0;
}

/**
 * YouTube URL 또는 11자리 영상 ID에서 `{ videoId, startSec }`를 추출한다.
 * 허용 호스트 외 URL이나 유효하지 않은 ID는 null을 반환한다.
 */
export function parseYoutubeUrl(raw: string): ParsedYoutubeUrl | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return { videoId: trimmed, startSec: 0 };
  }

  // http(s) 외 스킴(javascript:, ftp: 등) 차단
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!ALLOWED_HOSTS.has(host)) return null;

  const segments = url.pathname.split('/').filter(Boolean);
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    videoId = segments[0] ?? null;
  } else if (segments[0] === 'watch') {
    videoId = url.searchParams.get('v');
  } else if (
    segments[0] === 'shorts' ||
    segments[0] === 'live' ||
    segments[0] === 'embed' ||
    segments[0] === 'v'
  ) {
    videoId = segments[1] ?? null;
  }

  if (!videoId || !YOUTUBE_ID_RE.test(videoId)) return null;

  return {
    videoId,
    startSec: extractTimeParam(url),
  };
}
