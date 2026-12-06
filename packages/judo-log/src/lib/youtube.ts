/**
 * YouTube IFrame Player API 로더와 영상 설정. judo 사전 앱(packages/judo)의
 * `lib/youtube.ts`·`lib/youtube-player.ts`·`lib/preferences.ts`를 합쳐 옮겼다.
 *
 * postMessage를 직접 다루는 대신 공식 JS API(YT.Player)를 써야 준비 상태(onReady)를
 * 확실히 알 수 있어 음소거·탐색(seekTo)·반복재생 같은 제어가 안정적으로 먹힌다.
 */

// 인사·그립 등 준비 동작 구간을 대략적으로 건너뛰기 위한 공통 시작 지점(초).
export const INTRO_SKIP_SECONDS = 2;

export const YOUTUBE_NOCOOKIE_HOST = 'https://www.youtube-nocookie.com';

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

// 기본값은 무음. 지하철에서 쓰는 앱이고, 한 번 소리를 켜면 다음 영상부터 이어서 켜진다.
export const mutePreference = createBooleanPreference('judo:video-muted', true);

// 준비 동작 구간을 건너뛸지. 기본값은 켜짐.
export const introSkipPreference = createBooleanPreference('judo:intro-skip-enabled', true);
