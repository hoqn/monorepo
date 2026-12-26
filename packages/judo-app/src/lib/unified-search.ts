import type { Technique } from '@/types';
import type { Term } from '@/data/glossary-types';
import type { Fundamental } from '@/data/fundamental-types';
import { TECHNIQUES, normalizeForSearch, searchTechniques } from '@/data/techniques';
import { TERMS } from '@/data/terms';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { similarTechniques } from './similar-names';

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

export function searchTerms(query: string, terms: readonly Term[] = TERMS): Term[] {
  const needle = normalizeForSearch(query);
  if (!needle) return [];

  const scored: Array<{ term: Term; score: number }> = [];
  for (const term of terms) {
    const primary = [term.term, ...(term.aliases ?? []), term.japanese ?? '', term.romaji ?? '']
      .map(normalizeForSearch)
      .filter(Boolean);
    const body = [term.shortDefinition, term.longDefinition].map(normalizeForSearch).filter(Boolean);

    if (primary.some((n) => n.startsWith(needle))) scored.push({ term, score: 0 });
    else if (primary.some((n) => n.includes(needle))) scored.push({ term, score: 1 });
    else if (body.some((n) => n.includes(needle))) scored.push({ term, score: 2 });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.term);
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
