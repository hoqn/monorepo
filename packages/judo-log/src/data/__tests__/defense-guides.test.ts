import { describe, expect, it } from 'vitest';
import type { PlanContent, SparringPlan } from '../../types';
import { DEFENSE_FILE, classifyDefenseQuestion, defenseFor, defenseSources } from '../defense-guides';
import { DEFENSE_CUES } from '../defense-index';
import { GUIDE_SAFETY_LEVEL } from '../guide-index';
import { GUIDE_FILE, guideFor } from '../technique-guides';
import { shortNameOfSourceId } from '../source-names';
import { byId } from '../techniques';
import {
  assembleSentence,
  defendPlan,
  easierSuggestion,
  nextPlanChoices,
  nextSuggestion,
  planCaveats,
  sentenceLength,
} from '../../lib/plan';
import {
  commonResponseParts,
  defenseTriggerParts,
  isHighDefenseSafety,
  isHighSafety,
  questionsForPlan,
  responseDetail,
  responseParts,
} from '../../lib/plan-materials';
import { originLine } from '../../lib/origin-line';

const { guides, common, sources } = DEFENSE_FILE;
const ctx = { recentTried: [], usedTechniqueIds: [] };
const texts = (c: PlanContent) => questionsForPlan(c).map((q) => q.text);

describe('방어 가이드 원본(docs/content/defense-guides.json)', () => {
  it('기술 4개, 모든 항목의 출처를 찾을 수 있고 기존 출처와 ID가 겹치지 않는다', () => {
    expect(guides.map((g) => g.techniqueId)).toEqual(['o-soto-gari', 'seoi-nage', 'o-uchi-gari', 'ko-uchi-gari']);
    const old = new Set(GUIDE_FILE.sources.map((s) => s.id));
    sources.forEach((s) => expect(old.has(s.id)).toBe(false));
    const sourced = [
      ...common,
      ...guides.flatMap((g) => [
        ...g.signals,
        ...g.defenses,
        ...g.followUpsAgainstMe,
        ...g.counters,
        ...g.defenseTriggers,
        g.safety,
        ...(g.defenseCue !== null ? [g.defenseCue] : []),
      ]),
    ];
    sourced.forEach((x) => {
      expect(x.sourceIds.length).toBeGreaterThan(0);
      expect(defenseSources(x.sourceIds)).toHaveLength(new Set(x.sourceIds).size);
      x.sourceIds.forEach((id) => expect(shortNameOfSourceId(id), id).not.toBeNull());
    });
  });

  it('첫 화면용 기본 대응(defense-index.ts)이 원본의 defenseCue와 같다', () => {
    expect(Object.keys(DEFENSE_CUES)).toEqual(guides.map((g) => g.techniqueId));
    guides.forEach((g) => {
      const part = DEFENSE_CUES[g.techniqueId]!;
      expect(part.text).toBe(g.defenseCue!.phrase);
      expect(part.origin).toMatchObject({ kind: 'defense', field: 'cue', techniqueId: g.techniqueId });
      expect(part.origin).toHaveProperty('sourceIds', g.defenseCue!.sourceIds);
      expect('isAvoid' in part.origin).toBe(g.defenseCue!.kind === 'avoid');
    });
  });

  it('되치기는 내가 거는 기술이라 기존 가이드의 되치기와 방향이 반대다', () => {
    const own = defenseFor('ko-uchi-gari')!;
    expect(own.counters.map((c) => c.byTechniqueId)).toContain('hiza-guruma');
    // 기존 가이드에서는 같은 필드가 「내 기술을 되치기하는 상대의 기술」이다. 원본을 합쳐 넣지 않았다
    expect(guideFor('ko-uchi-gari')!.counters.map((c) => c.byTechniqueId)).not.toContain('hiza-guruma');
    guides
      .flatMap((g) => g.counters)
      .forEach((c) => {
        if (c.byTechniqueId !== null) expect(byId(c.byTechniqueId)).toBeDefined();
        expect(c).toHaveProperty('how');
        expect(c).not.toHaveProperty('howToAvoid');
      });
  });

  it('받는 쪽과 거는 쪽 안전 등급은 서로 덮어쓰지 않는다(업어치기)', () => {
    expect(isHighDefenseSafety('seoi-nage')).toBe(true);
    expect(isHighSafety('seoi-nage')).toBe(false);
    expect(GUIDE_SAFETY_LEVEL['seoi-nage']).toBe('normal');
    expect(isHighDefenseSafety('o-uchi-gari')).toBe(false);
  });
});

describe('공격받을 때 계획 재료', () => {
  it('뒤집어 읽은 신호는 표시가 붙고, 어떤 기술에서도 기본값이 되지 않는다', () => {
    guides.forEach((g) => {
      defenseTriggerParts(g.techniqueId).forEach((t, i) =>
        expect('isMirrored' in t.origin).toBe(g.defenseTriggers[i]!.basis === 'mirrored'),
      );
      const plan = defendPlan(g.techniqueId);
      expect(plan.shape).toBe('full');
      expect(plan.trigger).toBeUndefined();
      expect(nextSuggestion({ kind: 'moment', moment: 'chain' }, { ...ctx, topThrownBy: g.techniqueId })!.content).toEqual(
        plan,
      );
    });
  });

  it('문장: 신호를 안 고르면 「{기술} 오면」, 고르면 그 신호. 모두 한 호흡 안이다', () => {
    expect(assembleSentence(defendPlan('o-soto-gari'))).toBe('밭다리 오면 오른발 뒤로 빼기');
    const [first] = defenseTriggerParts('ko-uchi-gari');
    expect(assembleSentence({ ...defendPlan('ko-uchi-gari'), trigger: first })).toBe(
      '오른발 내딛는 순간, 오른발 띄우기',
    );
    guides.forEach((g) =>
      [undefined, ...defenseTriggerParts(g.techniqueId)].forEach((trigger) =>
        expect(sentenceLength(assembleSentence({ ...defendPlan(g.techniqueId), trigger }))).toBeLessThanOrEqual(20),
      ),
    );
  });

  it('「머리로 버티지 않기」는 하지 말 것이라고 함께 말한다. 확인 전 신호도 마찬가지다', () => {
    expect(planCaveats(defendPlan('seoi-nage'))).toEqual([
      '「머리로 버티지 않기」는 막는 동작이 아니라 하지 말 것이에요',
    ]);
    expect(planCaveats(defendPlan('o-soto-gari'))).toEqual([]);
    const mirrored = defenseTriggerParts('o-soto-gari')[1];
    expect(planCaveats({ ...defendPlan('o-soto-gari'), trigger: mirrored })).toEqual(['신호는 사범님 확인 전이에요']);
  });

  it('다음 계획 카드에서 바로 정할 때도 「하지 말 것」을 보인다', () => {
    const plan = { kind: 'moment', moment: 'chain', shape: 'ask', sentence: '?' } as SparringPlan;
    const [next] = nextPlanChoices(plan, { kind: 'next', successes: 2 }, { ...ctx, topThrownBy: 'seoi-nage' });
    expect(next).toMatchObject({ title: '업어치기 오면 머리로 버티지 않기' });
    expect(next!.note).toContain('하지 말 것');
  });

  it('자료가 없는 기술은 사범님께 묻기가 기본이고, 공통 원칙만 칩으로 준다', () => {
    expect(defendPlan('uchi-mata')).toMatchObject({ shape: 'ask' });
    expect(defenseTriggerParts('uchi-mata')).toEqual([]);
    expect(responseParts('uchi-mata')).toEqual(commonResponseParts());
    expect(commonResponseParts().map((p) => p.text)).toEqual(['몸 돌려 피하기', '허리 빼지 않기']);
    commonResponseParts().forEach((p) => {
      expect(common.map((c) => c.phrase)).toContain(p.text);
      expect(responseDetail(p)).not.toBeNull();
    });
  });

  it('출처 줄과 근거는 원본에서 온다', () => {
    const cue = defendPlan('o-uchi-gari').response;
    expect(originLine(cue!.origin)).toBe('출처 · 강도관');
    expect(responseDetail(cue)).toBe(defenseFor('o-uchi-gari')!.defenseCue!.detail);
  });

  it('한 단계 쉽게는 대응과 신호를 함께 비운다', () => {
    const trigger = defenseTriggerParts('o-uchi-gari')[0];
    const easier = easierSuggestion({ ...defendPlan('o-uchi-gari'), trigger }, 'froze', ctx)!.content;
    expect(easier).toMatchObject({ shape: 'ask', techniqueId: 'o-uchi-gari' });
    expect(easier.response).toBeUndefined();
    expect(easier.trigger).toBeUndefined();
  });
});

describe('공격받을 때 질문', () => {
  it('질문이 무엇에 대한 것인지(키워드 규칙 고정)', () => {
    expect(
      Object.fromEntries(guides.map((g) => [g.techniqueId, g.askInstructor.map(classifyDefenseQuestion)])),
    ).toEqual({
      'o-soto-gari': ['safety', 'signal', 'evade', 'safety', 'evade'],
      'seoi-nage': ['signal', 'evade', 'safety', 'evade', 'counter'],
      'o-uchi-gari': ['signal', 'evade', 'safety', 'evade'],
      'ko-uchi-gari': ['evade', 'counter', 'safety'],
    });
  });

  it('방어 가이드 질문이 앱 질문 틀보다 먼저다', () => {
    const q = questionsForPlan({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'o-uchi-gari' });
    expect(q).toEqual([
      {
        text: '안다리를 피하려고 왼발을 뒤로 뺄 때 타이밍은 언제예요?',
        origin: 'guide',
        techniqueId: 'o-uchi-gari',
        moment: 'defend',
      },
    ]);
    expect(texts({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' })).toEqual([
      '허벅다리걸기가 들어올 때 어떻게 막아요?',
    ]);
  });

  it('받는 쪽 안전 high면 안전 질문을 함께 담는다. 내 말로 써도 담는다', () => {
    const safety = [
      '제가 지금 대련에서 밭다리후리기를 받아도 되는 단계예요?',
      '밭다리가 깊이 들어왔을 때 어디까지 버티고 언제 낙법 쳐요?',
    ];
    expect(texts(defendPlan('o-soto-gari'))).toEqual([
      '밭다리가 올 때 오른발을 뒤로 빼서 피하는 연습을 해 봐도 돼요?',
      ...safety,
    ]);
    expect(
      texts({ ...defendPlan('o-soto-gari'), response: { text: '버티기', origin: { kind: 'mine' } } }),
    ).toEqual(safety);
  });

  it('뒤집어 읽은 신호를 고르면 낌새를 묻는 질문이 붙는다', () => {
    const [seen, mirrored] = defenseTriggerParts('seoi-nage');
    const ask = '업어치기로 들어올 때 미리 알아챌 수 있는 낌새가 있어요?';
    expect(texts({ ...defendPlan('seoi-nage'), trigger: mirrored })).toContain(ask);
    expect(texts({ ...defendPlan('seoi-nage'), trigger: seen })).not.toContain(ask);
  });
});
