/**
 * 「이 말 옮겨 쓰기」(9차 써 보기 3). 들은 답은 「…엉덩이부터 닿게 하라고 하심」처럼 남이 한 말을 전하는 꼴로 적혀 있다.
 * 그 문장이 그대로 내 복습 카드가 되므로 끝의 전언 말투를 떼어 내 문장으로 옮긴다:
 *
 * - 시킨 말(-(으)라고 하심·하셨어요·함 / -래요 / -라셨어요) → 「…하기」: 「닿게 하라고 하심」 → 「닿게 하기」, 「잡으래요」 → 「잡기」
 * - 권한 말(-자고 하심) → 「…하기」: 「같이 연습하자고 하셨어요」 → 「같이 연습하기」
 * - 알려 준 말(-다고 하심 / -ㄴ대요) → 「…다」: 「낮아야 한다고 하셨음」 → 「낮아야 한다」, 「잘 걸린대요」 → 「잘 걸린다」
 *
 * 줄마다 끝만 본다(문장 가운데는 건드리지 않는다). 끝의 마침표·물결은 떼고 본다. 맞는 꼴이 없으면 그 줄은 그대로.
 * 뜻이 바뀔 수 있는 말(「그래요」 같은 맞장구)은 건드리지 않는다. 옮긴 뒤 고칠 수 있게 입력칸에 넣는 것이라 완벽할 필요는 없다.
 */
export function asOwnSentence(answer: string): string {
  return answer
    .split('\n')
    .map((line) => ownLine(line))
    .join('\n');
}

/** 전하는 말 꼬리: 「고」 뒤 「(말씀) 하심·하셨어요·하셨음·함·했어요·하더라고요…」 */
const REPORT_TAIL = /(?:말씀\s*)?(?:함|했[가-힣]*|하[가-힣]*)$/;
/** 줄 끝 문장부호(떼고 본다) */
const END_MARKS = /[\s.!~…]+$/;
/** 「-래요」로 끝나도 시킨 말이 아닌 것(맞장구·되묻기) */
const NOT_ORDER = new Set(['그', '이', '저', '어', '뭐', '왜', '그렇', '어떻']);

function ownLine(line: string): string {
  const body = line.replace(END_MARKS, '');
  if (body === '') return line;
  const turned = turn(body);
  return turned ?? line;
}

function turn(body: string): string | null {
  // -(으)라고 / -자고 / -다고 + 하심…
  const quoted = /^(.*?)(라|자|다)고\s*(?:말씀\s*)?(?:함|했[가-힣]*|하[가-힣]*)$/.exec(body);
  if (quoted !== null && REPORT_TAIL.test(body)) {
    const [, stem = '', kind] = quoted;
    if (stem.trim() === '') return null;
    return kind === '다' ? `${stem}다` : toNoun(stem);
  }
  // -(으)라심 / -(으)라셨어요 / -(으)라 하셨어요
  const shortOrder = /^(.*?)라\s*(?:하)?(?:심|셨[가-힣]*)$/.exec(body);
  if (shortOrder !== null && (shortOrder[1] ?? '').trim() !== '') return toNoun(shortOrder[1] ?? '');
  // -(으)래요 / -래 (시킨 말 줄임)
  const order = /^(.*?)래요?$/.exec(body);
  if (order !== null) {
    const stem = order[1] ?? '';
    const lastWord = stem.trim().split(/\s+/).at(-1) ?? '';
    if (stem.trim() === '' || NOT_ORDER.has(lastWord)) return null;
    return toNoun(stem);
  }
  // -ㄴ대요 / -는대요 (알려 준 말 줄임): 「걸린대요」 → 「걸린다」
  const told = /^(.*?)대요?$/.exec(body);
  if (told !== null) {
    const stem = told[1] ?? '';
    const last = stem.slice(-1);
    if (last === '는' || finalJamo(last) === NIEUN) return `${stem}다`;
  }
  return null;
}

/** 시킨 말의 줄기 → 「…기」. 「-으라」의 「으」는 뗀다(「잡으라」 → 「잡기」) */
function toNoun(stem: string): string {
  const s = stem.endsWith('으') && stem.length > 1 && finalJamo(stem.slice(-2, -1)) > 0 ? stem.slice(0, -1) : stem;
  return `${s}기`;
}

const NIEUN = 4;
/** 받침 번호(0 = 없음, 4 = ㄴ). 한글 음절이 아니면 -1 */
function finalJamo(ch: string): number {
  const code = ch.charCodeAt(0) - 0xac00;
  if (Number.isNaN(code) || code < 0 || code > 11171) return -1;
  return code % 28;
}
