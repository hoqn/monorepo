import { describe, expect, it } from 'vitest';
import { TERMS } from '../../data/terms';
import { GLOSS_CATEGORIES, createTermMarker, type TermSegment } from '../glance';
import { GUIDE_FILE, guideFor } from '../../data/technique-guides';
import { guideItems, markItem } from '../guide-items';

// 기술 찾아보기 2차 3: 자세히 본문의 용어는 점선 밑줄 단추. 표시기 하나 안에서는 처음 나온 곳만(화면은 항목마다 새 표시기, 아래)
const ids = (segs: TermSegment[]) => segs.flatMap((s) => (typeof s === 'string' ? [] : [`${s.term.id}:${s.shown}`]));
const joined = (segs: TermSegment[]) => segs.map((s) => (typeof s === 'string' ? s : s.shown)).join('');

describe('createTermMarker', () => {
  it('글을 그대로 둔 채 용어 자리만 나눈다', () => {
    const mark = createTermMarker();
    const text = '구즈시로 상대를 앞으로 띄우고 끌어당기는 손을 놓지 않아요.';
    const segs = mark(text);
    expect(joined(segs)).toBe(text);
    expect(ids(segs)).toEqual(['kuzushi:구즈시', 'hikite:끌어당기는 손']);
  });

  it('한 섹션 안에서는 처음 나온 곳만(같은 글 안 두 번째도, 다음 글도 표시하지 않는다)', () => {
    const mark = createTermMarker();
    expect(ids(mark('무너뜨리기를 하고 다시 무너뜨리기를 해요.'))).toEqual(['kuzushi:무너뜨리기']);
    expect(ids(mark('여기서도 무너뜨리기예요.'))).toEqual([]);
  });

  it('섹션이 바뀌면(새 표시기) 다시 처음이다', () => {
    const a = createTermMarker();
    const b = createTermMarker();
    expect(ids(a('무너뜨리기'))).toHaveLength(1);
    expect(ids(b('무너뜨리기'))).toHaveLength(1);
  });

  it('다른 낱말의 일부는 표시하지 않는다(「맞잡기」 속 「잡기」)', () => {
    const mark = createTermMarker();
    expect(ids(mark('오른쪽 맞잡기 기준이에요.'))).toEqual([]);
  });

  it('조사가 붙어도 낱말로 본다', () => {
    expect(ids(createTermMarker()('구즈시를 먼저 해요'))).toEqual(['kuzushi:구즈시']);
  });

  it('풀이 칩과 같은 분류만(심판 구호 등 일상어와 겹치는 분류는 표시하지 않는다)', () => {
    const outside = TERMS.filter((t) => !GLOSS_CATEGORIES.has(t.category));
    const mark = createTermMarker();
    for (const t of outside) {
      expect(ids(mark(`${t.term} 해요`)).every((x) => !x.startsWith(`${t.id}:`))).toBe(true);
    }
  });

  it('용어가 없으면 글 한 조각 그대로', () => {
    expect(createTermMarker()('발을 크게 내딛어요.')).toEqual(['발을 크게 내딛어요.']);
  });
});

// 3차 써 보기 Z씨 결정 7: 자세히 본문의 밑줄은 항목(점 하나·단계 하나·한 줄)마다 처음 나온 곳
describe('항목마다 처음 나온 곳에 밑줄', () => {
  it('같은 칸이어도 다음 항목에서는 다시 밑줄(S씨: 「단계식 낙법」 · 「스스로 뒤로 낙법을 쳐요」)', () => {
    const guide = guideFor('ko-uchi-gari')!;
    const items = guideItems(guide).filter((i) => i.section === 'safety');
    const withUkemi = items.filter((i) => i.texts.some((t) => t.includes('낙법')));
    expect(withUkemi.length).toBeGreaterThanOrEqual(2);
    for (const i of withUkemi) {
      expect(markItem(i.texts).flat().some((s) => typeof s !== 'string' && s.term.id === 'ukemi')).toBe(true);
    }
  });

  it('한 항목 안에서는 처음 한 번만(제목과 본문을 합쳐)', () => {
    const segs = markItem(['낙법을 쳐요', '다시 낙법을 쳐요']);
    expect(segs.flat().filter((s) => typeof s !== 'string').map((s) => (s as { shown: string }).shown)).toEqual(['낙법']);
  });

  it('모든 가이드: 용어가 나오는 항목마다 그 용어 밑줄이 하나씩 있다', () => {
    for (const raw of GUIDE_FILE.guides) {
      for (const it of guideItems(raw)) {
        const marked = markItem(it.texts).flat().filter((s): s is Exclude<TermSegment, string> => typeof s !== 'string');
        const perTerm = new Map<string, number>();
        marked.forEach((m) => perTerm.set(m.term.id, (perTerm.get(m.term.id) ?? 0) + 1));
        expect([...perTerm.values()].every((n) => n === 1), `${raw.techniqueId} ${it.texts.join(' / ')}`).toBe(true);
      }
    }
  });
});
