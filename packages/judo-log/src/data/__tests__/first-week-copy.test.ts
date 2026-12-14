/**
 * 스펙 8-3 말 고치기. 화면 글에 낯선 말이 다시 들어오지 않게 소스의 문자열(주석 뺌)을 본다.
 * 설계 문서와 코드 이름(`plan`, `심상` 저장값)은 그대로 둔다. 화면에 보이는 말만.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CARD_TYPE_LABEL } from '../card-tone';
import { isDebugAddress } from '../../lib/router';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILES = [
  'App.tsx',
  ...readdirSync(join(SRC, 'screens')).filter((f) => f.endsWith('.tsx')).map((f) => `screens/${f}`),
  'lib/plan.ts',
  'lib/primary-action.ts',
  'lib/rhythm.ts',
  'lib/review-state.ts',
  'lib/organize.ts',
];

/** 주석을 뺀 문자열 조각('…', "…", `…`, JSX 글자) */
function visibleText(file: string): string {
  const code = readFileSync(join(SRC, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .split('\n')
    .map((line) => line.replace(/(^|\s)\/\/.*$/, ''))
    .join('\n');
  return code;
}

const BANNED: Array<[string, string]> = [
  ['하얘', '「하얘지다」는 뜻이 안 닿았다 → 얼어붙다'],
  ['대련 계획', '화면 말은 「대련 목표」'],
  ['한 호흡', '글자 수·한 호흡 → 「짧아서 외우기 좋아요」'],
  ['주 갔어요', '리듬은 「도장 간 주 · …」'],
  ['다 그렸어요', '「다 떠올렸어요」'],
  ['계획 떠올리기', '「목표 떠올리기」'],
];

describe('화면 말 고치기 (스펙 8-3)', () => {
  it.each(BANNED)('「%s」가 화면 글에 없다 (%s)', (word) => {
    const hits = FILES.filter((f) => visibleText(f).includes(word));
    expect(hits).toEqual([]);
  });

  it('카드 유형 「심상」은 화면에 「떠올리기」로', () => {
    expect(CARD_TYPE_LABEL['심상']).toBe('떠올리기');
    expect(CARD_TYPE_LABEL['내 메모']).toBe('내 메모');
  });

  it('검증 데이터는 주소에 ?debug가 있을 때만', () => {
    expect(isDebugAddress('', '#/')).toBe(false);
    expect(isDebugAddress('?debug', '#/')).toBe(true);
    expect(isDebugAddress('?x=1&debug=1', '#/settings')).toBe(true);
    expect(isDebugAddress('', '#/settings?debug')).toBe(true);
    expect(isDebugAddress('?debugger', '#/')).toBe(false);
  });
});
