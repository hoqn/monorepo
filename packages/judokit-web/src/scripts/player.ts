/**
 * 영상 포스터·장면 버튼·단계 시각 버튼을 누르면 그 자리에 youtube-nocookie 플레이어를 넣는다.
 * 이미 넣었으면 같은 플레이어를 그 시각으로 옮긴다(IFrame postMessage, 외부 스크립트 없이).
 * 이 스크립트가 없으면 모든 버튼은 그 시각의 YouTube 페이지 링크로 남는다.
 */
const EMBED = 'https://www.youtube-nocookie.com/embed/';

function embedUrl(videoId: string, at: number): string {
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    start: String(Math.floor(at)),
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
    origin: location.origin,
  });
  return `${EMBED}${encodeURIComponent(videoId)}?${params}`;
}

function command(iframe: HTMLIFrameElement, func: string, args: unknown[] = []) {
  iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com');
}

function play(player: HTMLElement, at: number, fromElsewhere: boolean) {
  const frame = player.querySelector<HTMLElement>('[data-frame]');
  const videoId = player.dataset.videoId;
  if (!frame || !videoId) return;
  let iframe = frame.querySelector('iframe');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.src = embedUrl(videoId, at);
    iframe.title = player.dataset.title ?? 'YouTube 영상';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.replaceChildren(iframe);
    player.classList.add('is-playing');
    iframe.focus();
  } else {
    command(iframe, 'seekTo', [at, true]);
    command(iframe, 'playVideo');
  }
  // 단계 목록처럼 플레이어 밖에서 눌렀고 플레이어가 화면 밖이면 보이게 한다
  if (fromElsewhere) {
    const r = player.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      player.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
  }
}

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-seek][data-for]');
  if (!trigger) return;
  const player = document.getElementById(trigger.dataset.for ?? '');
  const at = Number(trigger.dataset.seek);
  if (!player || !Number.isFinite(at)) return;
  event.preventDefault();
  play(player, at, !player.contains(trigger));
});
