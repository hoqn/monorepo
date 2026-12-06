import { describe, expect, it } from 'vitest';
import type { PlanCheck, PlanContent, PlanReach, SparringPlan } from '../../types';
import { byId } from '../../data/techniques';
import {
  EASIER_AFTER_STUCK_STREAK,
  NEXT_AFTER_TRIES,
  NO_CHANCE_STREAK,
  PLAN_WINDOW,
  RETURN_GAP_DAYS,
  assembleSentence,
  checksInWindow,
  commitPlan,
  createObservePlan,
  dismissSuggestion,
  easierSuggestion,
  editSentence,
  evaluatePlan,
  isLoopClosed,
  isPlanOffWeek,
  isSuggestionVisible,
  ladderPosition,
  lastCheckLine,
  lastReachedGrip,
  missingSlot,
  nextSuggestion,
  planForSession,
  planName,
  reachChoices,
  reachOutcome,
  recommendMoment,
  resumeAfterBreak,
  selectActivePlan,
  sentenceLength,
  setPlanOffThisWeek,
  suggestMoment,
  verdictCopy,
  type SuggestContext,
} from '../plan';
import { withJosa } from '../josa';
import { addDays } from '../date';

const TODAY = '2026-12-10';
const NOW = '2026-12-10T09:00:00';

const guide = (techniqueId: string, index = 0) => ({
  kind: 'guide' as const,
  techniqueId,
  field: 'trigger' as const,
  index,
  sourceIds: ['ijf-x'],
});

function plan(content: Partial<SparringPlan> & PlanContent, overrides: Partial<SparringPlan> = {}): SparringPlan {
  return {
    id: 'p1',
    sentence: assembleSentence(content),
    isEdited: false,
    createdAt: '2026-11-20T09:00:00',
    origin: 'builder',
    status: 'active',
    windowStart: '2026-11-20',
    questionIds: [],
    ...content,
    ...overrides,
  };
}

const MOVE: PlanContent = {
  kind: 'moment',
  moment: 'move',
  shape: 'full',
  techniqueId: 'o-uchi-gari',
  trigger: { text: '다리 넓게 벌어지면', origin: guide('o-uchi-gari') },
};

/** 날짜 하나씩 띄워 기록을 만든다(오래된 → 최근, 마지막이 오늘 이틀 전) */
function checks(planId: string, reaches: Array<PlanReach | null>, endDate = addDays(TODAY, -2), step = 3): PlanCheck[] {
  return reaches.map((reach, i) => ({
    id: `c${i}`,
    planId,
    sessionId: `s${i}`,
    date: addDays(endDate, -(reaches.length - 1 - i) * step),
    reach,
    blankMoments: [],
    editedIn: 'quick-log',
  }));
}

const ctx = (over: Partial<SuggestContext> = {}): SuggestContext => ({
  recentTried: [],
  usedTechniqueIds: [],
  ...over,
});

describe('판정 숫자는 상수 한 곳에 있다', () => {
  it('설계 7-2 값', () => {
    expect([PLAN_WINDOW, NEXT_AFTER_TRIES, EASIER_AFTER_STUCK_STREAK, NO_CHANCE_STREAK, RETURN_GAP_DAYS]).toEqual([
      3, 2, 2, 3, 14,
    ]);
  });
});

describe('이름·조사·길이', () => {
  it('planName: 별칭에 있는 도장 호칭만 줄인다', () => {
    const name = (id: string) => planName(byId(id)!);
    expect(name('o-uchi-gari')).toBe('안다리');
    expect(name('o-soto-gari')).toBe('밭다리');
    expect(name('uchi-mata')).toBe('허벅다리');
    expect(name('seoi-nage')).toBe('업어치기');
    // 「허리후리」는 「후리기」를 뗀 것이 아니라 안 쓴다
    expect(name('harai-goshi')).toBe('허리후리기');
    // 별칭이 없으면 그대로
    expect(name('ko-soto-gari')).toBe(byId('ko-soto-gari')!.ko);
  });

  it('withJosa: 받침 없음·ㄹ 받침은 「로」, 그 밖은 「으로」', () => {
    expect(withJosa('밭다리', '로')).toBe('밭다리로');
    expect(withJosa('발', '로')).toBe('발로');
    expect(withJosa('연결', '로')).toBe('연결로');
    expect(withJosa('뒤축', '로')).toBe('뒤축으로');
    expect(withJosa('○○', '로')).toBe('○○로');
    expect(withJosa('허리채기', '가')).toBe('허리채기가');
    expect(withJosa('발뒤축후리기', '는')).toBe('발뒤축후리기는');
    expect(withJosa('깃', '는')).toBe('깃은');
  });

  it('sentenceLength는 공백·문장부호를 뺀다', () => {
    // 설계서는 이 문장을 20자로 적었지만 실제로 세면 19자다. 기준(20)은 그대로 맞는다.
    expect(sentenceLength('깃 먼저 잡고, 오른쪽 앞으로 쏠리면 빗당겨치기')).toBe(19);
    expect(sentenceLength('다리 넓게 벌어지면 안다리')).toBe(11);
  });
});

describe('문장 조립(설계 2-1 꼴 10가지)', () => {
  const grip = { text: '깃 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-collar' } } as const;
  it.each<[string, PlanContent, string]>([
    ['grip full', { kind: 'moment', moment: 'grip', shape: 'full', grip }, '깃 먼저 잡기'],
    ['grip simple', { kind: 'moment', moment: 'grip', shape: 'simple' }, '한 손이라도 먼저 잡기'],
    ['move full + 잡기 머리', { ...MOVE, grip, hasGripHead: true }, '깃 먼저 잡고, 다리 넓게 벌어지면 안다리'],
    ['move full 머리 끔', { ...MOVE, grip, hasGripHead: false }, '다리 넓게 벌어지면 안다리'],
    [
      'move simple',
      { kind: 'moment', moment: 'move', shape: 'simple', techniqueId: 'seoi-nage' },
      '한 판에 한 번 업어치기 걸어 보기',
    ],
    [
      'chain full',
      { kind: 'moment', moment: 'chain', shape: 'full', techniqueId: 'o-uchi-gari', followTechniqueId: 'o-soto-gari' },
      '안다리 막히면 밭다리로',
    ],
    [
      'chain ask',
      { kind: 'moment', moment: 'chain', shape: 'ask', techniqueId: 'seoi-nage' },
      '업어치기 막히면 뭘로 잇는지 사범님께 묻기',
    ],
    [
      'defend full',
      {
        kind: 'moment',
        moment: 'defend',
        shape: 'full',
        techniqueId: 'uchi-mata',
        response: { text: '허리 낮추기', origin: { kind: 'mine' } },
      },
      '허벅다리 오면 허리 낮추기',
    ],
    [
      'defend ask',
      { kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' },
      '허벅다리 오는 장면, 사범님께 묻기',
    ],
    ['observe', { kind: 'observe' }, '어디서 하얘지는지 봐 두기'],
    ['return', { kind: 'return' }, '낙법과 기본 연결만'],
  ])('%s', (_, content, sentence) => {
    expect(assembleSentence(content)).toBe(sentence);
  });

  it('빈 칸은 ○○이고, 확정 전에 채울 칸을 알려 준다', () => {
    const empty: PlanContent = { kind: 'moment', moment: 'move', shape: 'full', techniqueId: 'o-uchi-gari' };
    expect(assembleSentence(empty)).toBe('○○ 안다리');
    expect(missingSlot(empty)).toBe('언제 걸지 골라 주세요');
    expect(missingSlot({ ...empty, shape: 'simple' })).toBeNull();
    expect(missingSlot(MOVE)).toBeNull();
    expect(missingSlot({ kind: 'moment', moment: 'chain', shape: 'ask', techniqueId: 'seoi-nage' })).toBeNull();
  });

  it('가이드 없는 기술은 이름 그대로 simple 꼴로 조립된다', () => {
    expect(assembleSentence({ kind: 'moment', moment: 'move', shape: 'simple', techniqueId: 'ko-soto-gari' })).toBe(
      `한 판에 한 번 ${byId('ko-soto-gari')!.ko} 걸어 보기`,
    );
  });
});

describe('회고 칩(설계 6-2)', () => {
  it('「걸었는데 막혔어요」도 성공으로 센다', () => {
    expect(reachOutcome('tried-blocked')).toBe('success');
    expect(reachOutcome('forgot')).toBe('stuck');
    expect(reachOutcome('no-chance')).toBe('uncounted');
    expect(reachOutcome(null)).toBe('uncounted');
  });

  it('simple 꼴에는 「신호가 안 보였어요」가 없다. 최대 6개', () => {
    const simple = reachChoices({ ...MOVE, shape: 'simple' }).map((c) => c.label);
    expect(simple).not.toContain('신호가 안 보였어요');
    expect(reachChoices(MOVE)).toHaveLength(6);
    expect(reachChoices({ kind: 'moment', moment: 'defend', shape: 'ask' }).map((c) => c.reach)).toEqual([
      'asked',
      'not-asked',
    ]);
  });
});

describe('사다리 판정(설계 7-5 표)', () => {
  const judge = (content: PlanContent, reaches: Array<PlanReach | null>) => {
    const p = plan(content);
    return evaluatePlan(p, checks(p.id, reaches), TODAY);
  };

  it('기록이 없으면 too-early', () => {
    expect(judge(MOVE, [])).toEqual({ kind: 'too-early', counted: 0 });
  });

  it('3일 중 2일 성공 → next (경계: 2일이면 넘고 1일이면 아니다)', () => {
    expect(judge(MOVE, ['tried-blocked', 'missed', 'tried'])).toEqual({ kind: 'next', successes: 2 });
    expect(judge(MOVE, ['tried', 'tried'])).toEqual({ kind: 'next', successes: 2 });
    expect(judge(MOVE, ['tried', 'froze', 'missed', 'tried']).kind).toBe('keep'); // 최근 3일: froze, missed, tried
  });

  it('창은 최근 3일만 본다: 오래전 성공 두 번으로 밀지 않는다', () => {
    expect(judge(MOVE, ['tried', 'tried', 'froze', 'tried-blocked', 'froze']).kind).toBe('keep');
  });

  it('최근 2일 연속 막힘 → easier, 이유는 많은 쪽', () => {
    expect(judge(MOVE, ['tried', 'froze', 'froze'])).toEqual({ kind: 'easier', reason: 'froze' });
    // 같은 수면 최근 것
    expect(judge({ kind: 'moment', moment: 'grip', shape: 'full' }, ['forgot', 'blank'])).toEqual({
      kind: 'easier',
      reason: 'blank',
    });
    // 1일만 막힘이면 아니다
    expect(judge(MOVE, ['froze']).kind).toBe('too-early');
  });

  it('세지 않는 날(그 순간이 안 왔어요)은 연속을 끊지 않는다', () => {
    expect(judge(MOVE, ['froze', 'no-chance', 'froze'])).toEqual({ kind: 'easier', reason: 'froze' });
    expect(judge(MOVE, ['froze', 'no-chance', 'tried'])).toEqual({ kind: 'keep', counted: 2 });
  });

  it('no-chance 3번 연속 → easier(no-chance)', () => {
    expect(judge(MOVE, ['no-chance', 'no-chance', 'no-chance'])).toEqual({ kind: 'easier', reason: 'no-chance' });
    expect(judge(MOVE, ['no-chance', 'no-chance']).kind).toBe('too-early');
  });

  it('ask 꼴에서 물어봤어요 → fill', () => {
    expect(judge({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' }, ['asked'])).toEqual({
      kind: 'fill',
    });
  });

  it('관찰 계획은 기록이 하나라도 있으면 pick(빈 배열이어도)', () => {
    const p = createObservePlan('o1', '2026-11-20T09:00:00');
    expect(evaluatePlan(p, [], TODAY).kind).toBe('too-early');
    const cs = checks('o1', [null]);
    expect(evaluatePlan(p, cs, TODAY)).toMatchObject({ kind: 'pick', moment: 'grip', reason: { kind: 'default' } });
    cs[0]!.blankMoments = ['defend', 'move'];
    expect(evaluatePlan(p, cs, TODAY)).toMatchObject({ kind: 'pick', moment: 'move', reason: { kind: 'blank' } });
  });

  it('복귀 계획은 사다리 판정을 하지 않는다', () => {
    expect(judge({ kind: 'return' }, ['froze', 'froze']).kind).toBe('keep');
  });
});

describe('창과 공백(복귀)', () => {
  it('창 시작 전·오늘 뒤·다른 계획의 기록은 세지 않는다', () => {
    const p = plan(MOVE, { windowStart: '2026-12-01' });
    const cs = [
      ...checks('p1', ['tried', 'tried'], '2026-11-28'),
      ...checks('other', ['tried', 'tried']),
      { ...checks('p1', ['tried'], '2026-12-12')[0]!, id: 'future' },
    ];
    expect(checksInWindow(p, cs, TODAY)).toEqual([]);
  });

  it('하루에 기록이 둘이면 나중에 고친 것 하나만 센다', () => {
    const p = plan(MOVE);
    const day = addDays(TODAY, -1);
    const cs = checks('p1', ['froze', 'tried'], day, 0);
    expect(checksInWindow(p, cs, TODAY).map((c) => c.reach)).toEqual(['tried']);
  });

  it('2주 넘게 비면 공백 전 기록은 세지 않는다: 쉬고 와서 「계속 막힘」으로 읽지 않는다', () => {
    const p = plan(MOVE, { windowStart: '2026-10-01' });
    // 공백 전 막힘 2번, 15일 공백 뒤 1번
    const before = checks('p1', ['froze', 'froze'], '2026-11-20');
    const after = checks('p1', ['tried'], '2026-12-05').map((c) => ({ ...c, id: 'after' }));
    expect(evaluatePlan(p, [...before, ...after], TODAY)).toEqual({ kind: 'too-early', counted: 1 });
  });

  it('마지막 기록이 2주 넘게 지났으면 제안을 띄우지 않는다(오래된 판정을 들고 오지 않는다)', () => {
    const p = plan(MOVE, { windowStart: '2026-10-01' });
    const stale = checks('p1', ['froze', 'froze'], '2026-11-20');
    expect(evaluatePlan(p, stale, TODAY).kind).toBe('too-early');
    // 경계: 13일 전이면 아직 센다
    expect(evaluatePlan(p, checks('p1', ['froze', 'froze'], addDays(TODAY, -13)), TODAY).kind).toBe('easier');
  });

  it('복귀해서 창을 옮기면 그 앞 기록은 판정에 안 들어간다', () => {
    const plans = resumeAfterBreak([plan(MOVE, { status: 'paused' })], 'p1', TODAY);
    expect(plans[0]).toMatchObject({ status: 'active', windowStart: TODAY });
    expect(evaluatePlan(plans[0]!, checks('p1', ['froze', 'froze']), TODAY).kind).toBe('too-early');
  });
});

describe('제안은 한 번만(설계 7-3)', () => {
  it('「한 번 더」 뒤에는 더 늦은 날 기록이 생길 때까지 숨긴다', () => {
    const cs = checks('p1', ['tried', 'tried']);
    const [p] = dismissSuggestion([plan(MOVE)], 'p1', addDays(TODAY, -1));
    const verdict = evaluatePlan(p!, cs, TODAY);
    expect(isSuggestionVisible(p!, verdict, cs)).toBe(false);
    const later = [...cs, { ...cs[0]!, id: 'later', date: TODAY }];
    expect(isSuggestionVisible(p!, evaluatePlan(p!, later, TODAY), later)).toBe(true);
  });

  it('keep·too-early는 제안이 없다', () => {
    expect(isSuggestionVisible(plan(MOVE), { kind: 'keep', counted: 2 }, [])).toBe(false);
    expect(verdictCopy(MOVE, { kind: 'too-early', counted: 0 })).toBeNull();
  });

  it('문구에 비율·「실패」·「연속 성공」이 없다', () => {
    const all = [
      verdictCopy(MOVE, { kind: 'next', successes: 2 }),
      ...(['froze', 'missed', 'forgot', 'blank', 'no-chance'] as const).map((reason) =>
        verdictCopy(MOVE, { kind: 'easier', reason }),
      ),
      verdictCopy(MOVE, { kind: 'fill' }),
    ];
    all.forEach((c) => expect(JSON.stringify(c)).not.toMatch(/%|실패|달성|아쉬|힘내/));
  });
});

describe('제안 후보(설계 7-4)', () => {
  const grip = { text: '깃 먼저 잡기', origin: { kind: 'preset', presetId: 'grip-collar' } } as const;

  it('next: grip → move(잡기 머리, 최근 걸어 본 기술)', () => {
    const s = nextSuggestion(
      { kind: 'moment', moment: 'grip', shape: 'full', grip },
      ctx({ recentTried: ['o-uchi-gari'] }),
    );
    expect(s?.content).toMatchObject({ moment: 'move', techniqueId: 'o-uchi-gari', hasGripHead: true, grip });
  });

  it('next: move → chain. 허용 목록에 있으면 그 연결, 없으면 ask 꼴', () => {
    expect(assembleSentence(nextSuggestion(MOVE, ctx())!.content)).toBe('안다리 막히면 밭다리로');
    const seoi = nextSuggestion({ ...MOVE, techniqueId: 'seoi-nage' }, ctx())!.content;
    expect(seoi).toMatchObject({ moment: 'chain', shape: 'ask' });
  });

  it('next: chain → defend(기록 없으면 빈 칸 ask), defend → 안 쓴 기술로 move', () => {
    expect(
      nextSuggestion({ kind: 'moment', moment: 'chain', shape: 'full', techniqueId: 'o-uchi-gari' }, ctx())?.content,
    ).toMatchObject({
      moment: 'defend',
      shape: 'ask',
      techniqueId: undefined,
    });
    const d = nextSuggestion(
      { kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' },
      ctx({ recentTried: ['o-uchi-gari', 'seoi-nage'], usedTechniqueIds: ['o-uchi-gari'] }),
    );
    expect(d?.content).toMatchObject({ moment: 'move', techniqueId: 'seoi-nage' });
  });

  it('easier: 이유별 첫 후보', () => {
    expect(assembleSentence(easierSuggestion(MOVE, 'froze', ctx())!.content)).toBe('한 판에 한 번 안다리 걸어 보기');
    expect(easierSuggestion({ ...MOVE, grip, hasGripHead: true }, 'forgot', ctx())?.content).toMatchObject({
      shape: 'full',
      hasGripHead: false,
    });
    expect(easierSuggestion(MOVE, 'no-chance', ctx())?.content).toMatchObject({ moment: 'grip', shape: 'simple' });
    expect(
      assembleSentence(
        easierSuggestion({ kind: 'moment', moment: 'grip', shape: 'full', grip }, 'blank', ctx())!.content,
      ),
    ).toBe('한 손이라도 먼저 잡기');
    // 더 쉬울 데가 없는 꼴
    expect(easierSuggestion({ kind: 'moment', moment: 'grip', shape: 'simple' }, 'blank', ctx())).toBeNull();
    expect(
      easierSuggestion({ kind: 'moment', moment: 'defend', shape: 'full', techniqueId: 'uchi-mata' }, 'froze', ctx())
        ?.content,
    ).toMatchObject({
      shape: 'ask',
    });
  });

  it('해낸 잡기 계획만 머리가 된다', () => {
    const g = plan({ kind: 'moment', moment: 'grip', shape: 'full', grip }, { id: 'g1' });
    expect(lastReachedGrip([g], checks('g1', ['missed']))).toBeUndefined();
    expect(lastReachedGrip([g], checks('g1', ['tried-blocked']))).toEqual(grip);
  });
});

describe('직접 넘기기·되돌리기와 계획 목록', () => {
  it('판정과 상관없이 넘길 수 있다. 넘기면 앞 계획은 graduated, 새 창이 열린다', () => {
    const before = [plan(MOVE)];
    const { plans, plan: next } = commitPlan(before, nextSuggestion(MOVE, ctx())!.content, {
      id: 'p2',
      now: NOW,
      origin: 'next',
    });
    expect(plans[0]).toMatchObject({ status: 'graduated', endedAt: TODAY });
    expect(next).toMatchObject({
      status: 'active',
      windowStart: TODAY,
      previousPlanId: 'p1',
      sentence: '안다리 막히면 밭다리로',
    });
    expect(selectActivePlan(plans)?.id).toBe('p2');
    expect(plans.filter((p) => p.status === 'active')).toHaveLength(1);
  });

  it('되돌리면(쉽게) 앞 계획은 replaced, 앞 기록은 새 계획 판정에 안 들어간다', () => {
    const old = checks('p1', ['froze', 'froze']);
    const { plans, plan: easier } = commitPlan([plan(MOVE)], easierSuggestion(MOVE, 'froze', ctx())!.content, {
      id: 'p2',
      now: NOW,
      origin: 'easier',
    });
    expect(plans[0]?.status).toBe('replaced');
    expect(evaluatePlan(easier, old, TODAY).kind).toBe('too-early');
  });

  it('문장을 고치면 isEdited, 조립 결과와 같으면 아니다', () => {
    const { plan: p } = commitPlan([], MOVE, {
      id: 'p2',
      now: NOW,
      origin: 'builder',
      editedSentence: '벌어지면 안다리',
    });
    expect(p).toMatchObject({ sentence: '벌어지면 안다리', isEdited: true, trigger: MOVE.trigger });
    const [same] = editSentence([p], 'p2', '다리 넓게 벌어지면 안다리');
    expect(same?.isEdited).toBe(false);
    expect(editSentence([p], 'p2', '   ')[0]?.sentence).toBe('벌어지면 안다리');
  });

  it('이번 주는 계획 없이: 활성 계획을 끝내고 그 주만 끈다', () => {
    const out = setPlanOffThisWeek([plan(MOVE)], [], TODAY);
    expect(selectActivePlan(out.plans)).toBeUndefined();
    expect(isPlanOffWeek(out.planOffWeeks, TODAY)).toBe(true);
    expect(isPlanOffWeek(out.planOffWeeks, addDays(TODAY, 7))).toBe(false);
  });

  it('사다리 위치는 글자로만', () => {
    expect(ladderPosition(MOVE)).toEqual({ step: 2, total: 4 });
    expect(ladderPosition({ kind: 'observe' })).toBeNull();
  });
});

describe('관찰 결과 → 첫 순간 추천', () => {
  it('하얘진 순간 중 사다리 가장 앞, 없으면 장면 꼬리표, 그것도 없으면 잡기', () => {
    const cs = checks('o1', [null, null]);
    cs[0]!.blankMoments = ['chain'];
    cs[1]!.blankMoments = ['defend', 'move'];
    expect(suggestMoment(cs).moment).toBe('move');
    expect(suggestMoment([], ['defend', 'grip', 'defend'])).toEqual({
      moment: 'defend',
      reason: { kind: 'scenes', count: 2, total: 3 },
    });
    expect(suggestMoment([])).toEqual({ moment: 'grip', reason: { kind: 'default' } });
  });

  it('recommendMoment: 4주 지난 기록은 안 쓰고 활성 계획의 순간으로', () => {
    const cs = checks('o1', [null], '2026-10-01');
    cs[0]!.blankMoments = ['defend'];
    expect(recommendMoment([plan(MOVE)], cs, TODAY)).toEqual({ moment: 'move', reason: { kind: 'active' } });
    expect(recommendMoment([], [], TODAY).moment).toBe('grip');
  });
});

describe('루프 닫힘(설계 8장)', () => {
  const session = { id: 's9', date: TODAY, techniqueIds: [], unknownNotes: [] };
  const check = (planId: string, reach: PlanReach | null): PlanCheck => ({
    id: 'c9',
    planId,
    sessionId: 's9',
    date: TODAY,
    reach,
    blankMoments: [],
    editedIn: 'quick-log',
  });

  it('계획이 있는 수련에서 칩 하나만 골라도 닫힌다', () => {
    expect(isLoopClosed(session, [plan(MOVE)], [check('p1', 'tried')])).toBe(true);
    expect(isLoopClosed(session, [plan(MOVE)], [check('p1', null)])).toBe(false);
    expect(isLoopClosed(session, [plan(MOVE)], [])).toBe(false);
  });

  it('관찰 계획은 순간 칩이 빈 배열이어도 닫힌다', () => {
    expect(isLoopClosed(session, [createObservePlan('o1', '2026-12-01T09:00:00')], [check('o1', null)])).toBe(true);
  });

  it('계획이 없는 수련은 닫히지 않는다(표시는 하지 않는다)', () => {
    expect(isLoopClosed(session, [], [])).toBe(false);
  });

  it('planForSession: 같은 날 기록을 연 뒤에 만든 계획은 그 수련의 계획이 아니다', () => {
    const morning = plan(MOVE, { id: 'old', createdAt: '2026-12-01T09:00:00', status: 'replaced', endedAt: TODAY });
    const evening = plan(MOVE, { id: 'new', createdAt: `${TODAY}T21:00:00` });
    expect(planForSession(TODAY, [morning, evening], `${TODAY}T20:00:00`)?.id).toBe('old');
    expect(planForSession(TODAY, [morning, evening], `${TODAY}T22:00:00`)?.id).toBe('new');
    // 끝난 계획은 끝난 날 뒤 수련에 안 붙는다
    expect(planForSession(addDays(TODAY, 1), [morning])).toBeUndefined();
  });
});

describe('카드 한 줄', () => {
  it('가장 최근 회고를 과거형 라벨로(횟수·비율 없이)', () => {
    const p = plan(MOVE);
    expect(lastCheckLine(p, [])).toBeNull();
    expect(lastCheckLine(p, checks('p1', ['froze', 'tried-blocked']))).toBe('지난 대련에서 걸었는데 막혔어요');
  });
});
