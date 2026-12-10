/**
 * YouTube IFrame Player API 로더와 영상 설정. judo 사전 앱(packages/judo)의
 * `lib/youtube.ts`·`lib/youtube-player.ts`·`lib/preferences.ts`를 합쳐 옮겼다.
 *
 * postMessage를 직접 다루는 대신 공식 JS API(YT.Player)를 써야 준비 상태(onReady)를
 * 확실히 알 수 있어 음소거·탐색(seekTo)·반복재생 같은 제어가 안정적으로 먹힌다.
 */

// 인사·그립 등 준비 동작 구간을 대략적으로 건너뛰기 위한 공통 시작 지점(초). judo 사전 앱과 같은 값.
// 7라운드 실측: 강도관×IJF 영상은 앞 약 4초가 시리즈 제목 화면이라 2초로는 다 못 건너뛴다(HANDOFF 10장 질문).
export const INTRO_SKIP_SECONDS = 2;

/**
 * 영상별 인트로 끝 시점(초). 사람이 영상을 확인해 채운다. 비어 있으면 공통값(`INTRO_SKIP_SECONDS`).
 * 영상을 보고 짐작해 채우지 않는다. 지금은 하나도 없다.
 */
export const INTRO_END_BY_VIDEO: Readonly<Record<string, number>> = {};

/** 인트로 건너뛰기를 켰을 때 시작·반복 지점 */
export function introSkipFor(videoId: string): number {
  return INTRO_END_BY_VIDEO[videoId] ?? INTRO_SKIP_SECONDS;
}

/**
 * 재생이 시작된(PLAYING) 뒤 정지 화면 덮개를 걷어 내기까지(ms). controls=0이어도 YouTube는 시작 직후 제목·채널 바와
 * 가운데 일시정지 표시, 공유·채널 단추를 띄운다. 헤드리스 Chrome 실측(7라운드, 밭다리후리기·업어치기)에서 3.75초에도
 * 남아 있고 4.0초에는 사라졌다. 여유를 둬 4.5초.
 */
export const REVEAL_AFTER_PLAYING_MS = 4500;

export const YOUTUBE_NOCOOKIE_HOST = 'https://www.youtube-nocookie.com';

/**
 * 재생 전 자리에 까는 정지 화면. `mqdefault`는 320×180(정확히 16:9)이라 영상 상자에 잘림 없이 맞고,
 * 한 장 6KB 안팎이다. 오프라인이면 못 불러오므로 화면은 실패 시 차분한 자리 표시로 바꾼다.
 */
export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

/**
 * IFrame API에 넘길 playerVars. iOS Safari에서 소리 없는 자동 재생이 되려면 `mute=1`과 `playsinline=1`이
 * 둘 다 있어야 한다(없으면 전체 화면으로 튀거나 재생이 막힌다). 사용자가 직접 누른 재생은 소리 설정을 따른다.
 */
export function playerVarsFor(options: { auto: boolean; muted: boolean; start: number; origin: string }) {
  return {
    autoplay: 1,
    mute: options.auto || options.muted ? 1 : 0,
    playsinline: 1,
    controls: 0,
    disablekb: 1,
    fs: 0,
    rel: 0,
    iv_load_policy: 3,
    start: options.start,
    origin: options.origin,
  };
}

let apiPromise: Promise<typeof YT> | null = null;

export function loadYouTubeIframeApi(): Promise<typeof YT> {
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }

    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      resolve(window.YT);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      // 오프라인(지하철)에서는 스크립트가 안 온다. 그때 다시 누르면 새로 시도하도록 약속을 비운다.
      script.onerror = () => {
        apiPromise = null;
        script.remove();
        reject(new Error('YouTube API를 불러오지 못했어요'));
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/**
 * localStorage에 저장하는 불리언 설정. judo 사전 앱과 **같은 키**를 쓴다.
 * 두 앱이 같은 출처(GitHub Pages)에 있어서, 사전 앱에서 켜 둔 설정이 그대로 이어진다.
 */
function createBooleanPreference(key: string, defaultValue: boolean) {
  return {
    get(): boolean {
      try {
        const stored = localStorage.getItem(key);
        return stored === null ? defaultValue : stored === 'true';
      } catch {
        return defaultValue;
      }
    },
    set(value: boolean) {
      try {
        localStorage.setItem(key, String(value));
      } catch {
        // no-op
      }
    },
  };
}

// 기본값은 무음. 지하철에서 쓰는 앱이다. 자동 재생은 이 값과 상관없이 늘 무음으로 시작하고(브라우저 정책),
// 이 값은 「눌러서 재생」할 때만 쓴다.
export const mutePreference = createBooleanPreference('judo:video-muted', true);

// 준비 동작 구간을 건너뛸지. 기본값은 켜짐.
export const introSkipPreference = createBooleanPreference('judo:intro-skip-enabled', true);
