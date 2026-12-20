/**
 * 홈 「사범님께 물을 것」 목록을 펼쳐 둘지(7차 써 보기 8). 질문이 있으면 기본으로 펼치고, 사용자가 접으면 그 상태를 기억한다.
 * 전에는 수련일과 그다음 날만 펼쳐서, 다른 날엔 홈에 올 때마다 접혀 있었다.
 * 기기 설정이라 앱 상태·백업이 아니라 localStorage에 둔다(「0.5배」와 같은 꼴, `lib/youtube.ts`).
 */

const KEY = 'judo-log:questions-collapsed';

/** 저장값을 읽은 뒤 처음 펼칠지. 접은 적이 없으면(저장값 없음) 펼친다 */
export function isQuestionListOpenAtStart(stored: string | null): boolean {
  return stored !== 'true';
}

export const questionListPref = {
  /** 처음 펼칠지 */
  isOpen(): boolean {
    try {
      return isQuestionListOpenAtStart(localStorage.getItem(KEY));
    } catch {
      return true;
    }
  },
  /** 펼치거나 접은 것을 기억한다. 펼치면 저장값을 지운다(기본이 펼침) */
  set(isOpen: boolean): void {
    try {
      if (isOpen) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, 'true');
    } catch {
      // no-op
    }
  },
};
