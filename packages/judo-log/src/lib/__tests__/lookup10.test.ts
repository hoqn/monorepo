import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '../../data/techniques';
import { similarTechniques, unknownNameQuestion, choseongOf } from '../similar-names';
import { pairAsk, pickCandidates, stageSteps } from '../compare-pick';

describe('비슷한 이름(10차 2)', () => {
  it('모로떨어뜨리기 → 떨어뜨리기 기술들', () => {
    const names = similarTechniques('모로떨어뜨리기', TECHNIQUES).map((t) => t.ko);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => n.includes('떨어뜨리기'))).toBe(true);
  });
  it('받침·모음 하나 다른 이름', () => {
    expect(similarTechniques('업어치끼', TECHNIQUES)[0]?.ko).toBe('업어치기');
  });
  it('초성만', () => {
    expect(choseongOf('안다리후리기')).toBe('ㅇㄷㄹㅎㄹㄱ');
    expect(similarTechniques('ㅇㄷㄹㅎ', TECHNIQUES).map((t) => t.ko)).toContain('안다리후리기');
  });
  it('엉뚱한 말은 후보 없음', () => {
    expect(similarTechniques('qqqq', TECHNIQUES)).toEqual([]);
  });
  it('질문 틀', () => {
    expect(unknownNameQuestion(' 모로떨어뜨리기 ')).toBe('「모로떨어뜨리기」가 뭔지 여쭤보기');
    expect(unknownNameQuestion('발목걸기술')).toBe('「발목걸기술」이 뭔지 여쭤보기');
  });
});

describe('다른 기술과 비교(10차 1)', () => {
  const isTechnique = () => true;
  it('오늘 기록한 기술 → 최근 본 기술, 자기 자신·겹침 빼기', () => {
    const c = pickCandidates({
      today: '2026-12-21',
      sessions: [
        { id: 's1', date: '2026-12-21', techniqueIds: ['o-uchi-gari', 'o-soto-gari'], unknownNotes: [] },
        { id: 's0', date: '2026-12-18', techniqueIds: ['seoi-nage'], unknownNotes: [] },
      ],
      recentViews: ['o-soto-gari', 'seoi-nage', 'o-uchi-gari', 'ko-uchi-gari'],
      excludeId: 'o-uchi-gari',
      isTechnique,
    });
    expect(c).toEqual({ today: ['o-soto-gari'], recent: ['seoi-nage', 'ko-uchi-gari'] });
  });
  it('단계를 머리말별로', () => {
    expect(stageSteps(['무너뜨리기(구즈시): a', '짓기(쓰쿠리) 1: b', '짓기 2: c', '걸기(가케): d', '마무리: e'])).toEqual({
      무너뜨리기: ['무너뜨리기(구즈시): a'],
      짓기: ['짓기(쓰쿠리) 1: b', '짓기 2: c'],
      걸기: ['걸기(가케): d'],
    });
  });
  it('단계 머리말 떼기', async () => {
    const { withoutStageHead } = await import('../compare-pick');
    expect(withoutStageHead('무너뜨리기(구즈시): 상대를 당겨요.')).toBe('상대를 당겨요.');
    expect(withoutStageHead('짓기(쓰쿠리) 1: 오른발')).toBe('1. 오른발');
    expect(withoutStageHead('짓기 2: 두 무릎')).toBe('2. 두 무릎');
    expect(withoutStageHead('마무리: 끝')).toBe('마무리: 끝');
  });
  it('짝 질문', () => {
    expect(pairAsk('안다리후리기', '밭다리후리기')).toBe('안다리후리기와 밭다리후리기는 어떻게 달라요?');
  });
});

describe('장면 칩(10차 7·8)과 구간 반복(10차 6)', () => {
  it('가까이 장면은 화면 이름만 바꾼다(5자 이내)', async () => {
    const { SCENE_DISPLAY_LABEL, DISPLAY_LABEL_MAX, SCENE_LABELS, markDisplayLabel } = await import('../youtube');
    expect(markDisplayLabel('발 가까이')).toBe('발 크게');
    expect(markDisplayLabel('짓기')).toBe('짓기');
    Object.entries(SCENE_DISPLAY_LABEL).forEach(([from, to]) => {
      expect(SCENE_LABELS).toContain(from);
      expect([...to].length).toBeLessThanOrEqual(DISPLAY_LABEL_MAX);
    });
    // 「가까이」 이름은 모두 바꿔 보인다
    SCENE_LABELS.filter((l) => l.includes('가까이')).forEach((l) => expect(SCENE_DISPLAY_LABEL[l]).toBeDefined());
  });
  it('짓기→걸기 구간', async () => {
    const { repeatRangeFor, REPEAT_TAIL_S } = await import('../youtube');
    expect(
      repeatRangeFor([
        { at: 27.5, label: '짓기', kind: 'step' },
        { at: 28, label: '걸기', kind: 'step' },
      ]),
    ).toEqual({ start: 27.5, end: 28 + REPEAT_TAIL_S });
    expect(repeatRangeFor([{ at: 13, label: '걸기', kind: 'step' }])).toBeUndefined();
  });
});

describe('단계 카드(10차 4)', () => {
  it('가이드 단계가 있으면 그 단계·수로, 없으면 표준 단계', async () => {
    const { stepCardView } = await import('../step-card-view');
    const { byId } = await import('../../data/techniques');
    const { guideFor } = await import('../../data/technique-guides');
    const ouchi = byId('o-uchi-gari')!;
    const guideSteps = guideFor('o-uchi-gari')!.entry.steps;
    const view = stepCardView(ouchi, guideSteps);
    expect(view.steps.length).toBe(guideSteps.length);
    expect(view.steps[0]?.startsWith('무너뜨리기')).toBe(true);
    expect(view.front).toBe(`안다리후리기를 ${guideSteps.length}단계로 떠올려 보세요`);
    expect(stepCardView(ouchi, undefined).steps).toEqual(ouchi.steps);
  });
  it('카드 종류 이름은 정리 끝과 같은 「단계」', async () => {
    const { CARD_TYPE_LABEL } = await import('../../data/card-tone');
    const { madeKindsLine } = await import('../organize');
    expect(CARD_TYPE_LABEL['순서']).toBe('단계');
    expect(madeKindsLine([{ id: 'c', type: '순서', front: '', step: 0, dueDate: '2026-12-22' } as never])).toBe('단계 1장');
  });
});
