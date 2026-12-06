/**
 * judo-log(v1)의 기술 ID → 통합 기술 ID.
 *
 * v1은 짧은 별칭형 ID(`osoto`, `kesa`)를 썼고, 통합 DB는 judo 사전 앱의 강도관 로마자 ID(`o-soto-gari`)를 쓴다.
 * 저장 데이터 마이그레이션(`lib/migrate.ts`)과 백업 가져오기가 이 표로 ID를 옮긴다.
 * 이 표에서 항목을 지우지 말 것. 오래된 백업 파일이 언제든 들어올 수 있다.
 */
export const LEGACY_TECHNIQUE_ID_MAP: Readonly<Record<string, string>> = {
  osoto: 'o-soto-gari',
  ouchi: 'o-uchi-gari',
  seoi: 'seoi-nage',
  ukigoshi: 'uki-goshi',
  kesa: 'kesa-gatame',
  'okuri-ashi': 'okuri-ashi-harai',
  uchimata: 'uchi-mata',
  'harai-goshi': 'harai-goshi',
  'tai-otoshi': 'tai-otoshi',
  'ippon-seoi': 'ippon-seoi-nage',
  'kata-guruma': 'kata-guruma',
  'o-goshi': 'o-goshi',
  'koshi-guruma': 'koshi-guruma',
  'tsurikomi-goshi': 'tsurikomi-goshi',
  'hane-goshi': 'hane-goshi',
  'osoto-otoshi': 'o-soto-otoshi',
  kouchi: 'ko-uchi-gari',
  'kosoto-gari': 'ko-soto-gari',
  'kosoto-gake': 'ko-soto-gake',
  sasae: 'sasae-tsurikomi-ashi',
  'hiza-guruma': 'hiza-guruma',
  'kata-gatame': 'kata-gatame',
  'kami-shiho': 'kami-shiho-gatame',
  'yoko-shiho': 'yoko-shiho-gatame',
  'tate-shiho': 'tate-shiho-gatame',
  'nami-juji': 'nami-juji-jime',
  'hadaka-jime': 'hadaka-jime',
  'okuri-eri': 'okuri-eri-jime',
  sankaku: 'sankaku-jime',
  'juji-gatame': 'ude-hishigi-juji-gatame',
};

/** 옛 ID면 새 ID로, 이미 새 ID거나 모르는 ID면 그대로 돌려준다(모르는 ID도 버리지 않는다). */
export function toCurrentTechniqueId(id: string): string {
  return LEGACY_TECHNIQUE_ID_MAP[id] ?? id;
}
