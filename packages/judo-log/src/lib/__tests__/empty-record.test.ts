import { describe, expect, it } from 'vitest';
import type { AppState, Session, SparringPlan } from '../../types';
import { techniquesToOrganize } from '../organize';
import { savedToast } from '../plan';
import { logSessionState } from '../plan-loop';
import { editRecord } from '../records';
import { recentTechniqueIds } from '../review-state';
import { createInitialState } from '../storage';

const TODAY = '2026-12-11';
const empty = (id: string, date: string): Session => ({ id, date, techniqueIds: [], unknownNotes: [] });
const state = (): AppState => ({ ...createInitialState(TODAY), sessions: [], reps: {}, planChecks: [] });
const plan = { id: 'p', kind: 'moment', moment: 'grip', shape: 'full', sentence: '잡으면 걸어 보기' } as unknown as SparringPlan;

describe('다녀온 것만 남기기(스펙 3)', () => {
  it('완료 1: 아무것도 안 고르고 저장하면 오늘 정리한 것으로 남아 「정리 전」이 아니다', () => {
    const out = logSessionState(state(), empty('s1', '2026-12-10'), null, 'c1', TODAY);
    expect(out.sessions[0]).toEqual({ ...empty('s1', '2026-12-10'), organizedAt: TODAY });
    expect(out.sessions.filter((s) => s.organizedAt === undefined)).toHaveLength(0);
    expect(out.reps).toEqual({});
  });

  it('이름 없는 메모만 있으면 정리할 것이 있으니 「정리 전」', () => {
    const out = logSessionState(state(), { ...empty('s1', TODAY), unknownNotes: ['발로 걸었음'] }, null, 'c1', TODAY);
    expect(out.sessions[0]?.organizedAt).toBeUndefined();
  });

  it('계획 답만 골랐으면 PlanCheck는 남긴다', () => {
    const out = logSessionState(state(), empty('s1', TODAY), { planId: 'p', reach: 'tried', blankMoments: [] }, 'c1', TODAY);
    expect(out.planChecks).toHaveLength(1);
    expect(out.planChecks[0]).toMatchObject({ planId: 'p', sessionId: 's1', date: TODAY });
  });

  it('완료 2: 최근 기술 칩은 기술 0개 기록을 건너뛴다', () => {
    const sessions: Session[] = [
      { ...empty('a', '2026-12-01'), techniqueIds: ['seoi-nage'] },
      { ...empty('b', '2026-12-03'), techniqueIds: ['o-soto-gari'] },
      { ...empty('c', '2026-12-05'), techniqueIds: ['uki-goshi'] },
      empty('d', '2026-12-08'),
      empty('e', '2026-12-10'),
    ];
    expect(recentTechniqueIds(sessions)).toEqual(['uki-goshi', 'o-soto-gari', 'seoi-nage']);
  });

  it('완료 3: 빈 기록에 기술을 더하면 「정리 전」이 되고 그 기술만 묻는다', () => {
    const saved = logSessionState(state(), empty('s1', '2026-12-10'), null, 'c1', TODAY);
    const out = editRecord(saved, 's1', { date: '2026-12-10', techniqueIds: ['seoi-nage'], unknownNotes: [] }, { kind: 'keep' }, TODAY);
    expect(out.sessions[0]?.organizedAt).toBeUndefined();
    expect(techniquesToOrganize(out.sessions[0]!)).toEqual(['seoi-nage']);
    expect(out.reps['seoi-nage']).toBe(1);
  });

  it('토스트: 아무것도 없으면 「다녀온 날로 남겼어요」, 계획 답만 있으면 정리 안내를 뺀다', () => {
    expect(savedToast(plan, null, false)).toBe('다녀온 날로 남겼어요');
    expect(savedToast(undefined, null, false)).toBe('다녀온 날로 남겼어요');
    expect(savedToast(plan, { reach: 'blank', blankMoments: [] }, false)).toBe('저장했어요');
    expect(savedToast(plan, null, true)).toBe('저장했어요. 정리는 출퇴근길에 몇 분이면 돼요');
  });
});
