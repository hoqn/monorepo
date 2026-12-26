import type { Technique } from '../types';
import { normalizeForSearch } from '../data/techniques';

/**
 * 검색 결과가 없을 때 「비슷한 이름」 후보(10차 써 보기 2, PO 결정). 사범님 말을 잘못 들었거나 다르게 적었을 때
 * 가까운 기술 몇 개를 보인다. 한국어로 읽는 이름(정식명·도장 별칭·일본어 읽기)만 견준다.
 *
 * 점수 = 글자 두 개씩 겹침(Dice) 0.6 + 자모 두 개씩 겹침 0.4. 받침·모음 하나 다른 것(「업어치끼」)은 자모 쪽이 잡는다.
 * 초성만 친 말(「ㅇㄷㄹ」)은 초성이 그렇게 시작하는 이름. 낮은 점수는 버린다(엉뚱한 후보보다 없는 게 낫다).
 */
export const SIMILAR_MAX = 3;
export const SIMILAR_MIN_SCORE = 0.3;

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

function syllableIndex(ch: string): number {
  const code = ch.charCodeAt(0) - 0xac00;
  return code >= 0 && code < 11172 ? code : -1;
}

export function jamoOf(text: string): string {
  return [...text]
    .map((ch) => {
      const i = syllableIndex(ch);
      if (i < 0) return ch;
      return `${CHO[Math.floor(i / 588)]}${JUNG[Math.floor((i % 588) / 28)]}${JONG[i % 28]}`;
    })
    .join('');
}

export function choseongOf(text: string): string {
  return [...text]
    .map((ch) => {
      const i = syllableIndex(ch);
      return i < 0 ? ch : (CHO[Math.floor(i / 588)] ?? ch);
    })
    .join('');
}

const isChoseongOnly = (text: string) => text !== '' && [...text].every((ch) => CHO.includes(ch));

function bigrams(text: string): string[] {
  const chars = [...text];
  if (chars.length < 2) return chars;
  return chars.slice(1).map((ch, i) => `${chars[i]}${ch}`);
}

/** 두 글의 겹침(Dice 계수, 0~1). 같은 조각이 여러 번 나오면 그만큼만 센다 */
export function dice(a: string, b: string): number {
  const x = bigrams(a);
  const y = bigrams(b);
  if (x.length === 0 || y.length === 0) return 0;
  const pool = new Map<string, number>();
  y.forEach((g) => pool.set(g, (pool.get(g) ?? 0) + 1));
  let shared = 0;
  x.forEach((g) => {
    const n = pool.get(g) ?? 0;
    if (n > 0) {
      shared += 1;
      pool.set(g, n - 1);
    }
  });
  return (2 * shared) / (x.length + y.length);
}

const isHangulName = (name: string) => [...name].some((ch) => syllableIndex(ch) >= 0);

function nameScore(needle: string, name: string): number {
  if (isChoseongOnly(needle)) return [...needle].length >= 2 && choseongOf(name).startsWith(needle) ? 0.8 : 0;
  return 0.6 * dice(needle, name) + 0.4 * dice(jamoOf(needle), jamoOf(name));
}

export function similarTechniques(query: string, techniques: readonly Technique[], limit = SIMILAR_MAX): Technique[] {
  const needle = normalizeForSearch(query);
  if (needle === '') return [];
  return techniques
    .map((t) => {
      const names = [t.ko, t.jp, ...t.aliases].map(normalizeForSearch).filter((n) => n !== '' && isHangulName(n));
      return { t, score: Math.max(0, ...names.map((n) => nameScore(needle, n))) };
    })
    .filter(({ score }) => score >= SIMILAR_MIN_SCORE)
    .sort((a, b) => b.score - a.score || Number(b.t.isCore === true) - Number(a.t.isCore === true))
    .slice(0, limit)
    .map(({ t }) => t);
}

/** 「사범님께 물을 것에 담기」로 담는 질문(앱이 쓰는 질문 틀). 「「모로떨어뜨리기」가 뭔지 여쭤보기」 */
export function unknownNameQuestion(query: string): string {
  const name = query.trim();
  const last = [...name].at(-1) ?? '';
  const i = syllableIndex(last);
  const particle = i >= 0 && i % 28 !== 0 ? '이' : '가';
  return `「${name}」${particle} 뭔지 여쭤보기`;
}
