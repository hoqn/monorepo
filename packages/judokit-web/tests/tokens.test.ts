/** CSS 색 변수가 앱 토큰(judo-app/src/theme/colors.ts)의 공용 역할 8개와 같은지, 원본 파일 글을 읽어 비교한다 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const appColors = readFileSync(fileURLToPath(new URL('../../judo-app/src/theme/colors.ts', import.meta.url)), 'utf8');
const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

/** 웹이 쓰는 역할. 청색 계열은 수련 기록 전용이라 웹에 없다 */
const SHARED = ['bg', 'ink', 't2', 'line', 'fill', 'red', 'mediaBg', 'scrim'] as const;
const FORBIDDEN = ['--blue', '--blue-text', '--blue-mark', '--dot', '--amber', '--green', '--throw-tint', '--grapple-tint'];

function appTokens(name: 'LIGHT_COLORS' | 'DARK_COLORS'): Map<string, string> {
  const body = new RegExp(`export const ${name}: ThemeColors = \\{([\\s\\S]*?)\\n\\};`).exec(appColors)?.[1];
  if (!body) throw new Error(`${name}를 찾지 못했어요`);
  const out = new Map<string, string>();
  for (const m of body.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)) out.set(m[1] as string, m[2] as string);
  return out;
}

function cssTokens(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out.set(m[1] as string, (m[2] as string).trim());
  return out;
}

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const norm = (v: string) => v.replace(/\s+/g, '').toLowerCase();

const lightBlock = /:root \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
const darkBlock = /prefers-color-scheme: dark\)\s*\{\s*:root \{([\s\S]*?)\n  \}/.exec(css)?.[1] ?? '';

describe.each([
  ['LIGHT_COLORS', lightBlock],
  ['DARK_COLORS', darkBlock],
] as const)('%s', (name, block) => {
  const app = appTokens(name);
  const web = cssTokens(block);
  it('공용 역할 8개가 앱과 같은 값으로 있다', () => {
    for (const key of SHARED) {
      expect(app.has(key), `앱에 ${key}`).toBe(true);
      expect(norm(web.get(kebab(key)) ?? ''), key).toBe(norm(app.get(key) as string));
    }
  });
  it('그 밖의 변수는 없다', () => {
    expect([...web.keys()].sort()).toEqual(SHARED.map(kebab).sort());
  });
});

describe('웹에 없는 색', () => {
  it.each(FORBIDDEN)('%s', (name) => {
    expect(new RegExp(`${name}\\s*:`).test(css)).toBe(false);
  });
});
