/** 받침 유무로 조사를 고른다. 기술 이름 뒤에 붙는 앱 문구(질문 틀)에만 쓴다. */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return false;
  return code % 28 !== 0;
}

/** josa('밭다리후리기', '이', '가') → '밭다리후리기가' */
export function josa(word: string, withBatchim: string, without: string): string {
  return `${word}${hasBatchim(word) ? withBatchim : without}`;
}

/** 받침의 종성 번호(0 = 받침 없음, 8 = ㄹ). 한글이 아니면 -1. */
function finalConsonant(word: string): number {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (Number.isNaN(code) || code < 0 || code > 11171) return -1;
  return code % 28;
}

/**
 * 계획 문장의 조사(설계 2-4). 사용자가 쓴 말도 들어오므로 받침으로 고른다.
 * 「로」는 받침이 없거나 ㄹ이면 「로」, 그 밖은 「으로」. 한글로 끝나지 않으면(○○, 영문) 받침 없는 쪽.
 */
export function withJosa(word: string, particle: '로' | '가' | '는' | '를'): string {
  const jong = finalConsonant(word);
  const hasFinal = jong > 0;
  switch (particle) {
    case '로':
      return `${word}${hasFinal && jong !== 8 ? '으로' : '로'}`;
    case '가':
      return `${word}${hasFinal ? '이' : '가'}`;
    case '는':
      return `${word}${hasFinal ? '은' : '는'}`;
    case '를':
      return `${word}${hasFinal ? '을' : '를'}`;
  }
}
