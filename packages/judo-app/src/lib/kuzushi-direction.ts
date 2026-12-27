import { GUIDE_FILE } from '@/data/technique-guides';

export interface KuzushiDirection {
  /** 표준 나침반 각도: 0=앞(위), 45=오른앞, 90=오른쪽, 135=오른뒤, 180=뒤(아래), 225=왼뒤, 270=왼쪽, 315=왼앞 */
  angleDeg: number;
  shortLabel: string;
  /** technique-guides.json의 원문 entry.kuzushi (지어내지 않음) */
  sourceText: string;
}

interface DirectionRule {
  pattern: RegExp;
  angleDeg: number;
  shortLabel: string;
}

/**
 * 대각(4방향)을 직교(4방향)보다 먼저 판정해 「오른쪽 앞/뒤 모서리」가 「앞/뒤/오른쪽」으로 오분류되지 않게 한다.
 */
const DIRECTION_RULES: readonly DirectionRule[] = [
  { pattern: /오른쪽\s*앞|우측?\s*전방|오른앞/, angleDeg: 45, shortLabel: '오른앞' },
  { pattern: /오른쪽\s*뒤|우측?\s*후방|오른뒤/, angleDeg: 135, shortLabel: '오른뒤' },
  { pattern: /왼쪽\s*뒤|좌측?\s*후방|왼뒤/, angleDeg: 225, shortLabel: '왼뒤' },
  { pattern: /왼쪽\s*앞|좌측?\s*전방|왼앞/, angleDeg: 315, shortLabel: '왼앞' },
  { pattern: /오른쪽(?:\s*옆)?|우측/, angleDeg: 90, shortLabel: '오른쪽' },
  { pattern: /왼쪽(?:\s*옆)?|좌측/, angleDeg: 270, shortLabel: '왼쪽' },
  { pattern: /(?:바로\s*)?앞|전방/, angleDeg: 0, shortLabel: '앞' },
  { pattern: /(?:바로\s*)?뒤|후방/, angleDeg: 180, shortLabel: '뒤' },
];

/**
 * 검증된 `entry.kuzushi` 문장의 첫 방향 절(마침표·쉼표·「또는」 이전)만 읽어 8방향 벡터를 추출한다.
 * 명시적 방향이 없는 문장(예: 「방향보다 순간이에요」)이나 null은 null을 반환한다.
 */
export function parseKuzushiDirection(
  sourceText: string | null | undefined,
): KuzushiDirection | null {
  if (!sourceText) return null;
  const trimmed = sourceText.trim();
  if (!trimmed) return null;

  const primaryClause = trimmed.split(/[.,]|또는/)[0]?.trim() ?? '';
  if (!primaryClause) return null;

  for (const rule of DIRECTION_RULES) {
    if (rule.pattern.test(primaryClause)) {
      return {
        angleDeg: rule.angleDeg,
        shortLabel: rule.shortLabel,
        sourceText: trimmed,
      };
    }
  }
  return null;
}

const KUZUSHI_BY_TECHNIQUE = new Map<string, KuzushiDirection>();
for (const guide of GUIDE_FILE.guides) {
  const parsed = parseKuzushiDirection(guide.entry.kuzushi);
  if (parsed !== null) {
    KUZUSHI_BY_TECHNIQUE.set(guide.techniqueId, parsed);
  }
}

/**
 * 검증된 가이드의 `entry.kuzushi`에 명시된 8방향 무너뜨리기 벡터를 반환한다.
 * 가이드가 없거나 굳히기이거나 방향 대신 타이밍을 설명하는 기술은 null을 반환한다.
 */
export function kuzushiDirectionFor(techniqueId: string): KuzushiDirection | null {
  return KUZUSHI_BY_TECHNIQUE.get(techniqueId) ?? null;
}
