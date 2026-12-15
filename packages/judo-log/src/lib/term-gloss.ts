import { TERMS } from '../data/terms';
import type { Term } from '../data/glossary-types';
import type { TechniqueGuide } from '../data/guide-types';

/**
 * 입문자용 용어 풀이(7라운드). 가이드 원본과 용어 데이터는 고치지 않고 **표시 단계에서만** 한 화면에 처음 나오는
 * 일본어 용어 뒤에 한국어 이름을 괄호로 붙인다: 「구즈시」 → 「구즈시(무너뜨리기)」.
 *
 * 「표준 설명은 지어내지 않는다」: 풀이 문구는 용어 데이터(`data/terms.ts`)의 한국어 이름(또는 짧은 뜻)뿐이다.
 * 용어 데이터에 없는 말은 풀지 않는다(예: 두손업어치기). 용어 데이터에 한 줄을 더하면 세 화면에 함께 풀린다.
 *
 * 화면에 보이는 일본어는 한글 표기라, 용어 데이터의 로마자(`romaji`)를 한글로 옮겨 찾는다. 표기는 두 갈래다:
 * 국립국어원 외래어 표기법(어두 거센소리 없음, つ=쓰: 구즈시·쓰쿠리·가케)과 거센소리 표기(쿠즈시·츠쿠리·카케,
 * 용어 데이터 본문이 쓰는 꼴). 이름 정보의 표기만 바꾸는 것이라 설명을 만드는 일이 아니다.
 */

// ── 로마자 → 한글 ──

const CHO: Record<string, number> = {
  '': 11, // ㅇ
  g: 0,
  k: 15,
  n: 2,
  d: 3,
  t: 16,
  r: 5,
  m: 6,
  b: 7,
  p: 17,
  s: 9,
  ss: 10,
  z: 12,
  j: 12,
  ch: 14,
  h: 18,
};
/** 어두에서 예사소리로 바뀌는 것(국립국어원 표기) */
const PLAIN_AT_START: Record<string, string> = { k: 'g', t: 'd', ch: 'j' };
const JUNG: Record<string, number> = { a: 0, i: 20, u: 13, e: 5, o: 8, ya: 2, yu: 17, yo: 12, wa: 9, eu: 18 };
const JONG_N = 4;
const JONG_S = 19;

function syllable(cho: number, jung: number, jong = 0): string {
  return String.fromCharCode(0xac00 + (cho * 21 + jung) * 28 + jong);
}

type Mora = { c: string; v: string } | { n: true } | { sokuon: true };

/** 로마자 한 낱말을 박으로 나눈다. 모르는 꼴이 나오면 null */
function morae(word: string): Mora[] | null {
  const out: Mora[] = [];
  let i = 0;
  const vowel = /^[aiueo]/;
  while (i < word.length) {
    const rest = word.slice(i);
    // 촉음(겹자음): ippon, kk, tt, tch
    if (/^(kk|tt|pp|ss|tch)/.test(rest)) {
      out.push({ sokuon: true });
      i += 1;
      continue;
    }
    // 발음(ん): 모음·y 앞이 아닌 n
    if (rest[0] === 'n' && (rest.length === 1 || !/^[aiueoy]/.test(rest.slice(1)))) {
      out.push({ n: true });
      i += 1;
      continue;
    }
    const m =
      /^(tsu)/.exec(rest) ??
      /^(shi|chi|ji|fu)/.exec(rest) ??
      /^(sh|ch|j)(a|u|o)/.exec(rest) ??
      /^([kgnhbpmr])y(a|u|o)/.exec(rest) ??
      /^([kgsztdnhbpmryw])([aiueo])/.exec(rest) ??
      (vowel.test(rest) ? /^([aiueo])/.exec(rest) : null);
    if (m === null) return null;
    const token = m[0];
    if (token === 'tsu') out.push({ c: 'ts', v: 'eu' });
    else if (token === 'shi') out.push({ c: 's', v: 'i' });
    else if (token === 'chi') out.push({ c: 'ch', v: 'i' });
    else if (token === 'ji') out.push({ c: 'j', v: 'i' });
    else if (token === 'fu') out.push({ c: 'h', v: 'u' });
    else if (/^(sh|ch|j)[auo]$/.test(token)) {
      const c = token.slice(0, -1);
      const v = token.slice(-1);
      // 샤·슈·쇼 / 자·주·조(차·추·초): 한국어 표기는 ㅅ·ㅈ·ㅊ 뒤 이중모음을 단모음으로 적는다(샤만 ㅑ)
      out.push({ c: c === 'sh' ? 's' : c, v: c === 'sh' ? `y${v}` : v });
    } else if (/^[kgnhbpmr]y[auo]$/.test(token)) out.push({ c: token[0] as string, v: `y${token[2]}` });
    else if (token.length === 1) out.push({ c: '', v: token });
    else {
      const c = token[0] as string;
      const v = token[1] as string;
      if (c === 'y') out.push({ c: '', v: `y${v === 'a' || v === 'u' || v === 'o' ? v : 'a'}` });
      else if (c === 'w') out.push({ c: '', v: v === 'a' ? 'wa' : v });
      else out.push({ c, v: c === 's' && v === 'u' ? 'eu' : c === 'z' && v === 'u' ? 'eu' : v });
    }
    i += token.length;
  }
  return out;
}

/**
 * 로마자 → 한글. `aspirated`가 false면 국립국어원 표기(어두 예사소리, つ=쓰), true면 거센소리 표기(つ=츠).
 * 낱말 사이 공백은 그대로, 하이픈은 붙여 쓴다(nage-waza → 나게와자). 옮길 수 없으면 null.
 */
export function romajiToHangul(romaji: string, aspirated = false): string | null {
  const words = romaji.toLowerCase().trim().split(/\s+/);
  const out: string[] = [];
  for (const word of words) {
    const ms = morae(word.replace(/-/g, ''));
    if (ms === null || ms.length === 0) return null;
    let text = '';
    let first = true;
    for (const m of ms) {
      if ('n' in m || 'sokuon' in m) {
        if (text === '') return null;
        const last = text.charCodeAt(text.length - 1) - 0xac00;
        if (last % 28 !== 0) return null;
        text = text.slice(0, -1) + String.fromCharCode(0xac00 + last + ('n' in m ? JONG_N : JONG_S));
        first = false;
        continue;
      }
      let c = m.c;
      if (c === 'ts') c = aspirated ? 'ch' : 'ss';
      else if (first && !aspirated && PLAIN_AT_START[c] !== undefined) c = PLAIN_AT_START[c] as string;
      const cho = CHO[c];
      const jung = JUNG[m.v];
      if (cho === undefined || jung === undefined) return null;
      text += syllable(cho, jung);
      first = false;
    }
    out.push(text);
  }
  return out.join(' ');
}

// ── 풀이 목록 ──

export interface TermGloss {
  termId: string;
  /** 화면에서 찾을 한글 표기 */
  reading: string;
  /** 괄호 안에 붙일 말(용어 데이터 그대로) */
  gloss: string;
}

/** 짧은 낱말(시도·가타·레이)은 보통 한국어 낱말과 겹쳐서 찾지 않는다 */
const MIN_READING = 3;
/** 한국어 이름이 곧 일본어 표기인 용어(소레마데)는 짧은 뜻을 쓰되, 이보다 길면 풀지 않는다 */
const MAX_DEFINITION_GLOSS = 16;

export function glossesOf(term: Term): TermGloss[] {
  if (term.romaji === undefined) return [];
  const readings = term.romaji.split('/').map((r) => r.trim());
  const names = term.term.split('·').map((n) => n.replace(/\s*\(.*\)$/, '').trim());
  return readings.flatMap((romaji, i) => {
    const name = names.length === readings.length ? (names[i] as string) : (names[0] as string);
    const spellings = [romajiToHangul(romaji, false), romajiToHangul(romaji, true)].filter(
      (r, j, all): r is string => r !== null && all.indexOf(r) === j,
    );
    return spellings.flatMap((reading) => {
      if (reading.replace(/\s/g, '').length < MIN_READING) return [];
      if (name === reading || name.includes(reading)) {
        const def = term.shortDefinition;
        return def.length <= MAX_DEFINITION_GLOSS ? [{ termId: term.id, reading, gloss: def }] : [];
      }
      return [{ termId: term.id, reading, gloss: name }];
    });
  });
}

/** 용어 데이터 전체에서 만든 풀이 목록. 긴 표기부터(「우케미」가 「우케」보다 먼저 맞게) */
export const TERM_GLOSSES: TermGloss[] = TERMS.flatMap(glossesOf).sort((a, b) => b.reading.length - a.reading.length);

// ── 한 화면 안에서 처음 나올 때만 ──

const HANGUL = /[가-힣]/;
/** 용어 뒤에 붙어도 되는 조사(이 밖의 한글이 이어지면 다른 낱말의 일부로 본다) */
const PARTICLES = ['으로', '에서', '에게', '처럼', '까지', '부터', '보다', '이나', '이랑', '은', '는', '이', '가', '을', '를', '와', '과', '의', '에', '도', '만', '로', '나', '랑'];

/** `at` 자리에서 낱말이 끝나는가(뒤가 한글이 아니거나 조사 하나). 낱말 풀이 칩(`lib/glance.ts`)도 쓴다 */
export function endsWord(text: string, at: number): boolean {
  const next = text[at];
  if (next === undefined || !HANGUL.test(next)) return true;
  return PARTICLES.some((p) => text.startsWith(p, at) && !HANGUL.test(text[at + p.length] ?? ''));
}

export interface Glosser {
  (text: string): string;
  /** 풀어 준 용어(검증용) */
  readonly applied: TermGloss[];
}

/**
 * 한 화면용 풀이기. 화면에 나오는 순서대로 문장을 넣으면, 용어마다 처음 나온 곳에만 괄호 풀이를 붙인다.
 * 이미 원문이 괄호로 함께 적은 곳(「무너뜨리기(구즈시)」, 「쓰쿠리(짓기)」)은 풀린 것으로 보고 건너뛴다.
 */
export function createGlosser(entries: TermGloss[] = TERM_GLOSSES): Glosser {
  const seen = new Set<string>();
  const applied: TermGloss[] = [];
  const gloss = (text: string): string => {
    let out = text;
    for (const e of entries) {
      if (seen.has(e.termId)) continue;
      let from = 0;
      while (from < out.length) {
        const at = out.indexOf(e.reading, from);
        if (at < 0) break;
        const end = at + e.reading.length;
        const prev = out[at - 1];
        if ((prev !== undefined && HANGUL.test(prev)) || !endsWord(out, end)) {
          from = end;
          continue;
        }
        seen.add(e.termId);
        if (prev === '(' || out[end] === '(') break; // 원문이 이미 풀어 적었다
        out = `${out.slice(0, end)}(${e.gloss})${out.slice(end)}`;
        applied.push(e);
        break;
      }
    }
    return out;
  };
  return Object.assign(gloss, { applied });
}

/**
 * 기술 상세 가이드의 표시용 사본. 상세 화면에 나오는 순서(안전 → 요약 → 힘 줄 곳 → 들어가는 법 → …)로 한 풀이기를 돌린다.
 * 질문(`askInstructor`)은 「사범님께 물을 것」에 담을 때 원문으로 비교하므로 손대지 않는다. 출처 id도 그대로.
 */
export function glossGuide(guide: TechniqueGuide, glosser: Glosser = createGlosser()): TechniqueGuide {
  const g = glosser;
  const list = (items: string[]) => items.map(g);
  const safety = { ...guide.safety, forUke: list(guide.safety.forUke), forTori: list(guide.safety.forTori) };
  const summary = g(guide.summary);
  const cue = guide.cue === null ? null : { ...guide.cue, phrase: g(guide.cue.phrase), detail: g(guide.cue.detail) };
  const entry = {
    ...guide.entry,
    kuzushi: guide.entry.kuzushi === null ? null : g(guide.entry.kuzushi),
    steps: list(guide.entry.steps),
    keyPoints: list(guide.entry.keyPoints),
  };
  return {
    ...guide,
    safety,
    summary,
    cue,
    entry,
    triggers: guide.triggers.map((t) => ({ ...t, phrase: g(t.phrase), detail: g(t.detail) })),
    situations: guide.situations.map((s) => ({ ...s, when: g(s.when), why: g(s.why) })),
    combinations: guide.combinations.map((c) => ({ ...c, name: g(c.name), how: g(c.how) })),
    counters: guide.counters.map((c) => ({ ...c, name: g(c.name), howToAvoid: g(c.howToAvoid) })),
    mistakes: guide.mistakes.map((m) => ({ ...m, mistake: g(m.mistake), fix: g(m.fix) })),
    soloDrills: guide.soloDrills.map((d) => ({ ...d, name: g(d.name), how: g(d.how), safety: g(d.safety) })),
    gaps: list(guide.gaps),
  };
}
