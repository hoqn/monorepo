import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LOAD_TIMEOUT_ERROR_CODE,
  OFFLINE_SCRIPT_ERROR_CODE,
  PLAYER_LOAD_TIMEOUT_MS,
  WEBVIEW_ERROR_CODE,
  offlineBarMessage,
  shouldAutoCollapseError,
} from '../lib/player-offline';

const playerSrc = fs.readFileSync(
  path.resolve(__dirname, '../components/YoutubeVideoPlayer.tsx'),
  'utf8',
);

describe('player offline rules', () => {
  it('uses stable negative codes for app-side connection errors', () => {
    expect(WEBVIEW_ERROR_CODE).toBe(-2);
    expect(OFFLINE_SCRIPT_ERROR_CODE).toBe(-3);
    expect(LOAD_TIMEOUT_ERROR_CODE).toBe(-4);
    expect(PLAYER_LOAD_TIMEOUT_MS).toBe(6500);
  });

  it('auto-collapses connection errors only', () => {
    for (const code of [-2, -3, -4]) expect(shouldAutoCollapseError(code), String(code)).toBe(true);
    for (const code of [2, 5, 100, 101, 150, 153, 0, -1]) {
      expect(shouldAutoCollapseError(code), String(code)).toBe(false);
    }
  });

  it('says slow for a timeout and offline otherwise, with no dashes', () => {
    expect(offlineBarMessage(-4)).toBe('연결이 느려요 · 단계로 먼저 살펴보세요');
    expect(offlineBarMessage(-3)).toBe('오프라인 · 단계로 먼저 살펴보세요');
    expect(offlineBarMessage(-2)).toBe('오프라인 · 단계로 먼저 살펴보세요');
    for (const code of [-2, -3, -4]) expect(offlineBarMessage(code)).not.toMatch(/[–—]/);
  });
});

describe('YoutubeVideoPlayer offline wiring', () => {
  it('reports a failed iframe_api load and an offline navigator from the embed html', () => {
    expect(playerSrc).toContain(
      `<script src="https://www.youtube.com/iframe_api" onerror="send({type:'error',code:\${OFFLINE_SCRIPT_ERROR_CODE}})"></script>`,
    );
    expect(playerSrc).toContain("navigator.onLine === false");
    // send는 iframe_api 태그보다 먼저 정의돼야 onerror가 부를 수 있다
    expect(playerSrc.indexOf('function send(payload)')).toBeLessThan(playerSrc.indexOf('<script src="https://www.youtube.com/iframe_api"'));
  });

  it('arms a load timeout only while playable and not ready, and collapses on connection errors', () => {
    expect(playerSrc).toContain('if (!canPlay || ready || errorCode !== null) return;');
    expect(playerSrc).toContain('PLAYER_LOAD_TIMEOUT_MS');
    expect(playerSrc).toContain('setErrorCode(LOAD_TIMEOUT_ERROR_CODE)');
    expect(playerSrc).toContain('return () => clearTimeout(timer);');
    expect(playerSrc).toContain('if (shouldAutoCollapseError(code)) setCollapsedError(true);');
    expect(playerSrc).toContain('onError={handleWebViewError}');
    expect(playerSrc).toContain('{offlineBarMessage(errorCode)}');
  });

  it('keeps RMF invariants intact', () => {
    expect(playerSrc).toContain('https://www.youtube-nocookie.com');
    expect(playerSrc).toContain('Math.max(200,');
    expect(playerSrc.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/g) ?? []).toEqual([]);
  });
});
