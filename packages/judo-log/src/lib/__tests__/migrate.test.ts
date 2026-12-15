import { describe, expect, it } from 'vitest';
import { migrateV1, reconcile, summarize, upgrade } from '../migrate';
import { createInitialState } from '../storage';
import { createBackup, parseBackup } from '../backup';
import { TECHNIQUES, byId } from '../../data/techniques';
import { LEGACY_TECHNIQUE_ID_MAP } from '../../data/technique-id-map';
import { v1Fixture } from './fixtures';

const fallback = () => createInitialState('2026-12-06');

describe('v1 → v2 마이그레이션', () => {
  it('기술 ID를 카드·세션·메모·연습 횟수 모두에서 새 ID로 옮긴다', () => {
    const out = migrateV1(v1Fixture(), fallback());
    expect(out.schemaVersion).toBe(2);
    expect(out.cards.find((c) => c.id === 'card-a-1')?.techniqueId).toBe('kesa-gatame');
    expect(out.cards.find((c) => c.id === 'card-a-3')?.techniqueId).toBe('ude-hishigi-juji-gatame');
    expect(out.sessions[0]?.techniqueIds).toEqual(['kesa-gatame', 'ude-hishigi-juji-gatame']);
    // 중복 태그는 하나로
    expect(out.sessions[1]?.techniqueIds).toEqual(['o-soto-gari', 'ko-uchi-gari']);
    expect(Object.keys(out.notes).sort()).toEqual(['kesa-gatame', 'ude-hishigi-juji-gatame']);
    expect(out.reps).toEqual({ 'kesa-gatame': 1, 'ude-hishigi-juji-gatame': 1, 'o-soto-gari': 2, 'ko-uchi-gari': 1 });
  });

  it('잃는 데이터가 없다: 개수·복습 기록·진행 상태·설정·이름 없는 메모가 그대로다', () => {
    const v1 = v1Fixture();
    const out = migrateV1(v1, fallback());
    expect(out.cards).toHaveLength(v1.cards.length);
    expect(out.sessions).toHaveLength(v1.sessions.length);
    expect(out.reviewLog).toEqual(v1.reviewLog);
    expect(out.reviewProgress).toEqual(v1.reviewProgress);
    expect(out.settings.trainingWeekdays).toEqual([2, 4]);
    expect(out.sessions[1]?.unknownNotes).toEqual(['발로 걸었음']);
    expect(out.sessions[0]?.organizedAt).toBe('2026-12-01');
    // 사용자가 쓴 뒷면과 간격은 건드리지 않는다
    const memo = out.cards.find((c) => c.id === 'card-a-1');
    expect(memo).toMatchObject({ back: '다리 크게 벌려', step: 1, dueDate: '2026-12-03', memoDate: '2026-11-30' });
    expect(out.checkins).toEqual([]);
  });

  it('모르는 기술 ID는 버리지 않고 그대로 둔다', () => {
    const out = migrateV1(v1Fixture(), fallback());
    expect(out.cards.find((c) => c.id === 'card-x')?.techniqueId).toBe('not-a-technique');
  });

  it('기본 카드 문구는 현재 문구(해요체)로 바꾸고 복습 간격은 지킨다', () => {
    const out = migrateV1(v1Fixture(), fallback());
    const mental = out.cards.find((c) => c.id === 'seed-ukemi-mental-back');
    expect(mental?.front).toContain('해 보세요');
    expect(mental).toMatchObject({ step: 1, dueDate: '2026-12-07' });
    expect(out.cards.find((c) => c.id === 'seed-tech-osoto')?.techniqueId).toBe('o-soto-gari');
  });

  it('v1이 만든 순서 카드 앞면을 해요체로 바꾼다', () => {
    const out = migrateV1(v1Fixture(), fallback());
    expect(out.cards.find((c) => c.id === 'card-a-2')?.front).toBe('곁누르기를 4단계로 떠올려 보세요');
  });

  it('두 번 돌려도 결과가 같다(이미 v2면 그대로)', () => {
    const once = upgrade(v1Fixture(), fallback());
    const twice = upgrade(JSON.parse(JSON.stringify(once)), fallback());
    expect(twice).toEqual(once);
  });

  it('요약은 기본 카드를 세지 않는다', () => {
    expect(summarize(migrateV1(v1Fixture(), fallback()))).toEqual({ sessions: 2, cards: 4 });
  });
});

describe('키 단위 복구', () => {
  it('깨진 키 하나만 초기값으로 되돌리고 나머지는 살린다', () => {
    const broken = { ...v1Fixture(), cards: 'oops', reps: [1, 2] };
    const fb = fallback();
    const out = migrateV1(broken, fb);
    expect(out.cards).toEqual(fb.cards);
    expect(out.reps).toEqual({});
    expect(out.sessions).toHaveLength(2);
    expect(out.notes['kesa-gatame']).toHaveLength(1);
  });

  it('객체가 아니면 통째로 초기 상태', () => {
    const fb = fallback();
    expect(reconcile(null, fb)).toBe(fb);
    expect(reconcile([1, 2], fb)).toBe(fb);
  });

  it('수련 요일의 이상한 값을 걸러낸다', () => {
    const out = reconcile({ settings: { trainingWeekdays: [4, 2, 9, -1, '3', 2, 1.5] } }, fallback());
    expect(out.settings.trainingWeekdays).toEqual([2, 4]);
  });

  it('checkins의 이상한 항목을 걸러낸다', () => {
    const out = reconcile(
      {
        schemaVersion: 2,
        checkins: [{ date: '2026-12-04', answer: 'went' }, { date: 1 }, { date: 'x', answer: 'maybe' }],
      },
      fallback(),
    );
    expect(out.checkins).toEqual([{ date: '2026-12-04', answer: 'went' }]);
  });
});

describe('v2에 더한 키(사범님께 물을 것 · 영상 자동 재생)', () => {
  it('예전 v2 저장값에 없으면 빈 목록과 자동 재생 끔으로 채운다', () => {
    const old = { ...migrateV1(v1Fixture(), fallback()) } as Record<string, unknown>;
    delete old.questions;
    old.settings = { trainingWeekdays: [2, 4] };
    const out = upgrade(old, fallback());
    expect(out.questions).toEqual([]);
    expect(out.settings).toEqual({ trainingWeekdays: [2, 4], autoplayVideo: false });
    expect(out.sessions).toHaveLength(2);
  });

  it('v1에서 옮겨도 같은 기본값', () => {
    const out = migrateV1(v1Fixture(), fallback());
    expect(out.questions).toEqual([]);
    expect(out.settings.autoplayVideo).toBe(false);
  });

  it('자동 재생을 고른 값은 지킨다', () => {
    const out = reconcile({ schemaVersion: 2, settings: { trainingWeekdays: [], autoplayVideo: true } }, fallback());
    expect(out.settings.autoplayVideo).toBe(true);
    const off = reconcile({ schemaVersion: 2, settings: { trainingWeekdays: [], autoplayVideo: false } }, fallback());
    expect(off.settings.autoplayVideo).toBe(false);
    const odd = reconcile({ schemaVersion: 2, settings: { autoplayVideo: 'no' } }, fallback());
    expect(odd.settings.autoplayVideo).toBe(false);
  });

  it('질문의 이상한 항목과 겹친 ID를 걸러내고, 답 들은 날짜는 남긴다', () => {
    const good = { id: 'q1', techniqueId: 'o-soto-gari', text: '몇 단계까지 해도 돼요?', origin: 'guide', addedAt: '2026-12-07' };
    const out = reconcile(
      {
        schemaVersion: 2,
        questions: [
          good,
          { ...good, id: 'q2', answeredAt: '2026-12-09' },
          { ...good, id: 'q3', answeredAt: 'yesterday' },
          { ...good },
          { id: 'q4', techniqueId: 'x', text: '', addedAt: '2026-12-07' },
          { id: 'q5', techniqueId: 'x', text: '?', addedAt: 12 },
          'oops',
        ],
      },
      fallback(),
    );
    expect(out.questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    expect(out.questions[1]?.answeredAt).toBe('2026-12-09');
    expect(out.questions[2]?.answeredAt).toBeUndefined();
  });

  it('내 말로 적은 질문(origin mine)은 저장·불러오기와 백업 가져오기 뒤에도 mine이다(스펙 12 1-1)', () => {
    const mine = { id: 'q1', text: '맞잡기 전에 발은 어디에 둬요?', origin: 'mine', addedAt: '2026-12-16' };
    const withTech = { ...mine, id: 'q2', techniqueId: 'o-soto-gari' };
    const saved = JSON.parse(JSON.stringify({ ...fallback(), questions: [mine, withTech] }));
    const out = reconcile(saved, fallback());
    expect(out.questions).toEqual([mine, withTech]);
    const backup = parseBackup(JSON.stringify(createBackup(out)), fallback());
    expect(backup.ok && backup.state.questions.map((q) => q.origin)).toEqual(['mine', 'mine']);
    // 모르는 값은 여전히 guide로 읽는다
    const odd = reconcile({ schemaVersion: 2, questions: [{ ...mine, origin: 'other' }] }, fallback());
    expect(odd.questions[0]?.origin).toBe('guide');
  });
});

describe('옛 ID 표', () => {
  it('judo-log의 30개 ID가 전부 통합 DB에 있는 기술을 가리킨다', () => {
    const entries = Object.entries(LEGACY_TECHNIQUE_ID_MAP);
    expect(entries).toHaveLength(30);
    entries.forEach(([, next]) => expect(byId(next), next).toBeDefined());
    expect(new Set(entries.map(([, next]) => next)).size).toBe(30);
  });

  it('옛 ID와 새 ID가 겹치지 않는다(그대로인 것 제외)', () => {
    const ids = new Set(TECHNIQUES.map((t) => t.id));
    Object.entries(LEGACY_TECHNIQUE_ID_MAP).forEach(([old, next]) => {
      if (old !== next) expect(ids.has(old), old).toBe(false);
    });
  });
});

describe('대련 계획 키(6라운드, v2에 더한 키)', () => {
  it('계획 키가 없는 예전 데이터는 관찰 계획 하나를 활성으로 받는다', () => {
    const out = upgrade({ ...migrateV1(v1Fixture(), fallback()), plans: undefined, planChecks: undefined }, fallback());
    expect(out.plans).toHaveLength(1);
    expect(out.plans[0]).toMatchObject({ kind: 'observe', status: 'active', sentence: '어디서 얼어붙는지 봐 두기' });
    expect(out.planChecks).toEqual([]);
    expect(out.planOffWeeks).toEqual([]);
  });

  it('v1에서 옮겨도 관찰 계획으로 시작한다', () => {
    expect(migrateV1(v1Fixture(), fallback()).plans.map((p) => p.kind)).toEqual(['observe']);
  });

  it('깨진 계획·기록만 버리고, 활성이 둘이면 늦게 만든 것만 남긴다', () => {
    const base = fallback();
    const plan = (id: string, createdAt: string) => ({
      id,
      kind: 'moment',
      moment: 'move',
      shape: 'simple',
      techniqueId: 'seoi-nage',
      sentence: '한 판에 한 번 업어치기 걸어 보기',
      isEdited: false,
      createdAt,
      origin: 'builder',
      status: 'active',
      windowStart: createdAt.slice(0, 10),
      questionIds: ['q1', 3],
    });
    const out = reconcile(
      {
        ...base,
        plans: [plan('a', '2026-12-01T00:00:00Z'), plan('b', '2026-12-05T00:00:00Z'), { id: 'bad', kind: 'moment', moment: 'jump' }, plan('a', '2026-12-09T00:00:00Z')],
        planChecks: [
          { id: 'c1', planId: 'b', sessionId: 's', date: '2026-12-06', reach: 'tried', blankMoments: ['grip', 'nope'], editedIn: 'quick-log' },
          { id: 'c2', planId: 'b', sessionId: 's', date: '2026-12-06', reach: 'maybe', blankMoments: [] },
        ],
        planOffWeeks: ['2026-12-07', '2026-12-07', 'x'],
        questions: [{ id: 'q1', text: '잡기?', origin: 'template', moment: 'grip', planId: 'b', addedAt: '2026-12-05' }],
      },
      base,
    );
    expect(out.plans.map((p) => [p.id, p.status])).toEqual([
      ['a', 'replaced'],
      ['b', 'active'],
    ]);
    expect(out.plans[1]?.questionIds).toEqual(['q1']);
    expect(out.planChecks).toHaveLength(1);
    expect(out.planChecks[0]?.blankMoments).toEqual(['grip']);
    expect(out.planOffWeeks).toEqual(['2026-12-07']);
    expect(out.questions[0]).toEqual({ id: 'q1', text: '잡기?', origin: 'template', moment: 'grip', planId: 'b', addedAt: '2026-12-05' });
  });
});
