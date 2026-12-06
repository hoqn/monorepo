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
