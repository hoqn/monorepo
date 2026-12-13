import { describe, expect, it } from 'vitest';
import type { AppState, OrganizeDraft, Session } from '../../types';
import { createInitialState } from '../storage';
import { editMemoState, editRecord } from '../records';
import {
  advanceDraft,
  keepTyped,
  organizeState,
  organizeWork,
  resumeOrganize,
  sanitizeOrganizeDraft,
  techniquesToOrganize,
  writingDraft,
} from '../organize';
import { reflectPlanOf } from '../plan-loop';
import { answerSummary, createObservePlan } from '../plan';
import { reconcile } from '../migrate';
import { SCHEMA_VERSION } from '../../types';

/** 스펙 8-5 「기록·고치기 세부」의 순수 함수 */

const TODAY = '2026-12-14';
const A = 'seoi-nage';
const B = 'o-soto-gari';
const keep = { kind: 'keep' } as const;

const session = (id: string, techniqueIds: string[], over: Partial<Session> = {}): Session => ({
  id,
  date: '2026-12-12',
  techniqueIds,
  unknownNotes: [],
  ...over,
});
const base = (sessions: Session[], over: Partial<AppState> = {}): AppState => ({
  ...createInitialState(TODAY),
  cards: [],
  sessions,
  ...over,
});
const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${(n += 1)}`;
};
const organize = (state: AppState, sessionId: string, answers: [string, string | null][], day = TODAY) =>
  organizeState(
    state,
    sessionId,
    answers.map(([techniqueId, memo]) => ({ techniqueId, memo })),
    day,
    counter(`${sessionId}-${day}`),
  ).state;

describe('8-5 정리한 기록에 기술을 더하면 더한 기술만 정리', () => {
  it('할 일 줄과 Dock 시간 어림(organizeWork)은 더한 기술만 센다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '깃을 당겨요']]);
    s = editRecord(s, 'a', { date: '2026-12-12', techniqueIds: [A, B], unknownNotes: [] }, keep, TODAY);
    const a = s.sessions[0]!;
    expect(a.organizedAt).toBeUndefined();
    expect(organizeWork(a)).toEqual({ techniqueIds: [B], unknownNotes: 0 });
    expect(resumeOrganize(a, null)).toMatchObject({ techniqueId: B, position: 1, total: 1 });
  });

  it('정리한 기술을 다 빼고 새 기술을 더해도 「정리한 기록」 표시는 빈 목록으로 남는다', () => {
    let s = base([session('a', [A], { unknownNotes: ['발을 걸었음'] })]);
    s = organize(s, 'a', [[A, '메모']]);
    s = editRecord(s, 'a', { date: '2026-12-12', techniqueIds: [B], unknownNotes: ['발을 걸었음'] }, keep, TODAY);
    const a = s.sessions[0]!;
    expect(a.organizedAt).toBeUndefined();
    expect(a.organizedTechniqueIds).toEqual([]);
    expect(techniquesToOrganize(a)).toEqual([B]);
    // 이름 없이 적은 것은 이미 물었다: 세지 않는다(이름 맞추기 단계도 이 표시로 건너뛴다)
    expect(organizeWork(a)).toEqual({ techniqueIds: [B], unknownNotes: 0 });
  });

  it('정리 전 기록은 지금처럼 전부 센다(기존 사용자 화면 그대로)', () => {
    const a = session('a', [A, B], { unknownNotes: ['발을 걸었음'] });
    expect(organizeWork(a)).toEqual({ techniqueIds: [A, B], unknownNotes: 1 });
    const s = editRecord(base([a]), 'a', { date: '2026-12-12', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]?.organizedTechniqueIds).toBeUndefined();
  });

  it('예전에 저장된 「정리 전으로 돌아간」 기록(organizedTechniqueIds만 있음)도 그대로 읽고 더한 기술만 센다', () => {
    const old = session('a', [A, B], { organizedTechniqueIds: [A], unknownNotes: ['x'] });
    const s = reconcile(JSON.parse(JSON.stringify(base([old]))), createInitialState(TODAY));
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(2);
    expect(s.sessions[0]).toEqual(old);
    expect(organizeWork(s.sessions[0]!)).toEqual({ techniqueIds: [B], unknownNotes: 0 });
  });
});

describe('8-5 오늘은 대련 안 했어요', () => {
  const plan = createObservePlan('p1', '2026-12-01T00:00:00.000Z');

  it('대련을 안 한 기록은 정리 끝에 돌아보지 않는다', () => {
    expect(reflectPlanOf(session('a', [A]), [plan], [])).toBe(plan);
    expect(reflectPlanOf(session('a', [A], { noSparring: true }), [plan], [])).toBeUndefined();
  });

  it('고치기에서 켜고 끌 수 있고, 말하지 않으면 그대로 둔다', () => {
    let s = base([session('a', [A])]);
    s = editRecord(s, 'a', { date: '2026-12-12', techniqueIds: [A], unknownNotes: [], noSparring: true }, keep, TODAY);
    expect(s.sessions[0]?.noSparring).toBe(true);
    s = editRecord(s, 'a', { date: '2026-12-12', techniqueIds: [A], unknownNotes: [] }, keep, TODAY);
    expect(s.sessions[0]?.noSparring).toBe(true);
    s = editRecord(s, 'a', { date: '2026-12-12', techniqueIds: [A], unknownNotes: [], noSparring: false }, keep, TODAY);
    expect('noSparring' in s.sessions[0]!).toBe(false);
  });

  it('저장값을 그대로 다시 읽는다', () => {
    const s = reconcile(
      JSON.parse(JSON.stringify(base([session('a', [A], { noSparring: true })]))),
      createInitialState(TODAY),
    );
    expect(s.sessions[0]?.noSparring).toBe(true);
  });
});

describe('8-5 고치기의 그날 대련 한 줄(answerSummary)', () => {
  it('관찰 목표는 얼어붙은 때, 모르겠으면 그 말 그대로', () => {
    const plan = createObservePlan('p1', '2026-12-01T00:00:00.000Z');
    expect(answerSummary(plan, { reach: null, blankMoments: ['grip'] })).toBe('잡기 싸움에서 얼어붙었어요');
    expect(answerSummary(plan, { reach: null, blankMoments: [] })).toBe('잘 모르겠어요');
  });
});

describe('8-5 적은 말 고치기(editMemoState)', () => {
  it('그 메모 줄과 그 「내 메모」 카드 뒷면만 바뀌고 간격은 그대로', () => {
    let s = base([session('a', [A, B])]);
    s = organize(s, 'a', [[A, '깃을 당겨요'], [B, '발을 걸어요']]);
    const before = s.cards.find((c) => c.type === '내 메모' && c.techniqueId === A)!;
    const next = editMemoState(s, { techniqueId: A, ...s.notes[A]![0]! }, '깃을 크게 당겨요');
    expect(next.notes[A]?.[0]?.memo).toBe('깃을 크게 당겨요');
    const after = next.cards.find((c) => c.id === before.id)!;
    expect(after).toEqual({ ...before, back: '깃을 크게 당겨요' });
    expect(next.cards.filter((c) => c.id !== before.id)).toEqual(s.cards.filter((c) => c.id !== before.id));
    expect(next.notes[B]).toEqual(s.notes[B]);
  });

  it('빈 글이나 같은 글, 없는 메모는 바꾸지 않는다', () => {
    let s = base([session('a', [A])]);
    s = organize(s, 'a', [[A, '깃을 당겨요']]);
    const ref = { techniqueId: A, ...s.notes[A]![0]! };
    expect(editMemoState(s, ref, '  ')).toBe(s);
    expect(editMemoState(s, ref, '깃을 당겨요')).toBe(s);
    expect(editMemoState(s, { ...ref, memo: '없는 글' }, '새 글')).toBe(s);
  });
});

describe('8-5 적던 글은 「이 기술은 건너뛰기」 뒤에도 남는다', () => {
  it('가운데 기술을 적다 건너뛰면 초안에 남고, 정리가 끝난 뒤 「건너뛴 기술 적기」로 돌아오면 그대로 있다', () => {
    let s = base([session('a', [A, B])]);
    const a = s.sessions[0]!;
    // A를 적다가 건너뛴다
    const writing = writingDraft(a, null, { techniqueId: A, memo: '깃을 반쯤', done: [] });
    const next = advanceDraft(a, keepTyped(writing), [{ techniqueId: A, memo: null }]);
    expect(next.techniqueId).toBe(B);
    expect(next.kept).toEqual({ [A]: '깃을 반쯤' });
    // B는 적고 끝낸다
    s = { ...s, organizeDraft: { ...next, memo: '발을 걸어요' } };
    s = organize(s, 'a', [[A, null], [B, '발을 걸어요']]);
    expect(s.sessions[0]?.skippedTechniqueIds).toEqual([A]);
    expect(s.organizeDraft).toEqual({ sessionId: 'a', techniqueId: '', memo: '', done: [], kept: { [A]: '깃을 반쯤' } });
    // 다시 읽어도 남는다
    const reloaded = reconcile(JSON.parse(JSON.stringify(s)), createInitialState(TODAY));
    expect(reloaded.organizeDraft).toEqual(s.organizeDraft);
    // 「건너뛴 기술 적기」
    expect(resumeOrganize(reloaded.sessions[0]!, reloaded.organizeDraft)).toMatchObject({ techniqueId: A, memo: '깃을 반쯤' });
  });

  it('마지막 기술을 적다 건너뛰어 정리가 끝나도 남는다', () => {
    let s = base([session('a', [A])]);
    s = { ...s, organizeDraft: { sessionId: 'a', techniqueId: A, memo: '깃을 반쯤', done: [] } };
    s = organize(s, 'a', [[A, null]]);
    expect(s.organizeDraft?.kept).toEqual({ [A]: '깃을 반쯤' });
  });

  it('적은 게 없으면 초안을 남기지 않고(지금과 같다), 적어서 답한 기술은 남기지 않는다', () => {
    let s = base([session('a', [A, B])]);
    s = { ...s, organizeDraft: { sessionId: 'a', techniqueId: B, memo: '', done: [{ techniqueId: A, memo: null }] } };
    expect(organize(s, 'a', [[A, null], [B, null]]).organizeDraft).toBeNull();
    const kept: OrganizeDraft = { sessionId: 'a', techniqueId: B, memo: '', done: [], kept: { [A]: '깃' } };
    const now = writingDraft(s.sessions[0]!, kept, { techniqueId: B, memo: '', done: [{ techniqueId: A, memo: '깃을 당겨요' }] });
    expect(now.kept).toBeUndefined();
  });

  it('깨진 kept는 버리고 살릴 수 있는 글만 살린다', () => {
    const sessions = [session('a', [A], { organizedAt: TODAY, skippedTechniqueIds: [A] })];
    const draft = sanitizeOrganizeDraft(
      { sessionId: 'a', techniqueId: '', memo: '', done: [], kept: { [A]: '깃', [B]: 3, x: ' ' } },
      sessions,
    );
    expect(draft?.kept).toEqual({ [A]: '깃' });
    expect(sanitizeOrganizeDraft({ sessionId: 'a', techniqueId: '', memo: '', done: [], kept: 'x' }, sessions)?.kept).toBeUndefined();
  });
});
