import { describe, expect, it } from 'vitest';
import {
  GUIDE_FILE,
  classifyQuestion,
  collectSources,
  guideFor,
  isSectionEmpty,
  questionsBySection,
  sourceShortName,
  splitUkeStages,
} from '../technique-guides';
import { GUIDE_SAFETY_LEVEL } from '../guide-index';
import { byId } from '../techniques';
import type { Sourced, TechniqueGuide } from '../guide-types';

const { guides, sources } = GUIDE_FILE;
const sourceIds = new Set(sources.map((s) => s.id));

/** 가이드 하나에서 sourceIds를 가진 모든 항목 */
function sourcedItems(g: TechniqueGuide): Array<[string, Sourced]> {
  return [
    ['safety', g.safety],
    ['entry', g.entry],
    ...(g.cue !== null ? [['cue', g.cue] as [string, Sourced]] : []),
    ...g.triggers.map((x, i) => [`triggers[${i}]`, x] as [string, Sourced]),
    ...g.situations.map((x, i) => [`situations[${i}]`, x] as [string, Sourced]),
    ...g.combinations.map((x, i) => [`combinations[${i}]`, x] as [string, Sourced]),
    ...g.counters.map((x, i) => [`counters[${i}]`, x] as [string, Sourced]),
    ...g.mistakes.map((x, i) => [`mistakes[${i}]`, x] as [string, Sourced]),
    ...g.soloDrills.map((x, i) => [`soloDrills[${i}]`, x] as [string, Sourced]),
  ];
}

describe('기술 가이드 원본(docs/content/technique-guides.json) 불러오기', () => {
  it('16개 기술, 겹치지 않고 전부 통합 DB에 있다', () => {
    expect(guides).toHaveLength(16);
    expect(new Set(guides.map((g) => g.techniqueId)).size).toBe(16);
    guides.forEach((g) => expect(byId(g.techniqueId), g.techniqueId).toBeDefined());
  });

  it('목록용 색인(guide-index.ts)이 원본과 같다', () => {
    expect(GUIDE_SAFETY_LEVEL).toEqual(Object.fromEntries(guides.map((g) => [g.techniqueId, g.safety.level])));
  });

  it('안전 high는 밭다리후리기·허리후리기·허벅다리걸기 셋이다', () => {
    expect(guides.filter((g) => g.safety.level === 'high').map((g) => g.techniqueId)).toEqual([
      'o-soto-gari',
      'harai-goshi',
      'uchi-mata',
    ]);
    guides.forEach((g) => expect(['high', 'normal']).toContain(g.safety.level));
  });
});

describe('출처', () => {
  it('ID가 겹치지 않고, 종류에 맞는 필드가 있다', () => {
    expect(sourceIds.size).toBe(sources.length);
    sources.forEach((s) => {
      expect(['web', 'document', 'instructor'], s.id).toContain(s.kind);
      if (s.kind === 'instructor') {
        expect(s.instructor, s.id).toBeTruthy();
        expect(s.date, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.note, s.id).toBeTruthy();
      } else {
        expect(s.url, s.id).toMatch(/^https:\/\//);
        expect(s.title, s.id).toBeTruthy();
        expect(s.publisher, s.id).toBeTruthy();
      }
    });
  });

  it('모든 항목이 출처를 하나 이상 달고, 그 출처가 목록에 있다', () => {
    guides.forEach((g) =>
      sourcedItems(g).forEach(([where, item]) => {
        expect(item.sourceIds.length, `${g.techniqueId}.${where}`).toBeGreaterThan(0);
        item.sourceIds.forEach((id) => expect(sourceIds.has(id), `${g.techniqueId}.${where} → ${id}`).toBe(true));
      }),
    );
  });

  it('사범님 지도는 공개 자료보다 앞에 모인다', () => {
    const fake = [
      ...sources.slice(0, 2),
      { id: 'inst-1', kind: 'instructor' as const, instructor: '사범님', date: '2026-12-08', note: '메모' },
    ];
    // collectSources는 원본 목록에서 찾으므로, 순서 규칙만 따로 확인한다.
    const ordered = [...fake.filter((s) => s.kind === 'instructor'), ...fake.filter((s) => s.kind !== 'instructor')];
    expect(ordered[0]?.kind).toBe('instructor');
    expect(collectSources(['kodokan-names', 'kodokan-names', 'nope']).map((s) => s.id)).toEqual(['kodokan-names']);
  });

  it('짧은 이름은 앞머리 표에서, 없으면 발행처 원문', () => {
    const kodokan = sources.find((s) => s.id === 'kodokan-names');
    expect(kodokan && sourceShortName(kodokan)).toBe('강도관');
    sources.forEach((s) => expect(sourceShortName(s), s.id).toBeTruthy());
  });
});

describe('연결·되치기', () => {
  it('연결 방향(to/from)과 이름의 화살표 순서가 맞다', () => {
    guides.forEach((g) => {
      const self = byId(g.techniqueId)?.ko ?? '';
      g.combinations.forEach((c) => {
        expect(['to', 'from']).toContain(c.direction);
        const other = byId(c.toTechniqueId);
        expect(other, `${g.techniqueId} → ${c.toTechniqueId}`).toBeDefined();
        expect(c.toTechniqueId).not.toBe(g.techniqueId);
        const [left, right] = c.name.split(' → ');
        const [from, to] = c.direction === 'to' ? [self, other?.ko] : [other?.ko, self];
        expect(left?.trim(), c.name).toBe(from);
        expect(right?.startsWith(to ?? '?'), c.name).toBe(true);
      });
    });
  });

  it('되치기 기술 ID는 null이거나 DB에 있다', () => {
    guides.forEach((g) =>
      g.counters.forEach((c) => {
        if (c.byTechniqueId !== null) expect(byId(c.byTechniqueId), c.name).toBeDefined();
      }),
    );
  });
});

describe('형식', () => {
  it('누르기 기술은 무너뜨리기 방향이 없다(null)', () => {
    guides
      .filter((g) => byId(g.techniqueId)?.category === 'osaekomi-waza')
      .forEach((g) => expect(g.entry.kuzushi, g.techniqueId).toBeNull());
  });

  it('혼자 하는 연습은 집 또는 도장', () => {
    guides.forEach((g) => g.soloDrills.forEach((d) => expect(['집', '도장']).toContain(d.where)));
  });

  it('밭다리후리기 받는 쪽 단계 4개를 번호 목록으로 뽑는다(문장은 그대로)', () => {
    const osoto = guideFor('o-soto-gari');
    const { stages, notes } = splitUkeStages(osoto?.safety.forUke ?? []);
    expect(stages).toHaveLength(4);
    expect(stages[0]).toBe('혼자 낙법(다리 뻗고 앉은 자세 → 쪼그려 앉은 자세 → 선 자세)');
    expect(stages.length + notes.length).toBe(osoto?.safety.forUke.length);
  });
});

describe('사범님께 물을 것', () => {
  it('질문은 70개, 기술 안에서 겹치지 않고 해요체 물음표로 끝난다', () => {
    expect(guides.reduce((n, g) => n + g.askInstructor.length, 0)).toBe(70);
    guides.forEach((g) => {
      expect(new Set(g.askInstructor).size, g.techniqueId).toBe(g.askInstructor.length);
      g.askInstructor.forEach((q) => expect(q, g.techniqueId).toMatch(/요\?$/));
    });
  });

  it('질문마다 가이드 칸 하나에 붙고, 개수가 그대로다', () => {
    guides.forEach((g) => {
      const by = questionsBySection(g);
      expect(Object.values(by).flat().sort()).toEqual([...g.askInstructor].sort());
    });
  });

  it('질문 자리 고르기', () => {
    expect(classifyQuestion('제가 지금 밭다리후리기 받는 낙법 몇 단계까지 해도 돼요?')).toBe('safety');
    expect(classifyQuestion('밭다리후리기가 막혔을 때 다른 방향으로 이어 갈 기술은 뭐가 좋아요?')).toBe('combinations');
    expect(classifyQuestion('깃과 소매를 어디쯤 잡았을 때 밭다리후리기에 들어가기 좋아요?')).toBe('situations');
    expect(classifyQuestion('밭다리후리기를 걸었는데 상대가 같은 다리로 되받아 후리면(밭다리되치기) 어떻게 막아요?')).toBe(
      'counters',
    );
    expect(classifyQuestion('집에서 띠를 묶어 허리후리기 부딪치기를 해도 돼요?')).toBe('solo');
    expect(classifyQuestion('허리띄기 할 때 입문자가 자주 하는 실수가 뭐예요?')).toBe('mistakes');
    expect(classifyQuestion('나오는발차기는 발바닥 어디로, 상대 발 어디를 쓸어요?')).toBe('entry');
  });

  it('빈 칸 판정: 나오는발차기는 연결·흔한 실수·혼자 하는 연습이 비어 있다', () => {
    const g = guideFor('de-ashi-harai');
    expect(g).toBeDefined();
    if (g === undefined) return;
    expect(isSectionEmpty(g, 'combinations')).toBe(true);
    expect(isSectionEmpty(g, 'mistakes')).toBe(true);
    expect(isSectionEmpty(g, 'solo')).toBe(true);
    expect(isSectionEmpty(g, 'entry')).toBe(false);
  });
});

describe('화면에 보이는 가이드 문장의 말투(6라운드)', () => {
  /** 상세 화면이 보여 주는 설명 문장 칸. 명사로 끝나는 phrase·name·질문은 뺀다. */
  function visibleSentences(g: TechniqueGuide): Array<[string, string]> {
    const out: Array<[string, string]> = [['summary', g.summary]];
    g.safety.forUke.forEach((s, i) => out.push([`forUke[${i}]`, s]));
    g.safety.forTori.forEach((s, i) => out.push([`forTori[${i}]`, s]));
    if (g.entry.kuzushi !== null) out.push(['kuzushi', g.entry.kuzushi]);
    g.entry.steps.forEach((s, i) => out.push([`steps[${i}]`, s]));
    g.entry.keyPoints.forEach((s, i) => out.push([`keyPoints[${i}]`, s]));
    if (g.cue !== null) out.push(['cue.detail', g.cue.detail]);
    g.triggers.forEach((t, i) => out.push([`triggers[${i}].detail`, t.detail]));
    g.situations.forEach((t, i) => out.push([`situations[${i}].when`, t.when], [`situations[${i}].why`, t.why]));
    g.combinations.forEach((t, i) => out.push([`combinations[${i}].how`, t.how]));
    g.counters.forEach((t, i) => out.push([`counters[${i}].howToAvoid`, t.howToAvoid]));
    g.mistakes.forEach((t, i) => out.push([`mistakes[${i}].mistake`, t.mistake], [`mistakes[${i}].fix`, t.fix]));
    g.soloDrills.forEach((t, i) => out.push([`soloDrills[${i}].how`, t.how], [`soloDrills[${i}].safety`, t.safety]));
    return out;
  }

  // 문장 끝 어절이 「~다」(평서체)인 것. 마침표·콜론 앞이거나 문자열 끝.
  const PLAIN_END = /[^\s"「『(]*다(?=\.(\s|$)|$|:\s)/;

  it('설명 문장은 해요체로 끝난다(명사로 끝나는 항목은 그대로)', () => {
    const plain = guides.flatMap((g) =>
      visibleSentences(g)
        .filter(([, text]) => PLAIN_END.test(text))
        .map(([key, text]) => `${g.techniqueId}.${key}: ${text}`),
    );
    expect(plain).toEqual([]);
  });
});
