/** CSS 색 변수가 앱 토큰(judo-app/src/theme/colors.ts)과 같은지, 원본 파일 글을 읽어 비교한다 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const appColors = readFileSync(fileURLToPath(new URL('../../judo-app/src/theme/colors.ts', import.meta.url)), 'utf8');
const css = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

function appTokens(name: 'LIGHT_COLORS' | 'DARK_COLORS'): Map<string, string> {
  const body = new RegExp(`export const ${name}: ThemeColors = \\{([\\s\\S]*?)\\n\\};`).exec(appColors)?.[1];
  if (!body) throw new Error(`${name}를 찾지 못했어요`);
  const out = new Map<string, string>();
  for (const m of body.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)) out.set(m[1] as string, m[2] as string);
  return out;
}

function cssTokens(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/--([a-z-]+):\s*([^;]+);/g)) out.set(m[1] as string, (m[2] as string).trim());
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
  it('앱 토큰이 모두 있다', () => {
    expect(app.size).toBe(22); // isDark 제외 22개 문자열 토큰(onAccent 포함)
    for (const key of app.keys()) expect(web.has(kebab(key)), kebab(key)).toBe(true);
  });
  it('값이 같다', () => {
    for (const [key, value] of app) expect(norm(web.get(kebab(key)) ?? ''), key).toBe(norm(value));
  });
});
