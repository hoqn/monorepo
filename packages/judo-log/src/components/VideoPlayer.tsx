import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { VStack } from '@astryxdesign/core/VStack';
import {
  INTRO_SKIP_SECONDS,
  YOUTUBE_NOCOOKIE_HOST,
  introSkipPreference,
  loadYouTubeIframeApi,
  mutePreference,
  playerVarsFor,
  youtubeThumbnailUrl,
} from '../lib/youtube';
import { PlayIcon, SpeakerOffIcon, SpeakerOnIcon } from './MediaIcons';

interface VideoPlayerProps {
  videoId: string;
  /** 영상이 무엇인지. 재생 버튼과 iframe의 접근성 이름에 쓴다. */
  title: string;
  /**
   * 화면에 들어오면 소리 없이 바로 재생한다(기획서 「새 기능 5」 2026-12-06 결정, 톱니 시트에서 끔).
   * false면 정지 화면 위 「재생」을 눌러야 재생한다.
   */
  autoplay?: boolean;
}

const YT_ENDED = 0;
const YT_PLAYING = 1;

/**
 * 크기 규칙(4라운드 제보 「유튜브 프레임이 이상함」 수정).
 *
 * 바깥은 Astryx `AspectRatio`(aspect-ratio 16/9, 폭 100%)다. 그 안쪽 자식 칸은 Astryx가 absolute·100%로 채운다.
 * 정지 화면·플레이어·덮개는 모두 그 칸을 같이 쓰도록 `inset: 0`으로 겹친다.
 *
 * 전에는 플레이어 자리(div)에 높이가 없어서, IFrame API가 만든 iframe의 `height="100%"`가 기준을 잃고
 * 브라우저 기본값 150px로 떨어졌다. 그래서 iframe이 위에 납작하게 붙고(약 2.75:1), 유튜브가 영상을 좌우
 * 검은 띠로 줄이고, 아래에 빈 칸이 남았다. 지금은 iframe에도 직접 absolute·100%를 걸어 칸을 그대로 채운다.
 * 칸 밖으로는 `overflow: hidden`으로 잘라, iOS Safari가 iframe을 내용 폭으로 늘려도 페이지가 넓어지지 않는다.
 * 검증: `scripts/ui-check.mjs`(폭 320·375·768·1280에서 재생 전후 iframe 높이 = 폭 × 9/16, 가로 넘침 없음).
 */
const LAYER: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const STAGE: CSSProperties = { ...LAYER, overflow: 'hidden', borderRadius: 'var(--radius-md)' };
const POSTER_IMAGE: CSSProperties = { ...LAYER, objectFit: 'cover', display: 'block' };
const IFRAME_STYLE: Partial<CSSStyleDeclaration> = {
  position: 'absolute',
  inset: '0',
  width: '100%',
  height: '100%',
  maxWidth: '100%',
  border: '0',
  display: 'block',
};
/** 재생 중 영상 위를 덮는 투명 버튼. 누르면 소리를 켜고 끈다. */
const COVER: CSSProperties = {
  ...LAYER,
  margin: 0,
  padding: 'var(--spacing-3)',
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  display: 'flex',
  // 아래 오른쪽: 위 양쪽은 강도관·IJF 로고, 아래 왼쪽은 영상 제목 자막이 있는 자리다.
  alignItems: 'flex-end',
  justifyContent: 'flex-end',
  WebkitTapHighlightColor: 'transparent',
};

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * YouTube 영상. judo 사전 앱의 `VideoEmbed`를 옮겼다(설계 9-7 커스텀 목록).
 *
 * - 자동 재생(기본): 화면에 들어오면 **소리 없이** 재생한다. 인트로 건너뛰기 지점에서 시작해 끝나면 다시
 *   그 지점으로 돌아가 핵심 구간을 반복한다. 영상을 누르면 소리가 켜진다. 화면 밖으로 나가면 멈추고 돌아오면 이어 간다.
 * - 재생 전과 불러오는 동안에는 YouTube 정지 화면(`mqdefault`)을 깐다. 오프라인이면 깨진 그림 대신 차분한 자리 표시.
 * - iOS 저전력 모드처럼 무음 자동 재생까지 막히면 정지 화면 위 「재생」 버튼으로 돌아간다.
 *
 * YT.Player가 DOM 노드를 iframe으로 바꿔 끼우므로 div가 필요하다. 그래서 화면 파일(`screens/`)이
 * 아니라 `components/`에 격리했다(설계 가정 A3).
 */
export default function VideoPlayer({ videoId, title, autoplay = true }: VideoPlayerProps) {
  const [isRequested, setIsRequested] = useState(() => autoplay && isOnline());
  /** 사용자가 직접 「재생」을 눌렀는지. 눌렀으면 소리 설정을 따르고, 자동이면 늘 무음으로 시작한다. */
  const [isManual, setIsManual] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [online, setOnline] = useState(isOnline);
  const [attempt, setAttempt] = useState(0);
  const [muted, setMuted] = useState(true);
  const [introSkip, setIntroSkip] = useState(() => introSkipPreference.get());
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YT.Player | null>(null);

  // 다른 기술로 옮겨 가면 처음 상태로 돌린다.
  useEffect(() => {
    setIsRequested(autoplay && isOnline());
    setIsManual(false);
    setIsPlaying(false);
    setHasError(false);
    setPosterFailed(false);
    // autoplay는 기술을 열 때의 값만 따른다. 보는 도중 설정을 바꿔도 지금 영상은 그대로 둔다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // 지하철에서 연결이 끊겼다 돌아오면 정지 화면과 자동 재생을 다시 시도한다.
  useEffect(() => {
    const up = () => {
      setOnline(true);
      setPosterFailed(false);
      if (autoplay) setIsRequested(true);
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, [autoplay]);

  useEffect(() => {
    if (!isRequested) return undefined;
    let cancelled = false;
    let player: YT.Player | null = null;
    let observer: IntersectionObserver | null = null;
    /** 화면 밖이라 우리가 멈췄는지. 돌아오면 이것만 다시 튼다(사용자가 멈춘 건 건드리지 않는다). */
    let pausedByScroll = false;
    const container = containerRef.current;
    const startMuted = !isManual || mutePreference.get();

    loadYouTubeIframeApi()
      .then((api) => {
        if (cancelled || container === null) return;
        const startSeconds = introSkipPreference.get() ? INTRO_SKIP_SECONDS : 0;

        // YT.Player는 넘겨받은 노드를 iframe으로 "교체"한다. React가 관리하는 노드를 넘기면
        // 언마운트 때 React가 이미 사라진 노드를 지우려다 NotFoundError를 낸다.
        const host = document.createElement('div');
        Object.assign(host.style, IFRAME_STYLE);
        container.appendChild(host);

        player = new api.Player(host, {
          videoId,
          host: YOUTUBE_NOCOOKIE_HOST,
          width: '100%',
          height: '100%',
          playerVars: playerVarsFor({
            auto: !isManual,
            muted: startMuted,
            start: startSeconds,
            origin: window.location.origin,
          }),
          events: {
            onReady: (event) => {
              // API가 붙인 width/height 속성과 상관없이 칸을 꽉 채운다.
              const iframe = event.target.getIframe();
              Object.assign(iframe.style, IFRAME_STYLE);
              iframe.title = title;
              if (startMuted) event.target.mute();
              else event.target.unMute();
              setMuted(startMuted);
              if (startSeconds > 0) event.target.seekTo(startSeconds, true);
              event.target.playVideo();
              observer = new IntersectionObserver(
                ([entry]) => {
                  if (entry === undefined) return;
                  if (!entry.isIntersecting && event.target.getPlayerState() === YT_PLAYING) {
                    pausedByScroll = true;
                    event.target.pauseVideo();
                  } else if (entry.isIntersecting && pausedByScroll) {
                    pausedByScroll = false;
                    event.target.playVideo();
                  }
                },
                { threshold: 0.25 },
              );
              observer.observe(container);
            },
            onStateChange: (event) => {
              if (event.data === YT_PLAYING) setIsPlaying(true);
              // 반복재생: 끝나면 인트로 건너뛰기 지점으로 돌아가 핵심 구간을 다시 튼다.
              if (event.data === YT_ENDED) {
                event.target.seekTo(introSkipPreference.get() ? INTRO_SKIP_SECONDS : 0, true);
                event.target.playVideo();
              }
            },
            onError: () => setHasError(true),
            onAutoplayBlocked: (event) => {
              if (!event.target.getIframe().isConnected) return;
              if (isManual) {
                // 소리 켠 채로 눌렀는데 막히면 무음으로라도 튼다.
                event.target.mute();
                event.target.playVideo();
                setMuted(true);
              } else {
                // 무음 자동 재생까지 막혔다(iOS 저전력 모드 등). 정지 화면 위 「재생」으로 돌아간다.
                setIsRequested(false);
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) setHasError(true);
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      try {
        player?.destroy();
      } catch {
        // 이미 DOM에서 사라진 뒤라면 destroy가 실패할 수 있다. 정리 중이라 무시한다.
      }
      if (container !== null) container.replaceChildren();
      playerRef.current = null;
      setIsPlaying(false);
    };
  }, [isRequested, isManual, videoId, attempt, title]);

  const setSound = (on: boolean) => {
    setMuted(!on);
    mutePreference.set(!on);
    if (on) {
      playerRef.current?.unMute();
      playerRef.current?.playVideo();
    } else {
      playerRef.current?.mute();
    }
  };

  const toggleIntroSkip = (next: boolean) => {
    setIntroSkip(next);
    introSkipPreference.set(next);
    playerRef.current?.seekTo(next ? INTRO_SKIP_SECONDS : 0, true);
  };

  const play = () => {
    setHasError(false);
    setIsManual(true);
    setIsRequested(true);
    setAttempt((n) => n + 1);
  };

  const showPoster = !isPlaying;
  const canPlay = online || isRequested;

  return (
    <VStack gap={2}>
      <AspectRatio ratio={16 / 9}>
        <div style={STAGE} data-video-stage="">
          {/* 플레이어 자리. iframe이 여기 들어온다. */}
          <div ref={containerRef} style={LAYER} />

          {hasError ? (
            <Card variant="muted" padding={0} height="100%" style={LAYER}>
              <Center height="100%">
                <EmptyState
                  isCompact
                  title="영상을 불러오지 못했어요"
                  description="연결되면 다시 눌러 주세요"
                  actions={<Button label="다시 시도" size="lg" onClick={play} />}
                />
              </Center>
            </Card>
          ) : showPoster ? (
            <div style={LAYER}>
              {posterFailed || !online ? (
                <Card variant="muted" padding={0} height="100%" style={LAYER}>
                  <Center height="100%">
                    <VStack gap={1} hAlign="center">
                      <Text color="secondary">{title}</Text>
                      <Text type="supporting">연결되면 영상이 나와요</Text>
                    </VStack>
                  </Center>
                </Card>
              ) : (
                <img
                  src={youtubeThumbnailUrl(videoId)}
                  alt=""
                  style={POSTER_IMAGE}
                  onError={() => setPosterFailed(true)}
                />
              )}
              {!isRequested && canPlay ? (
                <Center height="100%" style={LAYER}>
                  <Button
                    label={`재생 · ${title}`}
                    variant="primary"
                    size="lg"
                    icon={<Icon icon={PlayIcon} />}
                    onClick={play}
                  >
                    재생
                  </Button>
                </Center>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              style={COVER}
              aria-label={muted ? `소리 켜기 · ${title}` : `소리 끄기 · ${title}`}
              onClick={() => setSound(muted)}
            >
              {muted ? <Token label="눌러서 소리 켜기" icon={<Icon icon={SpeakerOffIcon} />} /> : null}
            </button>
          )}
        </div>
      </AspectRatio>
      <HStack gap={2} hAlign="end" wrap="wrap">
        {/*
          늘 켜 두는 설정이라 accent 채움(칩 선택 규칙) 대신 secondary + 체크로 가볍게 둔다(6라운드).
          옆의 「소리」도 같은 꼴로 맞췄다(상태는 아이콘이 말한다).
          채움이면 상세에서 가장 진한 덩어리가 된다. 상태는 aria-pressed로 읽힌다.
        */}
        <Button
          label="인트로 건너뛰기"
          variant="secondary"
          size="lg"
          aria-pressed={introSkip}
          icon={introSkip ? <Icon icon="check" /> : undefined}
          onClick={() => toggleIntroSkip(!introSkip)}
        />
        <Button
          label="소리"
          variant="secondary"
          size="lg"
          aria-pressed={!muted}
          icon={<Icon icon={muted ? SpeakerOffIcon : SpeakerOnIcon} />}
          onClick={() => setSound(muted)}
        />
      </HStack>
    </VStack>
  );
}
