import { describe, expect, it } from 'vitest';
import { VIDEO_SCENES, marksFor, type VideoMark } from '../youtube';
import { byId, TECHNIQUES } from '../../data/techniques';
import { guideFor } from '../../data/technique-guides';

/** 시험 데이터(재지 않은 값). 화면 단추가 나뉘고 정렬되는지만 본다 */
const SAMPLE: Record<string, VideoMark[]> = {
  vid: [
    { at: 31, label: '느린 화면', kind: 'scene' },
    { at: 34.25, label: '걸기', kind: 'step' },
    { at: 5.5, label: '처음', kind: 'scene' },
    { at: 32.5, label: '무너뜨리기', kind: 'step' },
  ],
};

describe('장면·단계 바로 가기(스펙 7-3)', () => {
  it('지금은 싣지 않는다: 오너가 본 줄만 싣는다', () => {
    expect(Object.keys(VIDEO_SCENES)).toHaveLength(0);
    expect(marksFor('c-A_nP7mKAc')).toEqual({ steps: [], scenes: [] });
  });

  it('시험 데이터: 단계와 장면을 나누고 시간 순으로', () => {
    const { steps, scenes } = marksFor('vid', SAMPLE);
    expect(steps.map((m) => m.label)).toEqual(['무너뜨리기', '걸기']);
    expect(scenes.map((m) => m.label)).toEqual(['처음', '느린 화면']);
    expect(marksFor('other', SAMPLE)).toEqual({ steps: [], scenes: [] });
  });

  it('실을 때의 규칙: 단계 라벨은 그 기술 가이드 단계 머리말, 가이드 없는 기술은 장면만', () => {
    Object.entries(VIDEO_SCENES).forEach(([videoId, marks]) => {
      const tech = TECHNIQUES.find((t) => t.videoId === videoId);
      expect(tech, videoId).toBeDefined();
      const guide = tech === undefined ? undefined : guideFor(tech.id);
      marks
        .filter((m) => m.kind === 'step')
        .forEach((m) => {
          expect(guide, `${videoId} 가이드 없음`).toBeDefined();
          expect(guide?.entry.steps.some((s) => s.startsWith(m.label)), m.label).toBe(true);
        });
    });
    expect(byId('seoi-nage')).toBeDefined();
  });
});
