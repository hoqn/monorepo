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
