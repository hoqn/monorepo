/**
 * 헷갈리는 기술 묶음(스펙 7-4). 묶음에 넣는 것은 「이름이 비슷해 헷갈린다」는 편집 판단이라 출처가 필요 없다.
 * **차이 문장(`differences`)은 가이드 원문에서 그대로** 가져오고 어느 가이드의 어느 칸인지 적는다
 * (`confusables.test.ts`가 원문에 그대로 있는지 본다). 출처 있는 차이 문장이 없으면 비워 두고 「사범님께 물어봐요」.
 * 가이드 없는 기술의 `description`은 출처가 달려 있지 않아 비교 칸에 쓰지 않는다.
 *
 * 가이드 JSON을 import하지 않는다(상세 첫 화면이 묶음 여부만 알면 된다). 비교 시트 본문은 지연 로딩.
 */

/** 차이 문장이 있는 가이드 칸 */
export type DifferenceField = 'summary' | 'entry.keyPoints' | 'entry.steps' | 'entry.kuzushi';

export const DIFFERENCE_FIELD_LABEL: Record<DifferenceField, string> = {
  summary: '요약',
  'entry.keyPoints': '핵심 포인트',
  'entry.steps': '단계',
  'entry.kuzushi': '무너뜨리기 방향',
};

export interface ConfusableDifference {
  /** 가이드 원문 그대로(화면은 괄호 속 한자만 숨긴다) */
  text: string;
  /** 어느 가이드 */
  techniqueId: string;
  field: DifferenceField;
  /** 이 문장의 출처. 그 가이드가 인용한 출처 중에서 */
  sourceIds: string[];
}

export interface ConfusableGroup {
  /** 묶음의 기술(통합 DB ID) */
  ids: string[];
  differences: ConfusableDifference[];
  /** 「사범님께 물을 것」에 담을 질문(해요체 물음표) */
  ask: string;
}

export const CONFUSABLES: ConfusableGroup[] = [
  {
    ids: ['seoi-nage', 'ippon-seoi-nage', 'seoi-otoshi'],
    differences: [
      {
        text: "강도관에서 그냥 '세오이나게'라고 하면 두 손으로 잡는 형태(두손업어치기)를 가리켜요. 한 팔로 감싸는 형태는 별도 기술(한팔업어치기)이에요.",
        techniqueId: 'seoi-nage',
        field: 'summary',
        sourceIds: ['kodokan-seoi-nage'],
      },
      {
        text: '무릎이 매트에 닿은 채 던지면 업어떨어뜨리기(背負落)로 분류해요.',
        techniqueId: 'seoi-nage',
        field: 'entry.keyPoints',
        sourceIds: ['kodokan-seoi-otoshi'],
      },
    ],
    ask: '업어치기, 한팔업어치기, 업어떨어뜨리기는 언제 골라 써요?',
  },
  {
    // 두 가이드의 무너뜨리기 방향·거는 곳은 비교 줄에 나온다. 「차이」로 따로 쓴 출처 문장은 없다.
    ids: ['o-uchi-gari', 'ko-uchi-gari'],
    differences: [],
    ask: '안다리후리기와 안뒤축후리기는 언제 어느 쪽을 써요?',
  },
  {
    // 밭다리걸기는 영상·설명·가이드가 모두 없다
    ids: ['o-soto-gari', 'o-soto-otoshi'],
    differences: [],
    ask: '밭다리후리기와 밭다리걸기는 어떻게 달라요?',
  },
  {
    // 고쳐곁누르기는 가이드가 없다
    ids: ['kesa-gatame', 'kuzure-kesa-gatame'],
    differences: [],
    ask: '곁누르기와 고쳐곁누르기는 무엇이 달라요?',
  },
];

export function confusableOf(techniqueId: string): ConfusableGroup | undefined {
  return CONFUSABLES.find((g) => g.ids.includes(techniqueId));
}

/** 시트에서 보일 순서: 연 기술 먼저, 나머지는 묶음 순서 */
export function orderedFor(group: ConfusableGroup, openedId: string): string[] {
  return [openedId, ...group.ids.filter((id) => id !== openedId)];
}
