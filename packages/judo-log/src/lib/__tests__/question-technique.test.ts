import { describe, expect, it } from 'vitest';
import { QUESTION_CHIP_MAX, questionChipIds, techniqueMentioned } from '../question-technique';
import { isQuestionListOpenAtStart } from '../question-list-pref';

// 7차 써 보기 3: 질문 적기 시트 「어느 기술?」
describe('적은 글에 든 기술', () => {
  it('한국어 이름이 들어 있으면 그 기술', () => {
    expect(techniqueMentioned('업어치기 들어갈 때 무릎은?')).toBe('seoi-nage');
    expect(techniqueMentioned('밭다리후리기에서 발끝 방향')).toBe('o-soto-gari');
  });

  it('띄어 써도 찾는다', () => {
    expect(techniqueMentioned('업어 치기 손 위치')).toBe('seoi-nage');
  });

  it('더 긴 이름이 이긴다(한팔업어치기 ⊃ 업어치기)', () => {
    expect(techniqueMentioned('한팔업어치기 잡는 법')).toBe('ippon-seoi-nage');
  });

  it('도장에서 부르는 별칭(세 글자 이상)도 찾는다', () => {
    expect(techniqueMentioned('허벅다리 들어갈 때 중심')).toBe('uchi-mata');
  });

  it('길이가 같으면 먼저 나온 것', () => {
    const a = techniqueMentioned('안다리후리기 하고 밭다리후리기');
    expect(a).toBe('o-uchi-gari');
  });

  it('두 글자 별칭이나 기술 이름이 없으면 고르지 않는다', () => {
    expect(techniqueMentioned('맞잡기 전에 발은 어디에 둬요?')).toBeUndefined();
    expect(techniqueMentioned('업어 줄까요')).toBeUndefined();
    expect(techniqueMentioned('')).toBeUndefined();
  });
});

describe('「어느 기술?」 칩', () => {
  it('최근 본 기술 → 내 기술 순, 겹치지 않게, 최대 개수', () => {
    expect(questionChipIds(['a', 'b'], ['b', 'c'], undefined)).toEqual(['a', 'b', 'c']);
    const many = Array.from({ length: 10 }, (_, i) => `t${i}`);
    expect(questionChipIds(many, [], undefined)).toHaveLength(QUESTION_CHIP_MAX);
  });

  it('고른 기술이 목록에 없으면 맨 앞에 붙는다. 있으면 그 자리', () => {
    expect(questionChipIds(['a', 'b'], [], 'z')).toEqual(['z', 'a', 'b']);
    expect(questionChipIds(['a', 'b'], [], 'b')).toEqual(['a', 'b']);
    expect(questionChipIds([], [], 'z')).toEqual(['z']);
  });
});

// 7차 써 보기 8
describe('홈 「사범님께 물을 것」 펼침 기억', () => {
  it('접은 적이 없으면 펼치고, 접었으면 접은 채로', () => {
    expect(isQuestionListOpenAtStart(null)).toBe(true);
    expect(isQuestionListOpenAtStart('true')).toBe(false);
    expect(isQuestionListOpenAtStart('false')).toBe(true);
  });
});
