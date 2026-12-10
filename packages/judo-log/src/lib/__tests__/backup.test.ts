import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from '../backup';
import { createInitialState } from '../storage';
import { migrateV1 } from '../migrate';
import { v1Fixture } from './fixtures';

const fallback = () => createInitialState('2026-12-06');

describe('백업', () => {
  it('내보낸 파일을 다시 가져오면 같은 상태다', () => {
    const state = migrateV1(v1Fixture(), fallback());
    const text = JSON.stringify(createBackup(state, new Date('2026-12-06T00:00:00Z')));
    const result = parseBackup(text, fallback());
    expect(result).toEqual({ ok: true, state });
  });

  it('사범님께 물을 것과 자동 재생 설정도 백업에 들어가고 되돌아온다', () => {
    const base = migrateV1(v1Fixture(), fallback());
    const state = {
      ...base,
      settings: { ...base.settings, autoplayVideo: false },
      questions: [
        { id: 'q1', techniqueId: 'o-soto-gari', text: '몇 단계까지 해도 돼요?', origin: 'guide' as const, addedAt: '2026-12-07' },
        {
          id: 'q2',
          techniqueId: 'seoi-nage',
          text: '막혔을 때 뭘로 이어 가요?',
          origin: 'guide' as const,
          addedAt: '2026-12-07',
          answeredAt: '2026-12-09',
        },
      ],
    };
    const result = parseBackup(JSON.stringify(createBackup(state)), fallback());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.questions).toEqual(state.questions);
    expect(result.state.settings.autoplayVideo).toBe(false);
  });

  it('봉투 없는 v1 상태 JSON도 받아서 ID를 옮긴다', () => {
    const result = parseBackup(JSON.stringify(v1Fixture()), fallback());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.sessions[0]?.techniqueIds).toContain('kesa-gatame');
  });

  it('JSON이 아니면 not-json', () => {
    expect(parseBackup('hello', fallback())).toEqual({ ok: false, reason: 'not-json' });
  });

  it('다른 앱의 JSON이면 not-backup', () => {
    expect(parseBackup(JSON.stringify({ app: 'other', state: { cards: [] } }), fallback())).toEqual({
      ok: false,
      reason: 'not-backup',
    });
    expect(parseBackup(JSON.stringify({ hello: 1 }), fallback())).toEqual({ ok: false, reason: 'not-backup' });
    expect(parseBackup('[1,2]', fallback())).toEqual({ ok: false, reason: 'not-backup' });
  });
});

describe('백업에 대련 계획', () => {
  it('계획·회고·계획 없는 주가 백업에 들어가고 되돌아온다', () => {
    const base = migrateV1(v1Fixture(), fallback());
    const state = {
      ...base,
      planChecks: [
        { id: 'c1', planId: base.plans[0]!.id, sessionId: 's2', date: '2026-12-03', reach: null, blankMoments: ['grip' as const], editedIn: 'quick-log' as const },
      ],
      planOffWeeks: ['2026-11-30'],
    };
    const result = parseBackup(JSON.stringify(createBackup(state)), fallback());
    expect(result).toEqual({ ok: true, state });
  });
});
