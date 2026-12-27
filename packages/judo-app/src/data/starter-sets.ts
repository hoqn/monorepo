/**
 * 「추천 세트로 바로 시작」 1탭 연결 세트 템플릿.
 *
 * 지어내지 않는다: 모든 ID는 `techniques.ts`에 있고, 묶는 근거(`basis`)는 테스트가 확인한다.
 * - `core`: 모든 기술이 도감의 입문 핵심(`isCore: true`)이다. 연결을 주장하지 않는다.
 * - `hub`: 첫 기술에서 나머지 기술로 가는 연결이 `technique-guides.json` combinations에 있다.
 * - `chain`: 이웃한 두 기술(앞 → 뒤)마다 그 연결이 `technique-guides.json` combinations에 있다.
 */
export type StarterBasis = 'core' | 'hub' | 'chain';

export interface StarterComboSet {
  id: string;
  name: string;
  subtitle: string;
  basis: StarterBasis;
  techniqueIds: readonly string[];
}

export const STARTER_COMBO_SETS: readonly StarterComboSet[] = [
  {
    id: 'starter-core-4',
    name: '입문 핵심 4기술',
    subtitle: '입문 핵심 메치기 셋과 누르기 하나',
    basis: 'core',
    techniqueIds: ['seoi-nage', 'o-uchi-gari', 'o-soto-gari', 'kesa-gatame'],
  },
  {
    id: 'starter-o-uchi-hub',
    name: '안다리후리기 연결',
    subtitle: '안다리후리기에서 앞뒤로 잇는 세 갈래',
    basis: 'hub',
    techniqueIds: ['o-uchi-gari', 'seoi-nage', 'tai-otoshi', 'o-soto-gari'],
  },
  {
    id: 'starter-osaekomi-chain',
    name: '누르기 이어가기',
    subtitle: '곁누르기에서 가로누르기, 위누르기로',
    basis: 'chain',
    techniqueIds: ['kesa-gatame', 'yoko-shiho-gatame', 'kami-shiho-gatame'],
  },
  {
    id: 'starter-koshi-ashi',
    name: '입문 허리·발 메치기',
    subtitle: '입문 핵심 허리기술 둘과 발기술 둘',
    basis: 'core',
    techniqueIds: ['o-goshi', 'harai-goshi', 'uchi-mata', 'ko-uchi-gari'],
  },
];
