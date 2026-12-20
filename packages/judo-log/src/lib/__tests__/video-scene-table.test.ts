import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARK_LABEL_MAX, SCENE_LABEL_MAX, SCENE_LABELS, VIDEO_SCENES } from '../youtube';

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

  it('92줄을 읽는다(안뒤축후리기 10, 업어치기 12, 밭다리후리기 10, 안다리후리기 11. 밭다리후리기 무너뜨리기는 뺌)', () => {
    const count = (id: string) => rows.filter((r) => r.videoId === id).length;
    expect([count('3Jb3tZvr9Ng'), count('zIq0xI0ogxk'), count('c-A_nP7mKAc'), count('0itJFhV9pDQ')]).toEqual([10, 12, 10, 11]);
    // 입문 기술 6개 단계(2026-12-16): 빗당겨치기 1, 허리띄기 2, 허리껴치기 2, 허리후리기 2, 발목받치기 2, 허벅다리걸기 1
    expect(
      ['4x6S3Q-Ktv8', 'bPKwtB4lyOQ', 'yhu1mfy2vJ4', 'qTo8HlAAkOo', '699i--pvYmE', 'iUpSu5J-bgw'].map(count),
    ).toEqual([1, 2, 2, 2, 2, 1]);
    // 남은 입문 기술 5개(2026-12-16, S씨 확인): 배대뒤치기 2, 곁누르기 2, 십자조르기 2, 맨손조르기 1, 팔가로누워꺾기 2
    expect(['880WbHvHv6A', 'NDaQuJOFBYk', 'k2cHry9HByQ', '9f0n8jez7iA', 'OWgSOlCuMXw'].map(count)).toEqual([2, 2, 2, 1, 2]);
    // 입문이 아닌 메치기 5개(2026-12-16, S씨 확인): 한팔업어치기 2, 업어떨어뜨리기 2, 허리채기 2, 나오는발차기 1, 무릎대돌리기 2
    expect(['FQnOlCxo4oI', 'vu1TMVNnq34', 'McfzA0yRVt4', '4BUUvqxi_Kk', 'JPJx9-oAVns'].map(count)).toEqual([2, 2, 2, 1, 2]);
    // 가이드가 새로 생긴 메치기 4개(2026-12-16, S씨 확인. 모두걸기 짓기는 뺌): 모두걸기 1, 발뒤축후리기 1, 허리튀기 2, 허리돌리기 2
    expect(['nw1ZdRjrdRI', 'jeQ541ScLB4', 'M9_7De6A1kk', 'SU7Id6uVJ44'].map(count)).toEqual([1, 1, 2, 2]);
    // 가이드가 새로 생긴 굳히기 4개(2026-12-16, S씨 확인. 장면만): 어깨누르기 2, 세로누르기 2, 죽지걸어조르기 2, 팔얽어비틀기 1
    expect(['zQR3IOXxO_Q', '55-rFmBx53g', 'EiqyoVcIAi8', 'AIlTvZb4RlE'].map(count)).toEqual([2, 2, 2, 1]);
    // 가이드 7판 메치기 4개(2026-12-16, S씨 확인 2026-12-20. 단계만): 옆으로떨어뜨리기 2, 어깨로메치기 2, 안오금띄기 2, 오금대떨어뜨리기 2
    expect(['MnNG67pF_a0', 'cnHRhSy8yi4', '5VhduA5xkbA', '3b9Me3Fohpk'].map(count)).toEqual([2, 2, 2, 2]);
    expect(rows).toHaveLength(92);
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

  it('앱 이름: 바로 가기 단추(단계·「바로 가기」 장면)는 5글자, 나머지 장면은 6글자 이하. 시각은 0.25초 단위', () => {
    rows.forEach((r) => {
      const onShortcut = r.kind === '단계' || r.shortcut === '바로 가기';
      expect([...r.app].length, r.app).toBeLessThanOrEqual(onShortcut ? MARK_LABEL_MAX : SCENE_LABEL_MAX);
      expect(r.at * 4, `${r.videoId} ${r.at}`).toBe(Math.round(r.at * 4));
    });
  });

  it('확인 칸은 「S씨 확인」 또는 「사람 확인 전」, 바로 가기 칸은 「바로 가기」「후보(달지 않음)」「-」', () => {
    rows.forEach((r) => {
      expect(['S씨 확인', '사람 확인 전'], `${r.videoId} ${r.at}`).toContain(r.check);
      expect(['바로 가기', '후보(달지 않음)', '-'], `${r.videoId} ${r.at}`).toContain(r.shortcut);
    });
  });

  it('VIDEO_SCENES는 「S씨 확인」 줄과 같다(빠진 줄도 더한 줄도 없음, isShortcut은 「바로 가기」 줄만)', () => {
    const fromTable: Record<string, unknown[]> = {};
    rows
      .filter((r) => r.check === 'S씨 확인')
      .forEach((r) => {
        (fromTable[r.videoId] ??= []).push({
          at: r.at,
          label: r.app,
          kind: r.kind === '장면' ? 'scene' : 'step',
          ...(r.shortcut === '바로 가기' ? { isShortcut: true } : {}),
        });
      });
    const fromData = Object.fromEntries(
      Object.entries(VIDEO_SCENES).map(([id, marks]) => [id, [...marks].sort((a, b) => a.at - b.at)]),
    );
    expect(fromData).toEqual(fromTable);
    // 「사람 확인 전」 줄은 하나도 싣지 않는다
    rows
      .filter((r) => r.check === '사람 확인 전')
      .forEach((r) => expect(VIDEO_SCENES[r.videoId]?.some((m) => m.at === r.at) ?? false, `${r.videoId} ${r.at}`).toBe(false));
  });
});
