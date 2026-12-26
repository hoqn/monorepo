/**
 * 헷갈리는 기술 묶음(스펙 7-4). 묶음에 넣는 것은 「이름이 비슷해 헷갈린다」는 편집 판단이라 출처가 필요 없다.
 * **차이 문장(`differences`)은 가이드 원문에서 그대로** 가져오고 어느 가이드의 어느 칸인지 적는다
 * (`confusables.test.ts`가 원문에 그대로 있는지 본다). 출처 있는 차이 문장이 없으면 비워 두고 「사범님께 물어봐요」.
 * 가이드 없는 기술의 `description`은 출처가 달려 있지 않아 비교 칸에 쓰지 않는다.
 * 출처가 두 기술을 한 문장으로 맞대지 않았으면 한 문서(강도관 정의) 안의 두 정의에서 다른 부분만 옮긴다(2026-12-15, 가이드 .md 5장 18번).
 * **첫 줄은 두 기술의 핵심 차이 한 문장**이다(S씨 10차 써 보기 3). 이름의 역사·강도관 명칭 같은 이야기는 뒤에 둔다.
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
        // 강도관 해설이 직접 맞대어 말한 문장(Type 3). 예전의 「무릎이 매트에 닿은 채 던지면…」을 대신한다.
        // 두 기술의 핵심 차이 한 줄이라 맨 위에 둔다(S씨 10차 써 보기 3: 세 번째에 있어 내려야 보였다)
        text: '업어치기는 들어 올려 던지고, 업어떨어뜨리기는 끌어내려 던져요. 이때 한쪽 또는 두 무릎이 매트에 닿아야 해요.',
        techniqueId: 'seoi-otoshi',
        field: 'entry.keyPoints',
        sourceIds: ['kodokan-seoi-otoshi'],
      },
      {
        // 강도관 정의의 두 정의에서 다른 부분(오른손·오른팔)만. 두 기술 다 겨드랑이 밑으로 들어가서, 「겨드랑이 밑에 넣어」 대 「감싸 안아」로는
        // 차이가 단계 설명과 부딪혔다(S씨 써 보기 10). 깃을 잡은 채인지(업어치기 쓰리테)와 깃을 놓고 팔 전체로 끼우는지(한팔 짓기 1·2)로 가른다
        text: '업어치기는 오른손으로 깃을 잡은 채 오른 팔꿈치를 상대 오른겨드랑이 밑에 넣고, 한팔업어치기는 깃을 놓고 오른팔 전체를 상대 오른겨드랑이 밑으로 넣어 상대 오른팔을 안쪽에서 끼워 안아요.',
        techniqueId: 'ippon-seoi-nage',
        field: 'entry.keyPoints',
        sourceIds: ['kodokan-definitions', 'kodokan-ippon-seoi-nage'],
      },
      {
        // 이름 이야기(강도관에서 부르는 법)라 차이 문장 뒤에 둔다(S씨 10차 써 보기 3)
        text: "강도관에서 그냥 '세오이나게'라고 하면 두 손으로 잡는 형태(두손업어치기)를 가리켜요. 한 팔로 감싸는 형태는 별도 기술(한팔업어치기)이에요.",
        techniqueId: 'seoi-nage',
        field: 'summary',
        sourceIds: ['kodokan-seoi-nage'],
      },
    ],
    ask: '업어치기, 한팔업어치기, 업어떨어뜨리기는 언제 골라 써요?',
  },
  {
    ids: ['o-uchi-gari', 'ko-uchi-gari'],
    differences: [
      {
        // 강도관 정의의 두 정의에서 다른 부분(후리는 다리와 상대 다리)만
        text: '안다리후리기는 오른다리로 상대 왼다리를, 안뒤축후리기는 오른발로 상대 오른발을 안쪽에서 후려요.',
        techniqueId: 'ko-uchi-gari',
        field: 'entry.keyPoints',
        sourceIds: ['kodokan-definitions'],
      },
    ],
    ask: '안다리후리기와 안뒤축후리기는 언제 어느 쪽을 써요?',
  },
  {
    // 밭다리걸기는 영상이 없다
    ids: ['o-soto-gari', 'o-soto-otoshi'],
    differences: [
      {
        // IJF가 직접 맞대어 말한 문장. 차이를 앞에, 「거의 같다」를 뒤에 두었다(S씨 10차 써 보기 3, 모든 짝 첫 줄은 핵심 차이)
        text: '밭다리후리기는 상대 다리를 후리고, 밭다리걸기는 후리지 않고 다리를 위에서 내려 허벅지에 버팀목처럼 대요. 그 밖에는 거의 같아 가려내기 어려워요.',
        techniqueId: 'o-soto-otoshi',
        field: 'entry.keyPoints',
        sourceIds: ['ijf-o-soto-otoshi'],
      },
    ],
    ask: '밭다리후리기와 밭다리걸기는 어떻게 달라요?',
  },
  {
    ids: ['kesa-gatame', 'kuzure-kesa-gatame'],
    differences: [
      {
        // 강도관 정의의 두 정의에서 다른 부분(오른팔)만
        text: '곁누르기는 오른손으로 상대 목 뒤 깃을 잡고, 고쳐곁누르기는 오른팔을 상대 왼겨드랑이 밑으로 넣어요. 나머지는 같아요.',
        techniqueId: 'kuzure-kesa-gatame',
        field: 'entry.keyPoints',
        sourceIds: ['kodokan-definitions'],
      },
    ],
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
