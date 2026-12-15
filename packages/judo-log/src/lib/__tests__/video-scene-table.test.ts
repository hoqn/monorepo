import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARK_LABEL_MAX, SCENE_LABELS } from '../youtube';

/** `docs/content/video-scene-check.md` 「표」의 줄. 열: 영상 | 종류 | 라벨 | 앱 이름 | 시각 | 링크 | 캡처 | 직전 | 무엇이 보였나 | 바로 가기 | 확인 */
interface SceneTableRow {
  videoId: string;
  kind: '장면' | '단계';
  label: string;
  app: string;
  at: number;
  shortcut: string;
  check: string;
}

function sceneTableRows(): SceneTableRow[] {
  const md = readFileSync('docs/content/video-scene-check.md', 'utf8');
  const table = md.slice(md.indexOf('## 표'));
  return table
    .split('\n')
    .filter((l) => /^\| .+ \(`[\w-]{11}`\) \| (장면|단계) \|/.test(l))
    .map((l) => {
      const c = l.slice(2, -2).split(' | ');
      return {
        videoId: /`([\w-]{11})`/.exec(c[0])?.[1] ?? '',
        kind: c[1] as '장면' | '단계',
        label: c[2],
        app: c[3],
        at: Number(c[4]),
        shortcut: c[9],
        check: c[10],
      };
    });
}

describe('장면·단계 표(docs/content/video-scene-check.md)', () => {
  const rows = sceneTableRows();

  it('44줄을 읽는다(안뒤축후리기 10, 업어치기 12, 밭다리후리기 11, 안다리후리기 11)', () => {
    const count = (id: string) => rows.filter((r) => r.videoId === id).length;
    expect([count('3Jb3tZvr9Ng'), count('zIq0xI0ogxk'), count('c-A_nP7mKAc'), count('0itJFhV9pDQ')]).toEqual([10, 12, 11, 11]);
  });

  it('장면 이름 기준: 앱 이름은 SCENE_LABELS 안, 「뒤…」는 거는 쪽 등, 「앞…」은 받는 쪽 등', () => {
    rows
      .filter((r) => r.kind === '장면')
      .forEach((r) => {
        const where = `${r.videoId} ${r.at} ${r.app}`;
        expect(SCENE_LABELS, where).toContain(r.app);
        if (r.app.startsWith('뒤')) expect(r.label, where).toContain('(거는 쪽 등');
        if (r.app.startsWith('앞')) expect(r.label, where).toContain('(받는 쪽 등');
        if (/^뒤|^앞/.test(r.label)) expect(r.app.slice(0, 1), where).toBe(r.label.slice(0, 1));
      });
  });

  it('앱 이름은 5글자 이하, 시각은 0.25초 단위', () => {
    rows.forEach((r) => {
      expect([...r.app].length, r.app).toBeLessThanOrEqual(MARK_LABEL_MAX);
      expect(r.at * 4, `${r.videoId} ${r.at}`).toBe(Math.round(r.at * 4));
    });
  });
});
