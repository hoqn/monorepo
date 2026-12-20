import { describe, expect, it } from 'vitest';
import {
  LIFT_MOMENT_LABEL,
  MAX_SHORTCUTS,
  SCENE_LABELS,
  TOUCH_MOMENT_LABEL,
  VIDEO_SCENES,
  marksFor,
  sceneAt,
  shortcutsFor,
  stepMarkProblems,
  type VideoMark,
} from '../youtube';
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
  it('확인된 줄만 싣는다(스펙 9-3-2). 표와 같은지는 video-scene-table.test.ts, 여기서는 영상별 바로 가기 줄', () => {
    const row = (id: string) => shortcutsFor(marksFor(id)).map((m) => `${m.label} ${m.at}`);
    // 단계 먼저, 그다음 장면(10차 써 보기 8)
    expect(row('3Jb3tZvr9Ng')).toEqual(['짓기 27.5', '걸기 28', '발 가까이 24.5']);
    expect(row('zIq0xI0ogxk')).toEqual(['짓기 34', '걸기 35.5', '옆 가까이 31']);
    // 밭다리후리기: 무너뜨리기는 뺐고(허리 아래 판), 장면 바로 가기는 달지 않는다(Z씨 결정)
    expect(row('c-A_nP7mKAc')).toEqual(['짓기 12.5', '걸기 13']);
    expect(row('0itJFhV9pDQ')).toEqual(['짓기 15', '걸기 15.75', '발 가까이 36.5']);
    expect(marksFor('no-such-video')).toEqual({ steps: [], scenes: [] });
  });

  it('시험 데이터: 단계와 장면을 나누고 시간 순으로', () => {
    const { steps, scenes } = marksFor('vid', SAMPLE);
    expect(steps.map((m) => m.label)).toEqual(['무너뜨리기', '걸기']);
    expect(scenes.map((m) => m.label)).toEqual(['처음', '느린 화면']);
    expect(marksFor('other', SAMPLE)).toEqual({ steps: [], scenes: [] });
  });

  it('바로 가기 한 줄(스펙 9-2-2): 단계 전부 + 고른 장면, 최대 3개, 넘치면 단계 먼저, 단계 순서 → 장면(10차 8)', () => {
    const marks: VideoMark[] = [
      { at: 5.5, label: '처음', kind: 'scene' },
      { at: 18, label: '느린 화면', kind: 'scene', isShortcut: true },
      { at: 21.5, label: '짓기', kind: 'step' },
      { at: 22, label: '걸기', kind: 'step' },
      { at: 46, label: '발 가까이', kind: 'scene', isShortcut: true },
    ];
    const pick = (list: VideoMark[]) => shortcutsFor(marksFor('v', { v: list })).map((m) => m.label);
    expect(MAX_SHORTCUTS).toBe(3);
    // 단계 2 + 고른 장면 2 = 4 → 단계를 먼저 넣고 앞선 장면 하나. 보이는 순서는 단계 먼저
    expect(pick(marks)).toEqual(['짓기', '걸기', '느린 화면']);
    // 단계 3개면 장면은 눈금으로만
    expect(pick([...marks, { at: 20, label: '무너뜨리기', kind: 'step' }])).toEqual(['무너뜨리기', '짓기', '걸기']);
    // 고르지 않은 장면은 줄에 없다
    expect(pick(marks.filter((m) => m.kind === 'scene' && m.isShortcut !== true))).toEqual([]);
    expect(pick([])).toEqual([]);
  });

  it('멈췄을 때 장면 이름(스펙 9-2-3): 지금 자리 이전의 마지막 장면, 경계를 넘으면 바뀐다', () => {
    const { scenes } = marksFor('vid', SAMPLE);
    expect(sceneAt(scenes, 3)).toBeUndefined();
    expect(sceneAt(scenes, 5.5)?.label).toBe('처음');
    expect(sceneAt(scenes, 30.8)?.label).toBe('처음');
    // 30.8 → +0.2초 = 31.0: 경계를 넘으면 바뀐다(0.2초 칸이 0.25초 단위 자리와 어긋나도 0.05초 여유)
    expect(sceneAt(scenes, 30.96)?.label).toBe('느린 화면');
    expect(sceneAt(scenes, 34.25)?.label).toBe('느린 화면');
    expect(sceneAt([], 10)).toBeUndefined();
  });

  it('실을 때의 규칙: VIDEO_SCENES 모든 영상이 데이터 검사를 통과한다', () => {
    Object.entries(VIDEO_SCENES).forEach(([videoId, marks]) => {
      const tech = TECHNIQUES.find((t) => t.videoId === videoId);
      expect(tech, videoId).toBeDefined();
      if (tech === undefined) return;
      const guideSteps = guideFor(tech.id)?.entry.steps ?? [];
      expect(stepMarkProblems(marks, { category: tech.category, guideSteps }), videoId).toEqual([]);
    });
    expect(byId('seoi-nage')).toBeDefined();
  });

  describe('단계 자리 규칙(스펙 9-3-3, Z씨 결정 (나))', () => {
    const guided = { category: 'ashi-waza' as const, guideSteps: ['무너뜨리기(구즈시): …', '짓기(쓰쿠리): …', '걸기(가케): …'] };
    const step = (label: string, at = 20): VideoMark => ({ at, label, kind: 'step' });

    it('가이드 단계가 있으면 단계 머리말만(안뒤축후리기는 「걸기」). 「닿는 순간」은 안 된다', () => {
      // 안뒤축후리기: 지금 가이드에 단계가 있다
      const koUchi = byId('ko-uchi-gari');
      expect(koUchi?.category).toBe('ashi-waza');
      expect((guideFor('ko-uchi-gari')?.entry.steps ?? []).length).toBeGreaterThan(0);
      expect(stepMarkProblems([step('걸기')], guided)).toEqual([]);
      expect(stepMarkProblems([step('무너뜨리기', 19), step('짓기'), step('걸기', 21)], guided)).toEqual([]);
      expect(stepMarkProblems([step(TOUCH_MOMENT_LABEL)], guided)).toHaveLength(1);
    });

    it('가이드 단계가 없는 발기술은 「닿는 순간」 하나만', () => {
      const bare = { category: 'ashi-waza' as const, guideSteps: [] };
      expect(TOUCH_MOMENT_LABEL).toBe('닿는 순간');
      expect(stepMarkProblems([step('닿는 순간'), { at: 30, label: '발 가까이', kind: 'scene', isShortcut: true }], bare)).toEqual([]);
      expect(stepMarkProblems([step('거는 순간')], bare)).toHaveLength(1);
      expect(stepMarkProblems([step('걸기')], bare)).toHaveLength(1);
      expect(stepMarkProblems([step('닿는 순간'), step('닿는 순간', 40)], bare)).toHaveLength(1);
    });

    it('가이드 단계가 없는 손·허리기술은 「거는 순간」 하나만', () => {
      expect(LIFT_MOMENT_LABEL).toBe('거는 순간');
      for (const category of ['te-waza', 'koshi-waza'] as const) {
        expect(stepMarkProblems([step('거는 순간')], { category, guideSteps: [] })).toEqual([]);
        expect(stepMarkProblems([step('닿는 순간')], { category, guideSteps: [] })).toHaveLength(1);
      }
    });

    it('누워메치기·굳히기는 가이드 단계가 없으면 단계 자리를 두지 않는다(장면만)', () => {
      for (const category of ['ma-sutemi-waza', 'yoko-sutemi-waza', 'osaekomi-waza', 'shime-waza', 'kansetsu-waza'] as const) {
        expect(stepMarkProblems([step('닿는 순간')], { category, guideSteps: [] }), category).toHaveLength(1);
        expect(stepMarkProblems([step('거는 순간')], { category, guideSteps: [] }), category).toHaveLength(1);
        expect(stepMarkProblems([{ at: 5.5, label: '처음', kind: 'scene' }], { category, guideSteps: [] })).toEqual([]);
      }
    });

    it('데이터 형식: 0.25초 단위, 글자 수, 바로 가기는 장면에만 2개까지', () => {
      const bare = { category: 'ashi-waza' as const, guideSteps: [] };
      expect(stepMarkProblems([{ at: 20.1, label: '처음', kind: 'scene' }], bare)).toHaveLength(1);
      expect(stepMarkProblems([{ at: 20, label: '느린 화면(뒤에서 가까이)', kind: 'scene' }], bare).join()).toContain('6글자를 넘어요');
      expect(stepMarkProblems([{ at: 20, label: '닿는 순간', kind: 'step', isShortcut: true }], bare)).toHaveLength(1);
      const three: VideoMark[] = [5, 10, 15].map((at) => ({ at, label: '옆에서', kind: 'scene', isShortcut: true }));
      expect(stepMarkProblems(three, bare)).toHaveLength(1);
      expect(stepMarkProblems(three.slice(0, 2), bare)).toEqual([]);
    });

    it('장면 이름은 SCENE_LABELS 안에서만(장면 이름 기준: 뒤 = 거는 쪽 등, 앞 = 받는 쪽 등)', () => {
      const bare = { category: 'ashi-waza' as const, guideSteps: [] };
      SCENE_LABELS.forEach((label) => expect(stepMarkProblems([{ at: 20, label, kind: 'scene' }], bare), label).toEqual([]));
      expect(stepMarkProblems([{ at: 20, label: '뒤쪽', kind: 'scene' }], bare)).toHaveLength(1);
      expect(stepMarkProblems([{ at: 20, label: '앞 멀리', kind: 'scene' }], bare)).toHaveLength(1);
    });

    it('글자 수: 바로 가기 단추는 5글자, 바로 가기가 아닌 장면은 6글자까지(「다리 가까이」)', () => {
      const bare = { category: 'ashi-waza' as const, guideSteps: [] };
      expect(stepMarkProblems([{ at: 20, label: '다리 가까이', kind: 'scene' }], bare)).toEqual([]);
      expect(stepMarkProblems([{ at: 20, label: '다리 가까이', kind: 'scene', isShortcut: true }], bare).join()).toContain('5글자를 넘어요');
    });
  });
});
