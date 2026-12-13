import type { Technique } from '../types';
import { hideHanjaInParens } from './glance';

/**
 * 기술 이름을 화면에 어떻게 보이나(기술 찾아보기 2차 4, Z씨 결정). 상세 머리 줄·복습·정리가 이 한 곳을 쓴다.
 * 보이는 것은 한글 이름과 일본어 읽기(한글 표기)뿐이다. 한자와 로마자는 상세 「자세히」 맨 아래 「다른 이름」에만.
 * 데이터(기술 목록·카드)는 그대로 두고 화면에서만 숨긴다. 찾기는 한자·로마자로도 된다(`searchNames`, 데이터 쪽).
 */

/** 머리 줄·정리 화면 이름 아래 한 줄: 일본어 읽기만(「세오이나게」) */
export function readingLine(tech: Pick<Technique, 'jp'>): string {
  return tech.jp;
}

/** 「다른 이름」 줄: 한자 · 로마자(「背負投 · Seoi-nage」). 비었으면 뺀다 */
export function otherNamesLine(tech: Pick<Technique, 'kanji' | 'romaji'>): string {
  return [tech.kanji, tech.romaji].filter((v) => v.trim() !== '').join(' · ');
}

/** 한자·가나 */
const CJK_RUN = /[぀-ヿ㐀-䶿一-鿿豈-﫿々〆]+/g;

/**
 * 카드 글에서 한자·가나만 뺀다(복습·정리 카드). 괄호 속은 `hideHanjaInParens` 규칙 그대로, 괄호 밖 한자 덩어리는 지우고
 * 남은 띄어쓰기와 「·」를 고른다: 「밭다리후리기 · 大外刈 오소토가리」 → 「밭다리후리기 · 오소토가리」,
 * 「업어치기 · 背負投」 → 「업어치기」, 「입례 (立礼)」 → 「입례」.
 */
export function hideKanji(text: string): string {
  if (!CJK_RUN.test(text)) return text;
  CJK_RUN.lastIndex = 0;
  return hideHanjaInParens(text)
    .replace(CJK_RUN, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*·\s*(?=·)/g, '')
    .replace(/^\s*·\s*|\s*·\s*$/g, '')
    .replace(/ +([,.)])/g, '$1')
    .trim();
}
