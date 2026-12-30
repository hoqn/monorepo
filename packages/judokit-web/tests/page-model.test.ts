/** 표시 모델 규칙: 빈 칸 숨기기, 금지 기술, 안전 순서, 글이 데이터에서만 온다 */
import { describe, expect, it } from 'vitest';
import { byId, TECHNIQUES } from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { buildTechniquePage, plain } from '../src/lib/technique-page';

const page = (id: string) => buildTechniquePage(byId(id)!);

describe('기술 페이지 모델', () => {
  it('금지 기술은 단계를 보이지 않는다', () => {
    const p = page('ashi-garami');
    expect(p.isForbidden).toBe(true);
    expect(p.steps).toEqual([]);
    expect(p.kuzushi).toBeNull();
  });

  it('안전은 두 쪽 모두 데이터 줄 그대로 전부 싣는다', () => {
    for (const t of TECHNIQUES) {
      const g = guideFor(t.id);
      const p = buildTechniquePage(t);
      if (!g || !p.safety) continue;
      const total = p.safety.ukeStages.length + p.safety.ukeNotes.length;
      expect(total, t.id).toBe(g.safety.forUke.length);
      expect(p.safety.tori.length, t.id).toBe(g.safety.forTori.length);
    }
  });

  it('빈 섹션은 모델에서 빠진다 (띄어치기)', () => {
    const p = page('uki-otoshi');
    expect(p.mistakes).toEqual([]);
    expect(p.combinations).toEqual([]);
    expect(p.counters).toEqual([]);
    expect(p.drills).toEqual([]);
    expect(p.defense).toBeNull();
  });

  it('연결·되치기 링크는 있는 기술 페이지만 가리킨다', () => {
    for (const t of TECHNIQUES) {
      const p = buildTechniquePage(t);
      for (const c of [...p.combinations, ...p.counters]) {
        if (c.href) expect(byId(c.href.split('/')[2] as string), c.href).toBeDefined();
      }
    }
  });

  it('출처 번호는 목록에 있는 출처만', () => {
    for (const t of TECHNIQUES) {
      const p = buildTechniquePage(t);
      const ns = new Set(p.sources.map((s) => s.n));
      const all = [
        ...(p.safety?.refs ?? []),
        ...p.entryRefs,
        ...p.mistakes.flatMap((m) => m.refs),
        ...p.situations.flatMap((m) => m.refs),
        ...p.combinations.flatMap((m) => m.refs),
        ...p.counters.flatMap((m) => m.refs),
      ];
      for (const r of all) expect(ns.has(r.n), `${t.id} ${r.n}`).toBe(true);
    }
  });

  it('요약은 가이드 원문에서 괄호 속 한자만 숨긴 것', () => {
    const p = page('o-soto-gari');
    expect(plain(p.summary!)).toBe(guideFor('o-soto-gari')!.summary);
  });

  it('밭다리후리기 단계는 영상 짓기·걸기 시각과 이어진다', () => {
    const p = page('o-soto-gari');
    expect(p.steps.map((s) => s.mark?.at ?? null)).toEqual([null, 12.5, 13, null]);
  });
});

describe('출처 주소와 PDF 쪽', () => {
  it('모든 출처 주소는 ASCII로 인코딩되어 있고, 쪽 표시가 있으면 #page=N도 있다', () => {
    for (const t of TECHNIQUES) {
      for (const s of buildTechniquePage(t).sources) {
        expect(s.url, `${t.id} ${s.anchor}`).toMatch(/^https?:\/\/[\x21-\x7e]+$/);
        expect(s.url, `${t.id} ${s.anchor}`).not.toMatch(/%25[0-9A-Fa-f]{2}/);
        if (s.pageLabel) {
          expect(s.url, `${t.id} ${s.anchor}`).toMatch(/#page=\d+$/);
          expect(s.pageLabel).toMatch(/^\d+쪽$/);
        }
      }
    }
  });

  it('확인한 쪽: ashi-garami IJF 규정 191쪽, seoi-nage 학습지도요령 해설 157쪽', () => {
    const ijf = page('ashi-garami').sources.find((s) => s.anchor === 'source-ijf-sor-2026');
    expect(ijf?.pageLabel).toBe('191쪽');
    expect(ijf?.url).toMatch(/#page=191$/);
    const mext = page('seoi-nage').sources.find((s) => s.anchor === 'source-mext-cos-commentary');
    expect(mext?.pageLabel).toBe('157쪽');
    expect(mext?.url).toMatch(/#page=163$/);
  });

  it('PDF가 아닌 출처에는 쪽이 없다', () => {
    for (const t of TECHNIQUES) {
      for (const s of buildTechniquePage(t).sources) {
        if (!s.url.toLowerCase().includes('.pdf')) expect(s.pageLabel, `${t.id} ${s.anchor}`).toBeUndefined();
      }
    }
  });
});
