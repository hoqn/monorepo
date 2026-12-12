import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppState, OrganizeDraft, Session } from '../../types';
import { createBackup, parseBackup } from '../backup';
import { reconcile } from '../migrate';
import { organizeState, resumeOrganize } from '../organize';
import { clearAllState, createInitialState, loadState, saveState } from '../storage';

const session: Session = {
  id: 's1',
  date: '2026-12-05',
  techniqueIds: ['o-soto-gari', 'kesa-gatame', 'seoi-nage'],
  unknownNotes: [],
};
const draft: OrganizeDraft = {
  sessionId: 's1',
  techniqueId: 'kesa-gatame',
  memo: '다리를 크게 벌리고 ',
  done: [{ techniqueId: 'o-soto-gari', memo: '깃을 당겼어요' }],
};
const base = (): AppState => ({ ...createInitialState('2026-12-06'), sessions: [session], organizeDraft: draft });
const reload = (state: unknown) => reconcile(JSON.parse(JSON.stringify(state)), createInitialState('2026-12-06'));

describe('정리 이어 쓰기', () => {
  it('초안이 없으면 첫 기술부터', () => {
    expect(resumeOrganize(session, null)).toEqual({
      techniqueId: 'o-soto-gari',
      memo: '',
      done: [],
      position: 1,
      total: 3,
      isLast: false,
      isMatchSkipped: false,
    });
  });

  it('쓰던 기술과 글자, 앞 기술의 메모까지 이어진다', () => {
    expect(resumeOrganize(session, draft)).toEqual({
      techniqueId: 'kesa-gatame',
      memo: '다리를 크게 벌리고 ',
      done: draft.done,
      position: 2,
      total: 3,
      isLast: false,
      isMatchSkipped: false,
    });
  });

  it('다른 기록의 초안은 쓰지 않는다', () => {
    expect(resumeOrganize({ ...session, id: 's2' }, draft)).toMatchObject({ techniqueId: 'o-soto-gari', memo: '', done: [] });
  });

  it('순번이 아니라 기술 ID로 잇는다: 기술 순서가 바뀌어도 메모가 자기 기술에 붙는다', () => {
    const moved = { ...session, techniqueIds: ['seoi-nage', 'kesa-gatame', 'o-soto-gari'] };
    expect(resumeOrganize(moved, draft)).toMatchObject({ techniqueId: 'kesa-gatame', memo: draft.memo, done: draft.done });
  });

  it('쓰던 기술이 기록에서 빠졌으면 안 쓴 첫 기술부터', () => {
    const removed = { ...session, techniqueIds: ['o-soto-gari', 'seoi-nage'] };
    expect(resumeOrganize(removed, draft)).toMatchObject({ techniqueId: 'seoi-nage', memo: '', position: 2, isLast: true });
  });

  it('남은 기술이 없으면 마지막에 쓴 것을 다시 열어 끝낼 수 있다', () => {
    const removed = { ...session, techniqueIds: ['o-soto-gari'] };
    expect(resumeOrganize(removed, draft)).toMatchObject({
      techniqueId: 'o-soto-gari',
      memo: '깃을 당겼어요',
      done: [],
      isLast: true,
    });
  });

  it('기술이 없는 기록이면 빈 자리', () => {
    expect(resumeOrganize({ ...session, techniqueIds: [] }, draft).techniqueId).toBeUndefined();
  });

  it('정리를 끝내면 그 기록의 초안이 지워진다', () => {
    const entries = session.techniqueIds.map((techniqueId) => ({ techniqueId, memo: '메모' }));
    expect(organizeState(base(), 's1', entries, '2026-12-06', () => 'c').state.organizeDraft).toBeNull();
  });
});

describe('저장된 초안', () => {
  it('저장했다 불러와도, 백업으로 옮겨도 그대로다', () => {
    expect(reload(base()).organizeDraft).toEqual(draft);
    const imported = parseBackup(JSON.stringify(createBackup(base())), createInitialState('2026-12-06'));
    expect(imported.ok && imported.state.organizeDraft).toEqual(draft);
  });

  it('키가 없던 예전 저장값은 초안 없음으로 읽고 버전은 그대로다', () => {
    const { organizeDraft: _omitted, ...old } = base();
    const out = reload(old);
    expect(out.organizeDraft).toBeNull();
    expect(out.schemaVersion).toBe(2);
    expect(out.sessions).toEqual([session]);
  });

  it('없어진 기록이나 이미 정리한 기록의 초안은 버린다', () => {
    expect(reload({ ...base(), sessions: [] }).organizeDraft).toBeNull();
    expect(reload({ ...base(), sessions: [{ ...session, organizedAt: '2026-12-06' }] }).organizeDraft).toBeNull();
  });

  it.each([['글자'], [3], [[]], [{}], [{ sessionId: 1 }], [true]])('깨진 초안 %j은 버리고 나머지 기록은 살린다', (broken) => {
    const out = reload({ ...base(), organizeDraft: broken });
    expect(out.organizeDraft).toBeNull();
    expect(out.sessions).toEqual([session]);
  });

  it('일부만 깨졌으면 살릴 수 있는 메모는 살린다', () => {
    const out = reload({
      ...base(),
      organizeDraft: { sessionId: 's1', memo: 5, done: [null, { techniqueId: 'o-soto-gari' }, draft.done[0], 'x'] },
    });
    expect(resumeOrganize(session, out.organizeDraft)).toMatchObject({
      techniqueId: 'kesa-gatame',
      memo: '',
      done: draft.done,
    });
  });
});

describe('모든 데이터 지우기', () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    };
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('초안도 지워진다', () => {
    saveState(base());
    expect(loadState().state.organizeDraft).toEqual(draft);
    clearAllState();
    expect(data.size).toBe(0);
    expect(loadState().state.organizeDraft).toBeNull();
  });
});
