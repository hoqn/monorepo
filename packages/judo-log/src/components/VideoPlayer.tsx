import { useEffect, useRef, useState } from 'react';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/HStack';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { VStack } from '@astryxdesign/core/VStack';
import {
  INTRO_SKIP_SECONDS,
  YOUTUBE_NOCOOKIE_HOST,
  introSkipPreference,
  loadYouTubeIframeApi,
  mutePreference,
} from '../lib/youtube';

interface VideoPlayerProps {
  videoId: string;
  /** 영상이 무엇인지. 재생 버튼과 iframe의 접근성 이름에 쓴다. */
  title: string;
}

const YT_ENDED = 0;

/**
 * YouTube 영상. judo 사전 앱의 `VideoEmbed`를 옮겼다(설계 9-7 커스텀 목록).
 *
 * 이어받은 것: 인트로 건너뛰기, 끝나면 다시 재생(반복), 음소거 기억.
 * 바꾼 것(결정됨, Q11): **눌러야 재생한다.** 화면에 들어오기만 해도 재생하던 자동재생과
 * IntersectionObserver 재생은 껐다. 지하철 데이터와 소리를 아끼기 위해서다. 화면 밖으로
 * 스크롤되면 멈추는 것만 남겼다.
 *
 * YT.Player가 DOM 노드를 iframe으로 바꿔 끼우므로 div가 필요하다. 그래서 화면 파일(`screens/`)이
 * 아니라 `components/`에 격리했다(설계 가정 A3).
 */
export default function VideoPlayer({ videoId, title }: VideoPlayerProps) {
  const [isRequested, setIsRequested] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [muted, setMuted] = useState(() => mutePreference.get());
  const [introSkip, setIntroSkip] = useState(() => introSkipPreference.get());
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YT.Player | null>(null);

  // 다른 기술로 옮겨 가면 처음 상태(재생 전)로 돌린다.
  useEffect(() => {
    setIsRequested(false);
    setHasError(false);
  }, [videoId]);

  useEffect(() => {
    if (!isRequested) return undefined;
    let cancelled = false;
    let player: YT.Player | null = null;
    let observer: IntersectionObserver | null = null;
    const container = containerRef.current;

    loadYouTubeIframeApi()
      .then((api) => {
        if (cancelled || container === null) return;
        const startSeconds = introSkipPreference.get() ? INTRO_SKIP_SECONDS : 0;

        // YT.Player는 넘겨받은 노드를 iframe으로 "교체"한다. React가 관리하는 노드를 넘기면
        // 언마운트 때 React가 이미 사라진 노드를 지우려다 NotFoundError를 낸다.
        const host = document.createElement('div');
        container.appendChild(host);

        player = new api.Player(host, {
          videoId,
          host: YOUTUBE_NOCOOKIE_HOST,
          width: '100%',
          height: '100%',
          playerVars: {
            // 사용자가 방금 눌렀으므로 바로 재생한다. 화면 진입만으로 재생하지는 않는다.
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            playsinline: 1,
            start: startSeconds,
          },
          events: {
            onReady: (event) => {
              if (mutePreference.get()) event.target.mute();
              else event.target.unMute();
              if (startSeconds > 0) event.target.seekTo(startSeconds, true);
              event.target.playVideo();
              observer = new IntersectionObserver(
                ([entry]) => {
                  if (entry !== undefined && !entry.isIntersecting) event.target.pauseVideo();
                },
                { threshold: 0.25 },
              );
              observer.observe(container);
            },
            onStateChange: (event) => {
              // 반복재생: 끝나면 인트로 건너뛰기 설정을 반영해 다시 시작한다.
              if (event.data === YT_ENDED) {
                event.target.seekTo(introSkipPreference.get() ? INTRO_SKIP_SECONDS : 0, true);
                event.target.playVideo();
              }
            },
            onError: () => setHasError(true),
            // 소리 켠 채로 열었는데 브라우저가 소리 있는 재생을 막으면 무음으로라도 재생한다.
            onAutoplayBlocked: (event) => {
              event.target.mute();
              event.target.playVideo();
              setMuted(true);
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
    };
  }, [isRequested, videoId, attempt]);

  const toggleMute = (next: boolean) => {
    setMuted(next);
    mutePreference.set(next);
    if (next) playerRef.current?.mute();
    else playerRef.current?.unMute();
  };

  const toggleIntroSkip = (next: boolean) => {
    setIntroSkip(next);
    introSkipPreference.set(next);
    playerRef.current?.seekTo(next ? INTRO_SKIP_SECONDS : 0, true);
  };

  const retry = () => {
    setHasError(false);
    setAttempt((n) => n + 1);
  };

  return (
    <VStack gap={2}>
      <AspectRatio ratio={16 / 9}>
        {hasError ? (
          <Card variant="muted" padding={0} height="100%">
            <Center height="100%">
              <EmptyState
                isCompact
                title="영상을 불러오지 못했어요"
                description="연결되면 다시 눌러 주세요"
                actions={<Button label="다시 시도" size="lg" onClick={retry} />}
              />
            </Center>
          </Card>
        ) : isRequested ? (
          <div ref={containerRef} title={title} />
        ) : (
          <Card variant="muted" padding={0} height="100%">
            <Center height="100%">
              <Button
                label={`눌러서 재생 · ${title}`}
                variant="secondary"
                size="lg"
                onClick={() => setIsRequested(true)}
              >
                눌러서 재생
              </Button>
            </Center>
          </Card>
        )}
      </AspectRatio>
      <HStack gap={2} hAlign="end" wrap="wrap">
        <ToggleButton
          label="인트로 건너뛰기"
          size="lg"
          isPressed={introSkip}
          onPressedChange={(pressed) => toggleIntroSkip(pressed)}
        />
        <ToggleButton label="소리" size="lg" isPressed={!muted} onPressedChange={(pressed) => toggleMute(!pressed)} />
      </HStack>
    </VStack>
  );
}
