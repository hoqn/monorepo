import { describe, expect, it } from 'vitest';
import type { PlanContent } from '../../types';
import { guideFor } from '../../data/technique-guides';
import { BLOCK_CHAINS } from '../plan';
import { originLine } from '../origin-line';
import {
  STANDING_GUIDE_IDS,
  cuePart,
  followChoices,
  isHighSafety,
  moveTechniqueOrder,
  questionsForPlan,
  triggerParts,
} from '../plan-materials';

describe('계획 재료는 가이드 원문에서만 온다', () => {
  it('서서 하는 기술 25개(배대뒤치기·한팔업어치기·업어떨어뜨리기·밭다리걸기·모두걸기·발뒤축후리기·허리튀기·허리돌리기·옆으로떨어뜨리기·어깨로메치기·안오금띄기·오금대떨어뜨리기 포함), 누르기 6개·조르기 3개·꺾기 2개는 뺀다', () => {
    expect(STANDING_GUIDE_IDS).toHaveLength(25);
    expect(STANDING_GUIDE_IDS).toContain('tomoe-nage');
    [
      'kesa-gatame',
      'kata-gatame',
      'tate-shiho-gatame',
      'nami-juji-jime',
      'hadaka-jime',
      'okuri-eri-jime',
      'ude-hishigi-juji-gatame',
      'ude-garami',
    ].forEach((id) =>
      expect(STANDING_GUIDE_IDS).not.toContain(id),
    );
  });

  it('신호 칩은 triggers[].phrase 그대로, 출처 꼬리표가 붙는다', () => {
    const parts = triggerParts('seoi-nage');
    expect(parts.map((p) => p.text)).toEqual(guideFor('seoi-nage')!.triggers.map((t) => t.phrase));
    expect(parts[0]?.origin).toMatchObject({ kind: 'guide', techniqueId: 'seoi-nage', field: 'trigger', index: 0 });
  });

  it('가이드 없는 기술은 신호·힘 줄 곳이 비어 있다(지어내지 않는다)', () => {
    expect(triggerParts('ko-soto-gake')).toEqual([]);
    expect(cuePart('ko-soto-gake')).toBeUndefined();
    expect(cuePart('de-ashi-harai')).toBeUndefined(); // cue가 null인 가이드
    expect(cuePart('o-uchi-gari')?.text).toBe('깊이 디뎌 크게 후리기');
  });

  it('「막히면」 연결 허용 목록은 가이드의 how에 「막으면」이 있는 연결과 같고 출처도 같다', () => {
    BLOCK_CHAINS.forEach((c) => {
      const combo = guideFor(c.from)!.combinations[c.index]!;
      expect(combo.toTechniqueId).toBe(c.to);
      expect(combo.direction).toBe('to');
      expect(combo.how).toMatch(/막으면|막으며/);
      expect(combo.sourceIds).toEqual(c.sourceIds);
    });
    expect(followChoices('o-uchi-gari').map((f) => f.to)).toEqual(['o-soto-gari', 'seoi-nage']);
    expect(followChoices('seoi-nage')).toEqual([]);
  });

  it('출처 줄', () => {
    expect(originLine(triggerParts('o-uchi-gari')[0]?.origin)).toBe('출처 · 국제유도연맹');
    expect(originLine({ kind: 'mine' })).toBe('내가 쓴 말');
    expect(originLine({ kind: 'preset', presetId: 'grip-collar' })).toBeNull();
  });

  it('기술 칩 순서: 최근 4주 태그 → 입문 → 나머지. 가이드 없는 태그는 빠진다', () => {
    const order = moveTechniqueOrder(
      [
        { id: 'a', date: '2026-12-01', techniqueIds: ['tai-otoshi', 'ko-soto-gake'], unknownNotes: [] },
        { id: 'b', date: '2026-12-08', techniqueIds: ['tai-otoshi', 'uchi-mata'], unknownNotes: [] },
        { id: 'c', date: '2026-10-01', techniqueIds: ['de-ashi-harai'], unknownNotes: [] },
      ],
      '2026-12-10',
    );
    expect(order.slice(0, 2)).toEqual(['tai-otoshi', 'uchi-mata']);
    expect(order).toHaveLength(25);
    expect(order).not.toContain('ko-soto-gake');
  });
});

describe('계획과 함께 담기는 질문(설계 2-6)', () => {
  const texts = (c: PlanContent) => questionsForPlan(c).map((q) => `${q.origin}:${q.text}`);

  it('잡기: 어느 쪽이 맞는지는 묻는다(기술 없음)', () => {
    const q = questionsForPlan({ kind: 'moment', moment: 'grip', shape: 'full' });
    expect(q).toEqual([
      {
        text: '저는 소매와 깃 중 무엇을 먼저 잡는 게 좋아요?',
        origin: 'template',
        techniqueId: undefined,
        moment: 'grip',
      },
    ]);
  });

  it('move: 가이드 신호를 골랐으면 질문 없음, 신호 없이면 가이드 질문 → 없으면 틀', () => {
    const trigger = triggerParts('o-uchi-gari')[0]!;
    expect(texts({ kind: 'moment', moment: 'move', shape: 'full', techniqueId: 'o-uchi-gari', trigger })).toEqual([]);
    expect(texts({ kind: 'moment', moment: 'move', shape: 'simple', techniqueId: 'hiza-guruma' })).toEqual([
      'guide:무릎대돌리기는 대련에서 언제 걸면 잘 들어가요?',
    ]);
    expect(texts({ kind: 'moment', moment: 'move', shape: 'simple', techniqueId: 'ko-soto-gake' })).toEqual([
      'template:발뒤축걸기는 대련에서 언제 걸면 잘 들어가요?',
    ]);
  });

  it('chain ask: 가이드의 「막혔을 때」 질문', () => {
    expect(texts({ kind: 'moment', moment: 'chain', shape: 'ask', techniqueId: 'seoi-nage' })).toEqual([
      'guide:업어치기가 막혔을 때 바로 이어 갈 기술은 뭐가 좋아요?',
    ]);
  });

  it('defend ask: 틀 질문', () => {
    expect(texts({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'uchi-mata' })).toEqual([
      'template:허벅다리걸기가 들어올 때 어떻게 막아요?',
    ]);
  });

  it('위험 기술 3개는 막지 않고 안전 질문을 붙인다', () => {
    ['o-soto-gari', 'harai-goshi', 'uchi-mata'].forEach((id) => expect(isHighSafety(id)).toBe(true));
    const trigger = triggerParts('uchi-mata')[0]!;
    expect(texts({ kind: 'moment', moment: 'move', shape: 'full', techniqueId: 'uchi-mata', trigger })).toEqual([
      'guide:제가 허벅다리걸기를 배워도 되는 단계인지 봐 주실 수 있어요?',
    ]);
    // chain의 잇는 기술이 위험 기술이어도
    expect(
      texts({
        kind: 'moment',
        moment: 'chain',
        shape: 'full',
        techniqueId: 'o-uchi-gari',
        followTechniqueId: 'o-soto-gari',
      }),
    ).toEqual(['guide:제가 지금 밭다리후리기 받는 낙법 몇 단계까지 해도 돼요?']);
    // 상대가 거는 기술(defend)에는 내가 거는 쪽 안전 질문을 붙이지 않는다(받는 쪽 질문은 defense-guides.test.ts)
    expect(texts({ kind: 'moment', moment: 'defend', shape: 'ask', techniqueId: 'o-soto-gari' })).not.toContain(
      'guide:제가 지금 밭다리후리기 받는 낙법 몇 단계까지 해도 돼요?',
    );
  });
});
