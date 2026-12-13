import { describe, expect, it } from 'vitest';
import { pushRecentView, sanitizeRecentViews, RECENT_VIEWS_MAX } from '../recent-views';
import { createBackup, parseBackup } from '../backup';
import { createInitialState } from '../storage';
import { reconcile, migrateV1 } from '../migrate';
import { v1Fixture } from './fixtures';

const fallback = () => createInitialState('2026-12-13');

describe('최근 본 기술(스펙 7-1)', () => {
  it('최근이 앞, 같은 기술은 앞으로 옮기고 최대 6개', () => {
    let list: string[] | undefined;
    for (const id of ['a', 'b', 'c', 'b', 'd', 'e', 'f', 'g']) list = pushRecentView(list, id);
    expect(list).toEqual(['g', 'f', 'e', 'd', 'b', 'c']);
    expect(list).toHaveLength(RECENT_VIEWS_MAX);
  });

  it('처음 쓰는 사람에게는 키가 없다(줄도 없다)', () => {
    expect(fallback().recentViews).toBeUndefined();
  });

  it('키가 없던 저장값은 손실 없이 그대로 읽히고 키를 만들지 않는다', () => {
    const before = fallback();
    const raw = JSON.parse(JSON.stringify(before)) as Record<string, unknown>;
    const after = reconcile(raw, fallback());
    expect(after).toEqual(before);
    expect('recentViews' in after).toBe(false);
    expect(after.schemaVersion).toBe(2);
  });

  it('저장과 복구: 저장한 목록이 그대로 돌아오고, 깨진 값은 걸러진다', () => {
    const state = { ...fallback(), recentViews: ['o-soto-gari', 'seoi-nage'] };
    expect(reconcile(JSON.parse(JSON.stringify(state)), fallback()).recentViews).toEqual(['o-soto-gari', 'seoi-nage']);
    expect(sanitizeRecentViews(['a', 1, 'a', '', 'b', null])).toEqual(['a', 'b']);
    expect(sanitizeRecentViews('a')).toBeUndefined();
    expect(sanitizeRecentViews(Array.from({ length: 9 }, (_, i) => `t${i}`))).toHaveLength(RECENT_VIEWS_MAX);
  });

  it('백업에 들어가고 되돌아온다. 키 없는 옛 백업도 읽힌다', () => {
    const base = migrateV1(v1Fixture(), fallback());
    const state = { ...base, recentViews: ['uchi-mata'] };
    const result = parseBackup(JSON.stringify(createBackup(state)), fallback());
    expect(result).toEqual({ ok: true, state });
    const old = parseBackup(JSON.stringify(createBackup(base)), fallback());
    expect(old).toEqual({ ok: true, state: base });
  });
});
