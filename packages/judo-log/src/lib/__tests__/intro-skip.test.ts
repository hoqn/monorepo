import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUNDAMENTALS } from '../../data/fundamentals';
import { TECHNIQUES } from '../../data/techniques';
import {
  INTRO_END_BY_VIDEO,
  INTRO_SKIP_SECONDS,
  REVEAL_AFTER_PLAYING_MS,
  firstPlayStart,
  introSkipFor,
  playerVarsFor,
} from '../youtube';

/** 측정 문서의 영상별 표: 영상 ID → 시작(초) */
const measured = new Map(
  [...readFileSync('docs/content/video-intro-check.md', 'utf8').matchAll(/\| `([\w-]{11})` \|.*\*\*([\d.]+)\*\* \|/g)].map(
    (m) => [m[1] as string, Number(m[2])],
  ),
);
const videoIds = [
  ...TECHNIQUES.flatMap((t) => [t.videoId, t.escapeVideoId]),
  ...FUNDAMENTALS.map((f) => f.videoId),
].filter((id): id is string => id !== undefined);

describe('인트로 건너뛰기 지점', () => {
  it('앱의 모든 영상에 재생해서 잰 값이 있고, 앱이 그 값을 쓴다', () => {
    expect(new Set(videoIds).size).toBe(55);
    videoIds.forEach((id) => expect([id, introSkipFor(id)]).toEqual([id, measured.get(id)]));
  });

  it('영상별 값은 앱에 있는 영상이고 공통값보다 늦다', () => {
    Object.entries(INTRO_END_BY_VIDEO).forEach(([id, seconds]) => {
      expect(videoIds).toContain(id);
      expect(seconds).toBeGreaterThan(INTRO_SKIP_SECONDS);
    });
  });

  it('모르는 영상은 공통값. 플레이어의 start에는 정수만 넘긴다', () => {
    expect(introSkipFor('없는영상')).toBe(INTRO_SKIP_SECONDS);
    expect(playerVarsFor({ auto: true, muted: true, start: 4.5, origin: '' }).start).toBe(4);
  });
});

describe('첫 재생 지점', () => {
  const cover = REVEAL_AFTER_PLAYING_MS / 1000;

  it('영상별 값에서 덮개 시간만큼 앞당긴다', () => {
    expect(firstPlayStart(introSkipFor('c-A_nP7mKAc'), true)).toBe(1); // 5.5초
    expect(firstPlayStart(introSkipFor('VoktcQAxEPg'), true)).toBe(17); // 21.5초
  });

  it('공통값(4.5초)은 덮개 시간과 같아 0초다', () => {
    expect(firstPlayStart(introSkipFor('없는영상'), true)).toBe(0);
  });

  it('덮개 시간보다 짧으면 0초로 자른다', () => {
    expect(firstPlayStart(2, true)).toBe(0);
  });

  it('앱의 영상은 잘리지 않는다: 덮개가 걷히는 순간이 모두 시연 시작이다', () => {
    videoIds.forEach((id) => expect(firstPlayStart(introSkipFor(id), true) + cover).toBe(introSkipFor(id)));
  });

  it('건너뛰기를 껐으면 처음부터', () => {
    expect(firstPlayStart(21.5, false)).toBe(0);
    expect(firstPlayStart(INTRO_SKIP_SECONDS, false)).toBe(0);
  });
});
