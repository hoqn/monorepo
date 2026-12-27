import type { Technique } from '../types';
import type { Term } from '../data/glossary-types';
import { TERMS } from '../data/terms';
import { endsWord, glossesOf } from './term-gloss';

/**
 * 「한눈에」(스펙 7-2)의 순수 함수. 가이드 원본 JSON을 쓰지 않아 첫 화면 번들에 있어도 된다.
 *
 * 「지어내지 않는다」의 선: 한 줄은 원문 어절을 **빼기만** 한다. 남은 어절의 순서와 꼴은 그대로, 끝 어절의 어미만
 * 해요체로 바꿀 수 있다(`isEojeolSubsequence`가 지킨다). 가이드가 있으면 가이드 `glance`(원본 JSON),
 * 없으면 `Technique.glance`, 그것도 없으면 `description` 첫 문장의 끝만 해요체로.
 */

const HANGUL = /[가-힣]/;

/** 첫 문장. 「…다.」 「…요.」 뒤 공백에서 자른다 */
export function firstSentence(text: string): string {
  const m = /^.*?[다요]\.(?=\s|$)/.exec(text);
  return m === null ? text : m[0];
}

function hasBatchim(ch: string): boolean {
  const code = ch.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0;
}

/**
 * 문장 끝만 해요체로, 마침표는 뗀다. 「~기술입니다.」 → 「~기술이에요」, 「~변형입니다.」 → 「~변형이에요」.
 * 「입니다」(이다) 말고는 바꾸지 않는다. 바꿀 수 없는 끝이면 `Technique.glance`를 따로 둔다(테스트가 잡는다).
 */
export function toHaeyoEnd(sentence: string): string {
  const trimmed = sentence.trim().replace(/\.$/, '');
  const m = /([가-힣])입니다$/.exec(trimmed);
  if (m === null) return trimmed;
  const head = trimmed.slice(0, -'입니다'.length);
  return `${head}${hasBatchim(m[1] as string) ? '이에요' : '예요'}`;
}

/** 가이드 없는 기술의 한 줄. 설명이 없으면 없다 */
export function glanceFromTechnique(tech: Pick<Technique, 'glance' | 'description'>): string | undefined {
  if (tech.glance !== undefined) return tech.glance;
  if (tech.description === undefined) return undefined;
  return toHaeyoEnd(firstSentence(tech.description));
}

/** 끝 어절 비교용: 마침표·쉼표를 떼고 */
const bare = (word: string) => word.replace(/[.,]+$/, '');

/**
 * `glance`의 어절이 `source` 어절의 부분열인가. 끝 어절만 예외로, 원문 어절과 앞부분이 같고 원문에서 바뀐 꼬리가
 * 세 글자 이하(어미·조사)면 된다: 「손기술.」 → 「손기술」, 「기술입니다.」 → 「기술이에요」, 「기술로,」 → 「기술」.
 */
export function isEojeolSubsequence(glance: string, source: string): boolean {
  const g = glance.trim().split(/\s+/);
  const s = source.trim().split(/\s+/);
  let at = 0;
  for (let i = 0; i < g.length; i += 1) {
    const word = g[i] as string;
    const isLast = i === g.length - 1;
    let found = -1;
    for (let j = at; j < s.length; j += 1) {
      const src = s[j] as string;
      if (src === word) {
        found = j;
        break;
      }
      if (isLast && endingOnlyChanged(word, src)) {
        found = j;
        break;
      }
    }
    if (found < 0) return false;
    at = found + 1;
  }
  return true;
}

function endingOnlyChanged(word: string, source: string): boolean {
  const a = bare(word);
  const b = bare(source);
  if (a === b) return true;
  let common = 0;
  while (common < a.length && common < b.length && a[common] === b[common]) common += 1;
  // 앞 한 글자 이상이 같고, 원문 쪽에서 바뀐 꼬리가 세 글자 이하(입니다·로·을), 새로 붙인 꼬리는 해요체 어미만
  if (common < 1 || b.length - common > 3) return false;
  const added = a.slice(common);
  return added === '' || /^(이에요|예요|에요|요)$/.test(added);
}

// ── 괄호 속 한자·가나 숨기기(표시 단계만) ──

/** 한자·가나 */
const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿々〆]/;

/**
 * 괄호 속 한자·가나만 화면에서 숨긴다(스펙 7-2, 원문 데이터는 그대로).
 * 「오른쪽 뒤 모서리(右後ろ隅)」 → 「오른쪽 뒤 모서리」, 「(大外返, 오소토가에시)」 → 「(오소토가에시)」.
 * 괄호 안을 쉼표로 나눠 한자·가나가 든 조각만 뺀다. 남는 게 없으면 괄호째 뺀다. 한글·로마자 조각은 그대로.
 */
export function hideHanjaInParens(text: string): string {
  if (!CJK.test(text)) return text;
  return text.replace(/[(（]([^()（）]*)[)）]/g, (whole, inner: string) => {
    if (!CJK.test(inner)) return whole;
    const kept = inner
      .split(/\s*[,，、]\s*/)
      .map((part) => part.trim())
      .filter((part) => part !== '' && !CJK.test(part));
    return kept.length === 0 ? '' : `(${kept.join(', ')})`;
  });
}

// ── 낱말 풀이 칩 ──

/** 기술 설명에서 풀이할 용어 분류. 심판 구호·점수·장비는 일상어와 겹친다(시험에서 「시작해요」가 심판 구호 「시작」으로 잡혔다) */
export const GLOSS_CATEGORIES: ReadonlySet<Term['category']> = new Set(['stance-grip', 'technique-family', 'ukemi']);
export const TERM_CHIPS_MAX = 4;

export interface TermHit {
  term: Term;
  /** 글에 나온 꼴(용어 이름과 다르면 시트에 「글에서는 「…」」) */
  shown: string;
}

/** 용어 하나를 글에서 찾을 꼴들: 한국어 이름(「·」로 나눈 조각, 「 (…)」 뗀 것) · 다른 이름 · 일본어 읽기 한글 표기 */
function spellingsOf(term: Term): string[] {
  const names = term.term
    .split('·')
    .map((n) => n.replace(/\s*\(.*\)$/, '').trim())
    .filter((n) => n.length >= 2);
  const readings = glossesOf(term).map((g) => g.reading);
  return [...new Set([...names, ...(term.aliases ?? []), ...readings])];
}

/** 낱말의 처음(앞이 한글이 아님)이고 낱말 끝(뒤가 조사이거나 한글이 아님)인 첫 자리(`start`부터) */
function firstIndex(text: string, word: string, start = 0): number {
  let from = start;
  while (from < text.length) {
    const at = text.indexOf(word, from);
    if (at < 0) return -1;
    const prev = text[at - 1];
    if ((prev === undefined || !HANGUL.test(prev)) && endsWord(text, at + word.length)) return at;
    from = at + word.length;
  }
  return -1;
}

interface TermCandidate {
  term: Term;
  words: string[];
}

function buildCandidates(terms: readonly Term[]): TermCandidate[] {
  return terms
    .filter((t) => GLOSS_CATEGORIES.has(t.category))
    .map((term) => ({ term, words: spellingsOf(term) }));
}

const DEFAULT_CANDIDATES: readonly TermCandidate[] = buildCandidates(TERMS);

function candidatesFor(terms: readonly Term[]): readonly TermCandidate[] {
  return terms === TERMS ? DEFAULT_CANDIDATES : buildCandidates(terms);
}

/**
 * 글(한 줄·핵심 감각·요약·단계 순)에 나오는 용어를 처음 나온 순서로 최대 4개.
 * 용어 데이터에 없는 말은 풀지 않는다(「두손업어치기」 등은 `docs/content/unglossed-words.md`).
 */
export function termsIn(texts: string[], terms: readonly Term[] = TERMS, max = TERM_CHIPS_MAX): TermHit[] {
  const joined = texts.join('\n');
  const hits: Array<TermHit & { at: number }> = [];
  for (const { term, words } of candidatesFor(terms)) {
    let best: { at: number; shown: string } | null = null;
    for (const word of words) {
      const at = firstIndex(joined, word);
      if (at >= 0 && (best === null || at < best.at || (at === best.at && word.length > best.shown.length))) {
        best = { at, shown: word };
      }
    }
    if (best !== null) hits.push({ term, ...best });
  }
  return hits
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map(({ term, shown }) => ({ term, shown }));
}

// ── 자세히 본문의 낱말 표시(기술 찾아보기 2차 3) ──

/** 글 한 조각: 그냥 글이거나, 누르면 풀이 시트가 뜨는 용어 */
export type TermSegment = string | TermHit;

/**
 * 한 칸(자세히 탭의 섹션 하나)용 표시기. 화면에 나오는 순서대로 글을 넣으면 용어마다 **그 칸에서 처음 나온 곳만** 용어로 나눈다.
 * 찾는 말과 분류는 한눈에 칩(`termsIn`)과 같다: 용어 데이터에 있는 말만, 지어내지 않는다.
 * 같은 자리에서 겹치면 긴 꼴이 이긴다(「끌어당기는 손」이 「손」류보다 먼저).
 */
export function createTermMarker(terms: readonly Term[] = TERMS): (text: string) => TermSegment[] {
  const seen = new Set<string>();
  const candidates = candidatesFor(terms);
  return (text: string) => {
    const out: TermSegment[] = [];
    let from = 0;
    for (;;) {
      let best: { at: number; shown: string; term: Term } | null = null;
      for (const { term, words } of candidates) {
        if (seen.has(term.id)) continue;
        for (const word of words) {
          const at = firstIndex(text, word, from);
          if (at >= 0 && (best === null || at < best.at || (at === best.at && word.length > best.shown.length))) {
            best = { at, shown: word, term };
          }
        }
      }
      if (best === null) break;
      if (best.at > from) out.push(text.slice(from, best.at));
      out.push({ term: best.term, shown: best.shown });
      seen.add(best.term.id);
      from = best.at + best.shown.length;
    }
    if (from < text.length) out.push(text.slice(from));
    return out;
  };
}

/** 괄호 속 한자를 숨긴 뒤 용어 구간을 분리한다 (단일 문장용 편의 함수). */
export function splitGlossedSegments(text: string, terms: readonly Term[] = TERMS): TermSegment[] {
  return createTermMarker(terms)(hideHanjaInParens(text));
}
