import type { PlanPart } from '../types';

/**
 * 상대가 걸어올 때 대응 칸의 기본값(방어 가이드의 `defenseCue`). `guide-index.ts`처럼 첫 화면이 가이드 본문 없이 쓰려고
 * 따로 적었다(「다음 순간으로」의 문장 미리보기). 원본과 어긋나면 `__tests__/defense-guides.test.ts`가 잡는다.
 *
 * 업어치기는 막는 동작이 아니라 하지 말 것(`isAvoid`)이다. 화면은 「하지 말 것」 표시를 함께 보인다.
 */
function cue(techniqueId: string, text: string, sourceIds: string[], isAvoid = false): PlanPart {
  return {
    text,
    origin: { kind: 'defense', field: 'cue', techniqueId, index: 0, sourceIds, ...(isAvoid ? { isAvoid } : {}) },
  };
}

export const DEFENSE_CUES: Readonly<Record<string, PlanPart>> = {
  'o-soto-gari': cue('o-soto-gari', '오른발 뒤로 빼기', [
    'kodokan-uki-otoshi',
    'kodokan-sukui-nage',
    'mext-safety-2012-practice',
  ]),
  'seoi-nage': cue('seoi-nage', '머리로 버티지 않기', ['ajjf-safety-6', 'kodokan-kibisu-gaeshi'], true),
  'o-uchi-gari': cue('o-uchi-gari', '왼발 뒤로 빼기', ['kodokan-uki-otoshi', 'ajjf-safety-6']),
  'ko-uchi-gari': cue('ko-uchi-gari', '오른발 띄우기', [
    'kodokan-kouchi-gaeshi',
    'kodokan-kibisu-gaeshi',
    'mext-safety-2012-practice',
  ]),
};
