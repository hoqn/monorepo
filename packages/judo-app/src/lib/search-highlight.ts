import { choseongOf } from './similar-names';

/**
 * 검색 결과 제목에서 검색어와 맞는 부분을 굵게 보이기 위한 조각 나누기 (quiet v7: 굵기만, 밑줄 · 바탕색 없음).
 *
 * 정규식을 쓰지 않으므로 검색어에 `(`, `.`, `*` 같은 글자가 있어도 깨지지 않는다.
 * 글자 하나씩 견준다: 대소문자는 무시하고, 검색어 글자가 초성(ㅇ)이면 그 초성으로 시작하는 음절(업)과 맞는다.
 * 공백은 양쪽 모두 건너뛴다 (「업어 치기」로 「업어치기」를 찾는다). 맞는 곳은 첫 번째 하나만 굵게 한다.
 */
export interface HighlightPart {
  text: string;
  match: boolean;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

function charMatches(textChar: string, queryChar: string): boolean {
  if (textChar.toLowerCase() === queryChar.toLowerCase()) return true;
  return CHO.includes(queryChar) && choseongOf(textChar) === queryChar;
}

/** 맞는 범위 [start, end) (문자열 위치). 없으면 null */
export function matchRange(text: string, query: string): [number, number] | null {
  const q = [...query].filter((ch) => !/\s/.test(ch));
  if (q.length === 0 || !text) return null;
  // 원문 글자와 그 위치 (공백 제외)
  const chars: { ch: string; start: number; end: number }[] = [];
  let offset = 0;
  for (const ch of text) {
    if (!/\s/.test(ch)) chars.push({ ch, start: offset, end: offset + ch.length });
    offset += ch.length;
  }
  for (let i = 0; i + q.length <= chars.length; i += 1) {
    let ok = true;
    for (let j = 0; j < q.length; j += 1) {
      if (!charMatches(chars[i + j]!.ch, q[j]!)) {
        ok = false;
        break;
      }
    }
    if (ok) return [chars[i]!.start, chars[i + q.length - 1]!.end];
  }
  return null;
}

/** 원문을 맞는 조각과 나머지로 나눈다. 이어 붙이면 언제나 원문 그대로다 */
export function highlightParts(text: string, query: string | undefined): HighlightPart[] {
  const range = query ? matchRange(text, query) : null;
  if (!range) return [{ text, match: false }];
  const [s, e] = range;
  return [
    { text: text.slice(0, s), match: false },
    { text: text.slice(s, e), match: true },
    { text: text.slice(e), match: false },
  ].filter((p) => p.text.length > 0);
}
