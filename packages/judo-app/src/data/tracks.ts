/**
 * 강도관(Kodokan) 1920년 고쿄노와자(五教の技) 분류 및 도감 참고 트랙.
 * 수련 체크리스트·진도 기록이 아니라, 기술을 계통별·주제별로 묶어 찾아보는 순수 레퍼런스 색인이다.
 */

export type GokyoGroupId =
  | 'dai-ikkyo'
  | 'dai-nikyo'
  | 'dai-sankyo'
  | 'dai-yonkyo'
  | 'dai-gokyo'
  | 'gokyo-extra';

export interface GokyoGroup {
  id: GokyoGroupId;
  title: string;
  subtitle: string;
  kanji: string;
  /** 강도관 1920 고쿄 원전 수록 수 (1~5교는 각 8기술, 고쿄 외는 null) */
  canonicalTotal: number | null;
  note: string;
  techniqueIds: readonly string[];
}

export const GOKYO_GROUPS: readonly GokyoGroup[] = [
  {
    id: 'dai-ikkyo',
    title: '제1교',
    subtitle: '기초 메치기 8기술 (도감 수록 8 / 원전 8)',
    kanji: '第一教',
    canonicalTotal: 8,
    note: '강도관 고쿄 첫 단계 8기술이 모두 수록돼 있어요.',
    techniqueIds: [
      'de-ashi-harai',
      'hiza-guruma',
      'sasae-tsurikomi-ashi',
      'uki-goshi',
      'o-soto-gari',
      'o-goshi',
      'o-uchi-gari',
      'seoi-nage',
    ],
  },
  {
    id: 'dai-nikyo',
    title: '제2교',
    subtitle: '핵심 발·허리·손기술 8기술 (도감 수록 8 / 원전 8)',
    kanji: '第二教',
    canonicalTotal: 8,
    note: '강도관 고쿄 둘째 단계 8기술이 모두 수록돼 있어요.',
    techniqueIds: [
      'ko-soto-gari',
      'ko-uchi-gari',
      'koshi-guruma',
      'tsurikomi-goshi',
      'okuri-ashi-harai',
      'tai-otoshi',
      'harai-goshi',
      'uchi-mata',
    ],
  },
  {
    id: 'dai-sankyo',
    title: '제3교',
    subtitle: '응용·누워메치기 입문 (도감 수록 5 / 원전 8)',
    kanji: '第三教',
    canonicalTotal: 8,
    note: '원전 8기술 가운데 도감에 수록된 5기술을 모아 보여줘요.',
    techniqueIds: [
      'ko-soto-gake',
      'yoko-otoshi',
      'hane-goshi',
      'tomoe-nage',
      'kata-guruma',
    ],
  },
  {
    id: 'dai-yonkyo',
    title: '제4교',
    subtitle: '누워메치기·되치기 계열 (도감 수록 3 / 원전 8)',
    kanji: '第四教',
    canonicalTotal: 8,
    note: '원전 8기술 가운데 도감에 수록된 3기술을 모아 보여줘요.',
    techniqueIds: ['sumi-gaeshi', 'tani-otoshi', 'uki-otoshi'],
  },
  {
    id: 'dai-gokyo',
    title: '제5교',
    subtitle: '고난도 메치기 (도감 수록 1 / 원전 8)',
    kanji: '第五教',
    canonicalTotal: 8,
    note: '원전 8기술 가운데 도감에 수록된 1기술(뒤안아던지기)을 보여줘요.',
    techniqueIds: ['ura-nage'],
  },
  {
    id: 'gokyo-extra',
    title: '고쿄 외 메치기',
    subtitle: '1895 구 고쿄(省かれた技) 2 · 1982 신명칭(新名称の技) 2',
    kanji: '五教外',
    canonicalTotal: null,
    note: '1920 고쿄 40기술 밖의 강도관 메치기예요. 업어떨어뜨리기·밭다리걸기는 1895 구 고쿄, 한팔업어치기·소매들어허리채기는 1982 신명칭 분류예요.',
    techniqueIds: [
      'seoi-otoshi',
      'o-soto-otoshi',
      'ippon-seoi-nage',
      'sode-tsurikomi-goshi',
    ],
  },
];

export type TrackSlug = 'gokyo' | 'beginner-path' | 'grappling-escapes' | 'combos-focus';

export interface TrackSection {
  id: string;
  title: string;
  subtitle: string;
  fundamentalIds?: readonly string[];
  techniqueIds?: readonly string[];
  /** CONFUSABLES 배열 인덱스 */
  confusableIndices?: readonly number[];
  /** true이면 기술 행을 연결 흐름 지도(`/flow/[id]`)로 연결하도록 안내한다 */
  flowLink?: boolean;
}

export interface CuratedTrack {
  slug: TrackSlug;
  title: string;
  subtitle: string;
  badge: string;
  icon: 'layers-outline' | 'footsteps-outline' | 'shield-outline' | 'git-compare-outline';
  sections: readonly TrackSection[];
}

export const CURATED_TRACKS: readonly CuratedTrack[] = [
  {
    slug: 'gokyo',
    title: '고쿄노와자 (메치기 5교)',
    subtitle: '강도관 1920 5교와 고쿄 외 메치기 29기술을 계통대로 모아 봐요',
    badge: '29기술',
    icon: 'layers-outline',
    sections: GOKYO_GROUPS.map((g) => ({
      id: g.id,
      title: `${g.title} · ${g.kanji}`,
      subtitle: g.subtitle,
      techniqueIds: g.techniqueIds,
    })),
  },
  {
    slug: 'beginner-path',
    title: '입문 첫 걸음',
    subtitle: '낙법·예법·기본 움직임부터 입문 핵심 메치기와 곁누르기까지',
    badge: '기초 3 + 7기술',
    icon: 'footsteps-outline',
    sections: [
      {
        id: 'fundamentals',
        title: '먼저 익히는 기본기 3종',
        subtitle: '던지기보다 먼저 몸에 붙이는 낙법·예법·기본 이동',
        fundamentalIds: ['ukemi', 'reiho', 'basic-movements'],
      },
      {
        id: 'core-throws',
        title: '입문 핵심 메치기',
        subtitle: '제1·2교 가운데 도장에서 가장 먼저 접하는 대표 메치기',
        techniqueIds: [
          'seoi-nage',
          'o-soto-gari',
          'o-uchi-gari',
          'ko-uchi-gari',
          'uki-goshi',
          'o-goshi',
        ],
      },
      {
        id: 'core-pin',
        title: '입문 핵심 굳히기',
        subtitle: '메치기 뒤 자연스럽게 이어지는 기본 누르기',
        techniqueIds: ['kesa-gatame'],
      },
    ],
  },
  {
    slug: 'grappling-escapes',
    title: '굳히기 · 탈출 세트',
    subtitle: '탈출 영상이 함께 있는 누르기 6종과 조르기·꺾기 20기술 모아보기',
    badge: '20기술',
    icon: 'shield-outline',
    sections: [
      {
        id: 'osaekomi-pins',
        title: '누르기 6종 (전원 탈출 영상 수록)',
        subtitle: '6개 기술 모두 시연 영상과 탈출법 영상을 전환해 볼 수 있어요',
        techniqueIds: [
          'kesa-gatame',
          'kuzure-kesa-gatame',
          'kata-gatame',
          'kami-shiho-gatame',
          'yoko-shiho-gatame',
          'tate-shiho-gatame',
        ],
      },
      {
        id: 'shime',
        title: '조르기 4종',
        subtitle: '깃이나 팔로 목을 압박하는 기본 조르기',
        techniqueIds: ['nami-juji-jime', 'hadaka-jime', 'okuri-eri-jime', 'sankaku-jime'],
      },
      {
        id: 'kansetsu',
        title: '꺾기 10종 (시합 금지 1종 포함)',
        subtitle: '팔꿈치 관절기 9종과 시합 금지(형 전용) 다리얽어비틀기 1종',
        techniqueIds: [
          'ude-garami',
          'ude-hishigi-juji-gatame',
          'ude-hishigi-ude-gatame',
          'ude-hishigi-hiza-gatame',
          'ude-hishigi-waki-gatame',
          'ude-hishigi-hara-gatame',
          'ude-hishigi-ashi-gatame',
          'ude-hishigi-te-gatame',
          'ude-hishigi-sankaku-gatame',
          'ashi-garami',
        ],
      },
    ],
  },
  {
    slug: 'combos-focus',
    title: '헷갈리는 기술 · 연결 심화',
    subtitle: '4대 혼동 묶음 대조와 연결·되치기 핵심 허브 기술을 모아 봐요',
    badge: '4묶음 + 5허브',
    icon: 'git-compare-outline',
    sections: [
      {
        id: 'confusable-groups',
        title: '헷갈리는 기술 4묶음',
        subtitle: '비슷한 기술을 나란히 대조해 핵심 차이를 확인해요',
        confusableIndices: [0, 1, 2, 3],
      },
      {
        id: 'flow-hubs',
        title: '연결·되치기 핵심 허브',
        subtitle: '연결 공격과 되치기 관계가 가장 많이 모이는 대표 기술',
        techniqueIds: [
          'o-uchi-gari',
          'o-soto-gari',
          'ko-uchi-gari',
          'kesa-gatame',
          'yoko-shiho-gatame',
        ],
        flowLink: true,
      },
    ],
  },
];

const TRACK_BY_SLUG = new Map<string, CuratedTrack>(
  CURATED_TRACKS.map((track) => [track.slug, track]),
);

const GOKYO_GROUP_BY_TECH = new Map<string, GokyoGroup>();
for (const group of GOKYO_GROUPS) {
  for (const id of group.techniqueIds) {
    GOKYO_GROUP_BY_TECH.set(id, group);
  }
}

export function trackBySlug(slug: string): CuratedTrack | undefined {
  return TRACK_BY_SLUG.get(slug);
}

export function gokyoGroupFor(techniqueId: string): GokyoGroup | undefined {
  return GOKYO_GROUP_BY_TECH.get(techniqueId);
}

export function gokyoLabelFor(techniqueId: string): string | undefined {
  return GOKYO_GROUP_BY_TECH.get(techniqueId)?.title;
}
