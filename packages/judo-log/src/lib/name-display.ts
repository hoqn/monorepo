import { hideHanjaInParens } from './glance';

/**
 * 기술 이름을 화면에 어떻게 보이나(기술 찾아보기 2차 4, Z씨 결정). 상세 머리 줄·복습·정리가 이 한 곳을 쓴다.
 * 보이는 것은 한글 이름과 일본어 읽기(한글 표기)뿐이다. 한자와 로마자는 상세 「자세히」 맨 아래 「다른 이름」에만.
 * 데이터(기술 목록·카드)는 그대로 두고 화면에서만 숨긴다. 찾기는 한자·로마자로도 된다(`searchNames`, 데이터 쪽).
 */

/**
 * 머리 줄·정리 화면·기초 화면 이름 아래 한 줄: 일본어 읽기(한글 표기)만(「세오이나게」).
 * 한글 읽기가 데이터에 없으면 null이고, 화면은 그 줄을 뺀다(기초 화면, Z씨 결정). 읽기를 만들어 내지 않는다.
 */
export function readingLine(item: { jp?: string }): string | null {
  const jp = item.jp?.trim();
  return jp === undefined || jp === '' ? null : jp;
}

/**
 * 상세 머리의 이름 밑 한 줄: 일본어 읽기 · 도장에서 부르는 이름(「코우치가리 · 도장에선 「코우치」」).
 * 예전의 「도장에선 「…」」 꼬리표를 이 줄로 합쳤다(3차 써 보기 Z씨 결정 9). 도장 이름이 없으면 읽기만, 둘 다 없으면 null.
 * 화면은 줄바꿈을 허용하고 말줄임하지 않는다.
 */
export function headerSubLine(item: { jp?: string; aliases?: string[] }): string | null {
  const dojo = item.aliases?.[0]?.trim();
  const parts = [readingLine(item), dojo !== undefined && dojo !== '' ? `도장에선 「${dojo}」` : null].filter(
    (v): v is string => v !== null,
  );
  return parts.length === 0 ? null : parts.join(' · ');
}

/** 「다른 이름」 줄: 한자 · 로마자(「背負投 · Seoi-nage」). 둘 다 없으면 빈 글 */
export function otherNamesLine(item: { kanji?: string; romaji?: string }): string {
  return [item.kanji, item.romaji].filter((v): v is string => v !== undefined && v.trim() !== '').join(' · ');
}

/** 기초 항목(낙법·예법·기본 움직임)을 같은 규칙으로. 기초 데이터에는 한글 읽기가 없다 */
export function fundamentalNames(item: { japaneseName?: string; romaji: string }): { reading: string | null; other: string } {
  return { reading: readingLine({}), other: otherNamesLine({ kanji: item.japaneseName, romaji: item.romaji }) };
}

/**
 * 기초 화면 「영상에 나오는 순서」 한 줄의 설명(Z씨 결정). 앞의 로마자(「Ushiro-ukemi · 」)는 빼고 한글 설명만.
 * 한글 설명이 없는 줄만 로마자를 남긴다. 데이터는 그대로다.
 */
export function segmentLine(seg: { romaji: string; note: string }): string {
  return seg.note.trim() !== '' ? seg.note : seg.romaji;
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

/**
 * 기록 수 표시(Z씨 결정). 목록 줄은 좁아 「기록 N번」, 상세 꼬리표는 「내 기록 N번」. **0번이면 둘 다 없다**:
 * 기록을 지우고 메모만 남은 기술도 내 기술 목록에 남는데, 그때 「기록 0번」은 읽을 것이 없다.
 */
export function recordCountLabel(count: number | undefined, place: 'row' | 'tag'): string | null {
  const n = count ?? 0;
  if (!Number.isFinite(n) || n < 1) return null;
  return place === 'row' ? `기록 ${n}번` : `내 기록 ${n}번`;
}
