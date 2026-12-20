import { TECHNIQUES, normalizeForSearch } from '../data/techniques';

/**
 * 질문 적기 시트의 「어느 기술?」(7차 써 보기 3). 홈에서 적은 질문도 기술에 묶여 기술 상세에 나오게 한다.
 * 순수 함수라 테스트로 묶는다(`__tests__/question-technique.test.ts`).
 */

/** 「어느 기술?」 칩 수(빠른 기록 칩과 같은 꼴, 한 줄 반쯤). 고른 기술이 목록에 없으면 앞에 하나 더 붙는다 */
export const QUESTION_CHIP_MAX = 6;

const HANGUL = /[가-힣]/;
/** 두 글자 별칭(「업어」「케사」)은 다른 말 속에도 흔해 뺀다 */
const MIN_NAME = 3;

/** 글 속에서 찾을 이름: 한국어 정식명·한글 일본어 읽기·한글 별칭. 띄어쓰기는 지운다 */
const NAMES: Array<{ id: string; name: string }> = TECHNIQUES.flatMap((t) =>
  [t.ko, t.jp, ...t.aliases]
    .filter((n) => HANGUL.test(n))
    .map(normalizeForSearch)
    .filter((n) => n.length >= MIN_NAME)
    .map((name) => ({ id: t.id, name })),
);

/**
 * 적은 글에 든 기술. 띄어 써도 찾는다(「업어 치기」). 여럿이면 가장 긴 이름(「한팔업어치기」가 「업어치기」보다),
 * 길이가 같으면 글에서 먼저 나온 것. 없으면 undefined
 */
export function techniqueMentioned(text: string): string | undefined {
  const hay = normalizeForSearch(text);
  if (hay === '') return undefined;
  let best: { id: string; length: number; at: number } | undefined;
  for (const { id, name } of NAMES) {
    const at = hay.indexOf(name);
    if (at < 0) continue;
    if (best === undefined || name.length > best.length || (name.length === best.length && at < best.at)) {
      best = { id, length: name.length, at };
    }
  }
  return best?.id;
}

/**
 * 「어느 기술?」 칩: 최근 본 기술 → 내 기술(최근 기록한 것) 순으로 겹치지 않게 `QUESTION_CHIP_MAX`개.
 * 고른 기술(`picked`)이 그 안에 없으면 맨 앞에 붙인다(고른 것은 늘 보인다)
 */
export function questionChipIds(recentViews: string[], myTechniqueIds: string[], picked: string | undefined): string[] {
  const ids = [...new Set([...recentViews, ...myTechniqueIds])].slice(0, QUESTION_CHIP_MAX);
  return picked === undefined || ids.includes(picked) ? ids : [picked, ...ids];
}
