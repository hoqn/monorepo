/**
 * 가이드가 있는 기술과 안전 등급. 목록 화면이 「가이드」 표시를 붙일 때 쓴다.
 *
 * 가이드 본문(`technique-guides.ts`, 원본 JSON 약 117KB)은 상세 화면과 함께 지연 로딩한다.
 * 목록이 그 본문 전체를 첫 화면 번들로 끌어오지 않도록 여기에 ID만 따로 적었다.
 * 원본과 어긋나면 `__tests__/technique-guides.test.ts`가 잡는다.
 */
export const GUIDE_SAFETY_LEVEL: Record<string, 'high' | 'normal'> = {
  'o-soto-gari': 'high',
  'seoi-nage': 'normal',
  'o-uchi-gari': 'normal',
  'hiza-guruma': 'normal',
  'sasae-tsurikomi-ashi': 'normal',
  'de-ashi-harai': 'normal',
  'o-goshi': 'normal',
  'uki-goshi': 'normal',
  'tai-otoshi': 'normal',
  'ko-uchi-gari': 'normal',
  'tsurikomi-goshi': 'normal',
  'kesa-gatame': 'normal',
  'yoko-shiho-gatame': 'normal',
  'kami-shiho-gatame': 'normal',
  'harai-goshi': 'high',
  'uchi-mata': 'high',
  'tomoe-nage': 'high',
  'nami-juji-jime': 'high',
  'hadaka-jime': 'high',
  'ude-hishigi-juji-gatame': 'high',
  'ippon-seoi-nage': 'normal',
  'seoi-otoshi': 'high',
  'o-soto-otoshi': 'high',
  'kuzure-kesa-gatame': 'normal',
  'okuri-ashi-harai': 'normal',
  'ko-soto-gari': 'normal',
  'hane-goshi': 'high',
  'koshi-guruma': 'normal',
  'kata-gatame': 'normal',
  'tate-shiho-gatame': 'normal',
  'okuri-eri-jime': 'high',
  'ude-garami': 'high',
  'yoko-otoshi': 'high',
  'kata-guruma': 'normal',
  'sumi-gaeshi': 'high',
  'tani-otoshi': 'high',
};

export function hasGuide(techniqueId: string): boolean {
  return GUIDE_SAFETY_LEVEL[techniqueId] !== undefined;
}
