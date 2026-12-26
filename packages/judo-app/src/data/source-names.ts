/**
 * 출처를 항목 옆에 짧게 붙일 때 쓰는 이름. 출처 ID 앞머리로 고른다.
 * 가이드 원본(JSON)을 끌어오지 않는 작은 표라, 첫 화면 번들에 있는 복습 화면도 출처 줄을 만들 수 있다.
 * 앞머리가 표에 없으면 null이고, 원본을 가진 쪽(`technique-guides.ts`)은 발행처 원문을 그대로 쓴다(지어내지 않는다).
 */
const SHORT_BY_PREFIX: Array<[string, string]> = [
  ['kodokan-', '강도관'],
  ['ijf-', '국제유도연맹'],
  ['ajjf-', '전일본유도연맹'],
  ['mext-', '일본 문부과학성'],
  ['jsa-', '일본 스포츠청'],
  ['iwate-', '이와테현 연수 자료'],
  ['miyagi-boe-', '미야기현 교육위원회'],
  ['tokyo-boe-', '도쿄도 교육위원회'],
  ['bja-', '영국유도협회'],
  ['mju-', '명지대 강의계획서'],
  ['deguchi-2013', '데구치 외 2013'],
  ['deguchi-2014', '데구치 외 2014'],
  ['imamura-2006', '이마무라 외 2006'],
  ['lee-2008', '이영철 외 2008'],
  ['nakatani-2017', '나카타니 외 2017'],
  ['okamoto-2016', '오카모토 2016'],
];

export function shortNameOfSourceId(id: string): string | null {
  return SHORT_BY_PREFIX.find(([prefix]) => id.startsWith(prefix))?.[1] ?? null;
}
