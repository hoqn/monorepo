/**
 * YouTube IFrame Player API 중 이 앱이 쓰는 부분만의 타입.
 * @types/youtube를 의존성으로 들이는 대신 필요한 만큼만 적었다.
 */
declare namespace YT {
  enum PlayerState {
    UNSTARTED = -1,
    ENDED = 0,
    PLAYING = 1,
    PAUSED = 2,
    BUFFERING = 3,
    CUED = 5,
  }

  interface PlayerEvent {
    target: Player;
  }

  interface OnStateChangeEvent extends PlayerEvent {
    data: number;
  }

  interface PlayerOptions {
    videoId?: string;
    host?: string;
    width?: string | number;
    height?: string | number;
    playerVars?: Record<string, string | number>;
    events?: {
      onReady?: (event: PlayerEvent) => void;
      onStateChange?: (event: OnStateChangeEvent) => void;
      onError?: (event: PlayerEvent & { data: number }) => void;
      onAutoplayBlocked?: (event: PlayerEvent) => void;
    };
  }

  class Player {
    constructor(element: HTMLElement | string, options: PlayerOptions);
    playVideo(): void;
    pauseVideo(): void;
    mute(): void;
    unMute(): void;
    seekTo(seconds: number, allowSeekAhead: boolean): void;
    getPlayerState(): number;
    /** 지금 재생 위치(초). 멈춘 채 seekTo한 직후에는 옛 값일 수 있다 */
    getCurrentTime(): number;
    /** 영상 길이(초). 메타데이터가 오기 전에는 0일 수 있다(영상 막대, 스펙 9-2-1) */
    getDuration(): number;
    /** 재생 속도. 0.25·0.5·1·1.5·2 등 영상이 지원하는 값 */
    setPlaybackRate(rate: number): void;
    getPlaybackRate(): number;
    getIframe(): HTMLIFrameElement;
    destroy(): void;
  }
}

interface Window {
  onYouTubeIframeAPIReady?: () => void;
  YT: typeof YT;
}

interface Window {
  /** 개발 서버 화면 확인용 시험 장면·단계(`VideoPlayer`가 DEV에서만 읽는다) */
  __JUDO_TEST_SCENES__?: Record<string, import('./lib/youtube').VideoMark[]>;
  /** 개발 서버 화면 확인용: 헷갈리는 기술 시트가 차이 문장을 비운 것처럼 보인다(`CompareSheet`가 DEV에서만 읽는다) */
  __JUDO_TEST_NO_DIFFERENCES__?: boolean;
}
