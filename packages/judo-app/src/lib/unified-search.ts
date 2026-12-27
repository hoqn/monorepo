import type { Technique } from '@/types';
import type { Term } from '@/data/glossary-types';
import type { Fundamental } from '@/data/fundamental-types';
import {
  TECHNIQUES,
  dropSiotBatchim,
  normalizeForSearch,
  searchTechniques,
} from '@/data/techniques';
import { guideFor } from '@/data/technique-guides';
import { TERMS } from '@/data/terms';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { choseongOf, similarTechniques } from './similar-names';
import { endsWord, romajiToHangul } from './term-gloss';

export interface FundamentalSearchHit {
  fundamental: Fundamental;
  matchedSegment?: string;
}

export interface UnifiedSearchResult {
  techniques: Technique[];
  similar: Technique[];
  terms: Term[];
  fundamentals: FundamentalSearchHit[];
}

const CHO_CHARS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const HANGUL_CHAR = /[가-힣]/;
/** 심판 구호·점수 용어는 일상어(「시작」, 「지도」)와 겹쳐 기술 본문 부분일치에서 제외한다. */
const SKIP_BODY_MATCH_CATEGORIES: ReadonlySet<Term['category']> = new Set(['referee-call', 'scoring']);
/** 2글자 이하 일본어 한글 표기(가타·시도·레이 등)는 기술 본문 오탐 방지를 위해 관련 기술 탐색에서 제외한다. */
const MIN_RELATED_READING = 3;

const isChoseongQuery = (text: string): boolean =>
  text !== '' && [...text].every((ch) => CHO_CHARS.includes(ch));

function romajiReadingsOf(term: Term): string[] {
  if (!term.romaji) return [];
  const readings: string[] = [];
  for (const part of term.romaji.split('/')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    for (const aspirated of [false, true]) {
      const hangul = romajiToHangul(trimmed, aspirated);
      if (hangul) readings.push(hangul);
    }
  }
  return [...new Set(readings)];
}

function splitTermTokens(termName: string): string[] {
  return termName
    .split('·')
    .map((n) => n.replace(/\s*\(.*\)$/, '').trim())
    .filter(Boolean);
}

interface TermSearchEntry {
  term: Term;
  primary: string[];
  primaryWithoutSiot: string[];
  primaryChoseong: string[];
  body: string[];
}

const TERM_SEARCH_CACHE = new WeakMap<Term, TermSearchEntry>();

function searchEntryFor(term: Term): TermSearchEntry {
  const cached = TERM_SEARCH_CACHE.get(term);
  if (cached) return cached;

  const rawPrimary = [
    term.term,
    ...splitTermTokens(term.term),
    ...(term.aliases ?? []),
    ...romajiReadingsOf(term),
    term.japanese ?? '',
    term.romaji ?? '',
    ...(term.romaji ? term.romaji.split('/').map((r) => r.trim()) : []),
  ];
  const primary = [...new Set(rawPrimary.map(normalizeForSearch).filter(Boolean))];
  const primaryWithoutSiot = [...new Set(primary.map(dropSiotBatchim))];
  const primaryChoseong = [
    ...new Set(primary.filter((p) => HANGUL_CHAR.test(p)).map(choseongOf)),
  ];
  const body = [term.shortDefinition, term.longDefinition]
    .map(normalizeForSearch)
    .filter(Boolean);

  const entry: TermSearchEntry = { term, primary, primaryWithoutSiot, primaryChoseong, body };
  TERM_SEARCH_CACHE.set(term, entry);
  return entry;
}

function matchTerms(entries: readonly TermSearchEntry[], needle: string, useSiot = false): Term[] {
  const scored: Array<{ term: Term; score: number }> = [];
  for (const entry of entries) {
    const primary = useSiot ? entry.primaryWithoutSiot : entry.primary;
    if (primary.some((n) => n.startsWith(needle))) scored.push({ term: entry.term, score: 0 });
    else if (primary.some((n) => n.includes(needle))) scored.push({ term: entry.term, score: 1 });
    else if (!useSiot && entry.body.some((n) => n.includes(needle))) {
      scored.push({ term: entry.term, score: 2 });
    }
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.term);
}

export function searchTerms(query: string, terms: readonly Term[] = TERMS): Term[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];

  const entries = terms.map(searchEntryFor);

  if (isChoseongQuery(needle)) {
    if ([...needle].length < 2) return [];
    const scored: Array<{ term: Term; score: number }> = [];
    for (const entry of entries) {
      if (entry.primaryChoseong.some((c) => c.startsWith(needle))) {
        scored.push({ term: entry.term, score: 0 });
      } else if (entry.primaryChoseong.some((c) => c.includes(needle))) {
        scored.push({ term: entry.term, score: 1 });
      }
    }
    return scored.sort((a, b) => a.score - b.score).map((s) => s.term);
  }

  const direct = matchTerms(entries, needle, false);
  if (direct.length > 0) return direct;

  const withoutSiot = dropSiotBatchim(needle);
  if (withoutSiot !== needle || needle.length >= 2) {
    return matchTerms(entries, withoutSiot, true);
  }
  return [];
}

export function searchFundamentals(
  query: string,
  fundamentals: readonly Fundamental[] = FUNDAMENTALS,
): FundamentalSearchHit[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];

  const hits: FundamentalSearchHit[] = [];
  for (const fundamental of fundamentals) {
    const titleMatch = [
      fundamental.koreanName,
      fundamental.japaneseName ?? '',
      fundamental.romaji,
      fundamental.description,
    ]
      .map(normalizeForSearch)
      .some((n) => n.includes(needle));

    const seg = fundamental.segments.find((s) =>
      [s.koreanName, s.romaji, s.note].map(normalizeForSearch).some((n) => n.includes(needle)),
    );

    if (titleMatch || seg) {
      hits.push({ fundamental, matchedSegment: seg?.koreanName });
    }
  }
  return hits;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 로마자 단어 경계 일치(하이픈으로 이어진 복합어 예: `Kata-guruma` 내부 부분 일치를 차단한다). */
function hasRomajiToken(text: string, token: string): boolean {
  const re = new RegExp(`(?:^|[^a-z0-9-])${escapeRegExp(token)}(?:$|[^a-z0-9-])`, 'i');
  return re.test(text);
}

/** 한글 본문에서 독립 낱말(앞이 한글 아님, 뒤가 조사 또는 한글 아님)로 등장하는지 확인한다. */
function hasHangulWord(text: string, word: string): boolean {
  let from = 0;
  while (from < text.length) {
    const at = text.indexOf(word, from);
    if (at < 0) return false;
    const prev = text[at - 1];
    const end = at + word.length;
    if ((prev === undefined || !HANGUL_CHAR.test(prev)) && endsWord(text, end)) return true;
    from = end;
  }
  return false;
}

export function relatedTechniquesForTerm(term: Term, limit = 3): Technique[] {
  const skipGenericBody = SKIP_BODY_MATCH_CATEGORIES.has(term.category);

  const koTokens = skipGenericBody
    ? []
    : [
        ...new Set(
          [
            ...splitTermTokens(term.term),
            ...(term.aliases ?? []),
            ...romajiReadingsOf(term).filter((r) => r.replace(/\s/g, '').length >= MIN_RELATED_READING),
          ]
            .map((t) => t.trim())
            .filter((t) => t.length >= 2 && HANGUL_CHAR.test(t)),
        ),
      ];

  const romajiTokens = (term.romaji ?? '')
    .split('/')
    .map((r) => r.trim().toLowerCase())
    .filter((r) => r.length >= 2 && /[a-z]/.test(r));

  const kanjiTokens = skipGenericBody
    ? []
    : (term.japanese ?? '')
        .split('・')
        .map((k) => k.trim())
        .filter((k) => k.length >= 2);

  if (koTokens.length === 0 && romajiTokens.length === 0 && kanjiTokens.length === 0) return [];

  const scored: Array<{ tech: Technique; score: number }> = [];
  for (const tech of TECHNIQUES) {
    const koPrimary = [tech.ko, ...tech.aliases].filter(Boolean);
    const guide = guideFor(tech.id);
    const body = [
      tech.description ?? '',
      ...tech.steps,
      guide?.glance ?? '',
      guide?.entry.kuzushi ?? '',
      ...(guide?.entry.steps ?? []),
      ...(guide?.entry.keyPoints ?? []),
      ...(guide?.mistakes.flatMap((m) => [m.mistake, m.fix]) ?? []),
    ].filter(Boolean);

    let score = 0;
    const primaryHit =
      koTokens.some((tok) => koPrimary.some((p) => p.includes(tok))) ||
      romajiTokens.some((tok) => hasRomajiToken(tech.romaji, tok)) ||
      kanjiTokens.some((tok) => tech.kanji.includes(tok));
    if (primaryHit) score += 10;

    if (!skipGenericBody) {
      let bodyHits = 0;
      for (const line of body) {
        if (
          koTokens.some((tok) => hasHangulWord(line, tok)) ||
          romajiTokens.some((tok) => hasRomajiToken(line, tok)) ||
          kanjiTokens.some((tok) => line.includes(tok))
        ) {
          bodyHits += 1;
        }
      }
      if (bodyHits > 0) score += Math.min(bodyHits, 6);
    }

    if (score === 0) continue;
    if (tech.isCore) score += 1;
    scored.push({ tech, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.tech);
}

export function searchAll(query: string): UnifiedSearchResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { techniques: [], similar: [], terms: [], fundamentals: [] };
  }
  const techniques = searchTechniques(trimmed);
  const terms = searchTerms(trimmed);
  const fundamentals = searchFundamentals(trimmed);
  const similar =
    techniques.length === 0 ? similarTechniques(trimmed, TECHNIQUES, 4) : [];
  return { techniques, similar, terms, fundamentals };
}
