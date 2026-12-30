import { defenseSources } from '../data/defense-guides';
import type { DefenseGuide } from '../data/defense-types';
import type { TechniqueGuide } from '../data/guide-types';
import { sourceShortName } from '../data/technique-guides';

/**
 * 항목 바로 아래 출처 줄(「출처 · 강도관 · 3쪽」)을 만드는 순수 함수와 PDF 쪽 표.
 *
 * 「표준 설명은 지어내지 않는다」: 쪽 번호는 PDF를 내려받아 쪽마다 글을 뽑아 읽고 맞춘 것만 적는다.
 * 확인 방법과 쪽마다 맞춘 원문 글귀, 쪽을 달지 않은 PDF와 그 까닭은 v8 출처 링크 작업 보고서(REPORT.md)에 있다.
 * - `pdfPage`: PDF 파일 안의 쪽 순서(1부터). 뷰어의 `#page=N`이 이 값을 쓴다.
 * - `label`: 화면에 보이는 쪽. 문서에 인쇄된 쪽 번호가 있으면 그 번호(표지·차례 때문에 pdfPage와 다를 수 있다),
 *   없으면 PDF 쪽 순서다.
 * 가이드 원문(JSON)의 출처 URL은 고치지 않는다. 쪽은 이 파일에만 둔다.
 */
export interface PdfPageRef {
  /** PDF 안의 쪽 순서, 1부터 */
  pdfPage: number;
  /** 화면에 보이는 짧은 쪽 표기. 예: '157쪽' */
  label: string;
}

const p = (pdfPage: number, label: string): PdfPageRef => ({ pdfPage, label });

/** 출처 하나가 늘 한 쪽만 가리킬 때(한 쪽짜리 발췌, 기술 하나만 인용한 문서) */
export const SOURCE_PDF_PAGE: Readonly<Record<string, PdfPageRef>> = {
  // 문부과학성 『柔道指導の手引(二訂版)』 제4장 연락변화 발췌, 쪽마다 한 파일
  'mext-tebiki-ch4-45': p(1, '110쪽'),
  'mext-tebiki-ch4-46': p(1, '111쪽'),
  'mext-tebiki-ch4-47': p(1, '112쪽'),
  // 2025-04-22판 변경 표시본: 겨드랑이대팔꺾기 조항을 지운 곳(Article 18.2.2)
  'ijf-sor-2025-changes': p(264, '264쪽'),
  // 제9주 「밭다리후리기, 벽짚고 밭다리후리기」
  'mju-judo1-syllabus': p(2, '2쪽'),
};

/** 여러 기술을 한 문서에 담은 출처: (기술, 출처)마다 그 기술을 다룬 쪽 */
const KODOKAN_DEFINITIONS: Readonly<Record<string, number>> = {
  'seoi-nage': 1,
  'ippon-seoi-nage': 1,
  'tai-otoshi': 1,
  'kata-guruma': 1,
  'seoi-otoshi': 1,
  'uki-otoshi': 1,
  'uki-goshi': 2,
  'o-goshi': 2,
  'koshi-guruma': 2,
  'tsurikomi-goshi': 2,
  'harai-goshi': 2,
  'sode-tsurikomi-goshi': 2,
  'hane-goshi': 2,
  'de-ashi-harai': 2,
  'hiza-guruma': 3,
  'sasae-tsurikomi-ashi': 3,
  'o-soto-gari': 3,
  'o-uchi-gari': 3,
  'ko-soto-gari': 3,
  'ko-uchi-gari': 3,
  'okuri-ashi-harai': 3,
  'uchi-mata': 3,
  'o-soto-otoshi': 3,
  'ko-soto-gake': 3,
  'tomoe-nage': 4,
  'ura-nage': 4,
  'sumi-gaeshi': 4,
  'yoko-otoshi': 4,
  'tani-otoshi': 4,
  'kesa-gatame': 6,
  'kuzure-kesa-gatame': 6,
  'kata-gatame': 6,
  'kami-shiho-gatame': 6,
  'yoko-shiho-gatame': 6,
  'tate-shiho-gatame': 6,
  'nami-juji-jime': 6,
  'hadaka-jime': 7,
  'okuri-eri-jime': 7,
  'sankaku-jime': 7,
  'ude-garami': 7,
  'ude-hishigi-juji-gatame': 7,
  'ude-hishigi-ude-gatame': 8,
  'ude-hishigi-hiza-gatame': 8,
  'ude-hishigi-waki-gatame': 8,
  'ude-hishigi-hara-gatame': 8,
  'ude-hishigi-ashi-gatame': 8,
  'ude-hishigi-te-gatame': 8,
  'ude-hishigi-sankaku-gatame': 8,
  'ashi-garami': 8,
};

/** 출처 → 기술 → 쪽. 아래에서 기술 → 출처 → 쪽으로 뒤집는다(읽기 쉽게 출처별로 적었다). */
const BY_SOURCE: Readonly<Record<string, Readonly<Record<string, PdfPageRef>>>> = {
  // 쪽 번호가 인쇄되지 않은 8쪽 문서: 기술 정의가 실린 쪽
  'kodokan-definitions': Object.fromEntries(
    Object.entries(KODOKAN_DEFINITIONS).map(([tid, page]) => [tid, p(page, `${page}쪽`)]),
  ),
  // 학습지도요령 해설(중학교) 3학년 「投げ技の連絡」 본문
  'mext-cos-commentary': {
    'seoi-nage': p(163, '157쪽'),
    'tsurikomi-goshi': p(163, '157쪽'),
    'o-uchi-gari': p(163, '157쪽'),
  },
  // 학습지도요령 해설(고등학교) 「次の年次以降」 연락 기술
  'mext-hs-commentary': {
    'harai-goshi': p(157, '145쪽'),
    'tsurikomi-goshi': p(157, '145쪽'),
    'tai-otoshi': p(157, '145쪽'),
    'o-uchi-gari': p(157, '145쪽'),
    'kesa-gatame': p(158, '146쪽'),
    'yoko-shiho-gatame': p(158, '146쪽'),
    'kata-gatame': p(158, '146쪽'),
    'tate-shiho-gatame': p(158, '146쪽'),
  },
  // 2012 안전 지도: 6개 기본 기술 사고 표(12쪽), 굳히기는 누르기만 다룬다는 ④(10쪽)
  'mext-safety-2012-practice': {
    'tai-otoshi': p(4, '12쪽'),
    'o-goshi': p(4, '12쪽'),
    'hiza-guruma': p(4, '12쪽'),
    'o-soto-gari': p(4, '12쪽'),
    'sasae-tsurikomi-ashi': p(4, '12쪽'),
    'ko-uchi-gari': p(4, '12쪽'),
    'kesa-gatame': p(2, '10쪽'),
    'kuzure-kesa-gatame': p(2, '10쪽'),
    'kata-gatame': p(2, '10쪽'),
    'kami-shiho-gatame': p(2, '10쪽'),
    'yoko-shiho-gatame': p(2, '10쪽'),
    'tate-shiho-gatame': p(2, '10쪽'),
    'nami-juji-jime': p(2, '10쪽'),
    'hadaka-jime': p(2, '10쪽'),
    'okuri-eri-jime': p(2, '10쪽'),
    'sankaku-jime': p(2, '10쪽'),
    'ude-garami': p(2, '10쪽'),
    'ude-hishigi-juji-gatame': p(2, '10쪽'),
    'ude-hishigi-ude-gatame': p(2, '10쪽'),
    'ude-hishigi-hiza-gatame': p(2, '10쪽'),
    'ude-hishigi-waki-gatame': p(2, '10쪽'),
    'ude-hishigi-hara-gatame': p(2, '10쪽'),
    'ude-hishigi-ashi-gatame': p(2, '10쪽'),
    'ude-hishigi-te-gatame': p(2, '10쪽'),
    'ude-hishigi-sankaku-gatame': p(2, '10쪽'),
  },
  // 2012 안전 지도 참고 자료: 기술마다 사진과 설명
  'mext-safety-2012-ref': {
    'tai-otoshi': p(1, '15쪽'),
    'o-goshi': p(1, '15쪽'),
    'hiza-guruma': p(2, '16쪽'),
    'o-soto-gari': p(2, '16쪽'),
    'sasae-tsurikomi-ashi': p(3, '17쪽'),
    'ko-uchi-gari': p(3, '17쪽'),
  },
  // 2쪽짜리 제4장 발췌(113~114쪽): 누르기끼리 연결은 113쪽, 조르기·꺾기로 잇는 연결은 114쪽
  'mext-tebiki-ch4-48': {
    'kata-gatame': p(1, '113쪽'),
    'tate-shiho-gatame': p(1, '113쪽'),
    'ude-hishigi-juji-gatame': p(2, '114쪽'),
    'okuri-eri-jime': p(2, '114쪽'),
    'ude-garami': p(2, '114쪽'),
  },
  // 제5장: 형 목록(118쪽), 연습법(116쪽)
  'mext-tebiki-ch5': {
    'harai-goshi': p(4, '118쪽'),
    'kata-guruma': p(4, '118쪽'),
    'uki-otoshi': p(4, '118쪽'),
    'ura-nage': p(4, '118쪽'),
    'sumi-gaeshi': p(4, '118쪽'),
    'kata-gatame': p(4, '118쪽'),
    'hadaka-jime': p(4, '118쪽'),
    'okuri-eri-jime': p(4, '118쪽'),
    'ude-garami': p(4, '118쪽'),
    'ude-hishigi-ude-gatame': p(4, '118쪽'),
    'ude-hishigi-hiza-gatame': p(4, '118쪽'),
    'ashi-garami': p(4, '118쪽'),
    'seoi-nage': p(2, '116쪽'),
    'o-uchi-gari': p(2, '116쪽'),
  },
  // 2026-04-01 시행 소년 규정(2쪽): 본문 금지 사항(1쪽), 附則(2쪽)
  'ajjf-shonen-rules-2026': {
    'ura-nage': p(1, '1쪽'),
    'ashi-garami': p(1, '1쪽'),
    'ude-hishigi-ude-gatame': p(1, '1쪽'),
    'ude-hishigi-hiza-gatame': p(1, '1쪽'),
    'ude-hishigi-waki-gatame': p(1, '1쪽'),
    'ude-hishigi-hara-gatame': p(1, '1쪽'),
    'ude-hishigi-ashi-gatame': p(1, '1쪽'),
    'ude-hishigi-te-gatame': p(1, '1쪽'),
    'sode-tsurikomi-goshi': p(2, '2쪽'),
  },
  // IJF SOR 2026-07-24판 Article 18.2.2 (인쇄 쪽 = PDF 쪽)
  'ijf-sor-2026': {
    'ashi-garami': p(191, '191쪽'),
    'ude-hishigi-ude-gatame': p(191, '191쪽'),
    'ude-hishigi-hiza-gatame': p(191, '191쪽'),
    'ude-hishigi-waki-gatame': p(191, '191쪽'),
    'ude-hishigi-hara-gatame': p(191, '191쪽'),
    'ude-hishigi-ashi-gatame': p(191, '191쪽'),
    'ude-hishigi-te-gatame': p(191, '191쪽'),
    'ude-hishigi-sankaku-gatame': p(191, '191쪽'),
  },
  // BJA 2026 규정 개정: 1.3·1.5(5쪽), 2.1(8쪽)
  'bja-contest-amendments-2026': {
    'sode-tsurikomi-goshi': p(5, '5쪽'),
    'ura-nage': p(5, '5쪽'),
    'sankaku-jime': p(8, '8쪽'),
    'ude-hishigi-ude-gatame': p(8, '8쪽'),
    'ude-hishigi-hiza-gatame': p(8, '8쪽'),
    'ude-hishigi-waki-gatame': p(8, '8쪽'),
    'ude-hishigi-hara-gatame': p(8, '8쪽'),
    'ude-hishigi-ashi-gatame': p(8, '8쪽'),
    'ude-hishigi-te-gatame': p(8, '8쪽'),
    'ude-hishigi-sankaku-gatame': p(8, '8쪽'),
  },
  // BJA 급 심사 요강 2025: 급마다 「TRANSITION INTO NE-WAZA」 「COMBINATION TECHNIQUES」
  'bja-kyu-syllabus-2025': {
    'o-soto-otoshi': p(10, '10쪽'),
    'kesa-gatame': p(10, '10쪽'),
    'uki-goshi': p(10, '10쪽'),
    'tai-otoshi': p(12, '12쪽'),
    'yoko-shiho-gatame': p(12, '12쪽'),
    'kami-shiho-gatame': p(12, '12쪽'),
    'tate-shiho-gatame': p(12, '12쪽'),
    'o-soto-gari': p(14, '14쪽'),
    'seoi-nage': p(14, '14쪽'),
    'ko-uchi-gari': p(14, '14쪽'),
    'ude-garami': p(18, '18쪽'),
  },
  // BJA Technical Frameworks: 예 1(2쪽), 예 2(3쪽)
  'bja-technical-frameworks': {
    'o-uchi-gari': p(2, '2쪽'),
    'tai-otoshi': p(2, '2쪽'),
    'ko-soto-gari': p(2, '2쪽'),
    'ko-soto-gake': p(2, '2쪽'),
    'ko-uchi-gari': p(3, '3쪽'),
    'ippon-seoi-nage': p(3, '3쪽'),
  },
  // 이와테현 연수 자료(4쪽, 쪽 번호 없음)
  'iwate-pe-training-2018': {
    'sasae-tsurikomi-ashi': p(2, '2쪽'),
    'tai-otoshi': p(3, '3쪽'),
    'o-soto-gari': p(3, '3쪽'),
    'yoko-shiho-gatame': p(3, '3쪽'),
    'kami-shiho-gatame': p(3, '3쪽'),
  },
};

/**
 * 되치기 하나하나를 따로 실은 출처: 출처 → 되치기 이름 → 쪽.
 * 강도관 정의 문서는 되치기를 걸리는 기술(부모)과 다른 쪽에 싣는다. 예: 밭다리후리기는 3쪽, 밭다리되치기(大外返)는 4쪽.
 * 이름은 가이드의 되치기 이름에서 괄호 앞 한국어 부분이다(`counterKey`). PDF 글을 뽑아 표제어를 확인한 것만 적는다.
 */
const BY_COUNTER: Readonly<Record<string, Readonly<Record<string, PdfPageRef>>>> = {
  'kodokan-definitions': {
    // 2쪽: 「内股すかし Uchi-mata-sukashi」 「小内返 Ko-uchi-gaeshi」
    '허벅다리걸기 피해 던지기': p(2, '2쪽'),
    '안뒤축되치기': p(2, '2쪽'),
    // 3쪽: 「燕返 Tsubame-gaeshi」
    '제비되치기': p(3, '3쪽'),
    // 4쪽: 「大外返 O-soto-gaeshi」 「大内返 O-uchi-gaeshi」 「跳腰返 Hane-goshi-gaeshi」 「払腰返 Harai-goshi-gaeshi」 「内股返 Uchi-mata-gaeshi」
    '밭다리되치기': p(4, '4쪽'),
    '안다리되치기': p(4, '4쪽'),
    '허리튀기되치기': p(4, '4쪽'),
    '허리후리기되치기': p(4, '4쪽'),
    '허벅다리되치기': p(4, '4쪽'),
  },
};

/** 가이드 되치기 이름 → 표 열쇠. 「밭다리되치기 (大外返, 오소토가에시)」 → 「밭다리되치기」 */
export function counterKey(counterName: string): string {
  const cut = counterName.indexOf('(');
  return (cut >= 0 ? counterName.slice(0, cut) : counterName).trim();
}

/** 되치기 → 출처 → 쪽 (확인한 것만) */
export const COUNTER_SOURCE_PDF_PAGE: Readonly<Record<string, Readonly<Record<string, PdfPageRef>>>> = (() => {
  const out: Record<string, Record<string, PdfPageRef>> = {};
  for (const [sourceId, byCounter] of Object.entries(BY_COUNTER)) {
    for (const [name, ref] of Object.entries(byCounter)) {
      (out[name] ??= {})[sourceId] = ref;
    }
  }
  return out;
})();

/** 되치기 이름과 출처로 확인한 쪽을 찾는다. 없으면 undefined(부모 기술 쪽으로 대신하지 않는다). */
export function counterSourcePage(counterName: string, sourceId: string): PdfPageRef | undefined {
  return COUNTER_SOURCE_PDF_PAGE[counterKey(counterName)]?.[sourceId];
}

export const TECHNIQUE_SOURCE_PDF_PAGE: Readonly<Record<string, Readonly<Record<string, PdfPageRef>>>> = (() => {
  const out: Record<string, Record<string, PdfPageRef>> = {};
  for (const [sourceId, byTech] of Object.entries(BY_SOURCE)) {
    for (const [techniqueId, ref] of Object.entries(byTech)) {
      (out[techniqueId] ??= {})[sourceId] = ref;
    }
  }
  return out;
})();

/** RFC 3986에서 URL에 그대로 둘 수 있는 글자(예약 구분자 포함). `%`는 따로 다룬다. */
const URL_SAFE = /^[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=]$/;

/**
 * 출처 URL을 iOS Safari(`Linking.openURL`)가 그대로 여는 모양으로 바꾼다.
 * - 한글·일본어·전각 괄호(【】（）)·공백처럼 URL에 날로 둘 수 없는 글자만 UTF-8 퍼센트 인코딩한다.
 * - 이미 인코딩된 `%XX`는 그대로 둔다(`%25XX`로 두 번 인코딩하지 않는다). 뒤에 16진수 두 자리가 없는 `%`만 `%25`로 바꾼다.
 * - 스킴 · 호스트 · `/` `?` `&` `=` `#` 같은 구분자는 건드리지 않는다.
 * - `pdfPage`가 1 이상 정수이고 URL에 `#`이 없을 때만 `#page=N`을 붙인다.
 */
export function normalizeSourceUrl(url: string, pdfPage?: number): string {
  let out = '';
  const chars = Array.from(url);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '%') {
      const hex = (chars[i + 1] ?? '') + (chars[i + 2] ?? '');
      out += /^[0-9A-Fa-f]{2}$/.test(hex) ? '%' : '%25';
    } else if (URL_SAFE.test(ch)) {
      out += ch;
    } else {
      out += encodeURIComponent(ch);
    }
  }
  if (pdfPage !== undefined && Number.isInteger(pdfPage) && pdfPage >= 1 && !out.includes('#')) {
    out += `#page=${Math.floor(pdfPage)}`;
  }
  return out;
}

export interface ResolvedSource {
  id: string;
  shortName: string;
  title: string;
  publisher: string;
  /** 열 주소: 안전하게 인코딩하고, 확인한 쪽이 있으면 `#page=N`을 붙인 것 */
  url: string;
  /** 가이드 원문에 적힌 그대로의 주소 */
  rawUrl: string;
  pdfPage?: number;
  pageLabel?: string;
  accessed: string;
}

/**
 * 출처 ID 목록을 화면에서 열 수 있는 출처로 바꾼다. 기술 가이드 · 방어 가이드 출처를 함께 찾는다.
 * 중복은 처음 것만 두고, 사범님 지도(instructor)와 없는 ID는 뺀다.
 * 쪽은 (되치기, 출처) 표 → (기술, 출처) 표 → 출처 표 순으로 찾는다. PDF 주소일 때만 쪽을 단다.
 */
export function resolveSources(
  sourceIds: readonly string[],
  options?: { techniqueId?: string; counterName?: string },
): ResolvedSource[] {
  const techniqueId = options?.techniqueId;
  const counterName = options?.counterName;
  const out: ResolvedSource[] = [];
  for (const id of new Set(sourceIds)) {
    const source = defenseSources([id])[0];
    if (!source || source.kind === 'instructor') continue;
    const isPdf = source.url.toLowerCase().includes('.pdf');
    const ref = isPdf
      ? ((counterName ? counterSourcePage(counterName, id) : undefined) ??
        (techniqueId ? TECHNIQUE_SOURCE_PDF_PAGE[techniqueId]?.[id] : undefined) ??
        SOURCE_PDF_PAGE[id])
      : undefined;
    out.push({
      id,
      shortName: sourceShortName(source),
      title: source.title,
      publisher: source.publisher,
      url: normalizeSourceUrl(source.url, ref?.pdfPage),
      rawUrl: source.url,
      ...(ref ? { pdfPage: ref.pdfPage, pageLabel: ref.label } : {}),
      accessed: source.accessed,
    });
  }
  return out;
}

/** 항목 아래 한 줄 글. 예: 「출처 · 강도관 · 3쪽」 「출처 · 일본 문부과학성 2건」 「출처 · 강도관 · 국제유도연맹 외 1」 */
export function formatInlineSourceLabel(resolved: readonly ResolvedSource[]): string {
  if (resolved.length === 0) return '';
  if (resolved.length === 1) {
    const r = resolved[0];
    return `출처 · ${r.shortName}${r.pageLabel ? ` · ${r.pageLabel}` : ''}`;
  }
  const u = [...new Set(resolved.map((r) => r.shortName))];
  if (u.length === 1) return `출처 · ${u[0]} ${resolved.length}건`;
  if (u.length === 2) return `출처 · ${u[0]} · ${u[1]}`;
  return `출처 · ${u[0]} · ${u[1]} 외 ${u.length - 2}`;
}

/** 출처마다 이 기술 화면의 어느 구역에서 쓰였는지(안전 · 동작 · 실수 · 방어 · 연결 · 되치기 순) */
export function sourceUsagesForTechnique(
  guide: TechniqueGuide | undefined,
  defense: DefenseGuide | undefined,
): Map<string, string[]> {
  const sections: Array<[string, string[]]> = [
    ['안전', guide ? guide.safety.sourceIds : []],
    ['동작', guide ? [...guide.entry.sourceIds, ...(guide.cue?.sourceIds ?? [])] : []],
    ['실수', guide ? guide.mistakes.flatMap((m) => m.sourceIds) : []],
    [
      '방어',
      defense
        ? [
            ...defense.signals.flatMap((s) => s.sourceIds),
            ...defense.defenses.flatMap((d) => d.sourceIds),
            ...defense.safety.sourceIds,
          ]
        : [],
    ],
    ['연결', guide ? guide.combinations.flatMap((c) => c.sourceIds) : []],
    ['되치기', guide ? guide.counters.flatMap((c) => c.sourceIds) : []],
  ];
  const usages = new Map<string, string[]>();
  for (const [label, ids] of sections) {
    for (const id of ids) {
      const list = usages.get(id) ?? [];
      if (!list.includes(label)) list.push(label);
      usages.set(id, list);
    }
  }
  return usages;
}
