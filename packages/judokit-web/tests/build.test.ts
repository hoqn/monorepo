/**
 * 빌드 결과(dist)를 검사한다. 먼저 `pnpm build`를 돌린다(`pnpm verify`가 순서대로 한다).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '@/data/techniques';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const built = existsSync(`${dist}techniques`);
const pageFile = (id: string) => `${dist}techniques/${id}/index.html`;

/** 태그와 스크립트·스타일을 뺀 보이는 글 */
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ');
}

function resolveInternal(href: string): boolean {
  const path = href.split('#')[0]?.split('?')[0] ?? '';
  if (path === '') return true;
  const file = path.endsWith('/') ? `${dist}${path.slice(1)}index.html` : `${dist}${path.slice(1)}`;
  return existsSync(file);
}

describe.skipIf(!built)('빌드된 기술 페이지', () => {
  const dirs = built ? readdirSync(`${dist}techniques`) : [];

  it('기술 49개가 모두 페이지로 나온다', () => {
    expect(TECHNIQUES).toHaveLength(49);
    for (const t of TECHNIQUES) expect(existsSync(pageFile(t.id)), t.id).toBe(true);
    expect(dirs.sort()).toEqual(TECHNIQUES.map((t) => t.id).sort());
  });

  const titles = new Set<string>();
  const descriptions = new Set<string>();

  it.each(TECHNIQUES.map((t) => t.id))('%s', (id) => {
    const html = readFileSync(pageFile(id), 'utf8');
    const text = visibleText(html);

    expect(html).toMatch(/<html lang="ko"/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    // 빈 제목 없음
    for (const m of html.matchAll(/<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/g)) {
      expect(visibleText(m[2] as string).trim(), `${id} ${m[0]}`).not.toBe('');
    }
    // 데이터 빈칸이 글로 새지 않는다
    expect(text).not.toMatch(/\bundefined\b|\bnull\b|\[object Object\]|NaN/);
    // 화면 글에 엠·엔 대시 없음
    expect(text).not.toMatch(/[–—]/);

    const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
    const description = /<meta name="description" content="([^"]+)"/.exec(html)?.[1];
    expect(title).toBeTruthy();
    expect(description).toBeTruthy();
    expect(titles.has(title as string), 'title 중복').toBe(false);
    expect(descriptions.has(description as string), 'description 중복').toBe(false);
    titles.add(title as string);
    descriptions.add(description as string);

    expect(html).toContain(`<link rel="canonical" href="https://judokit.example/techniques/${id}/">`);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain(`<meta property="og:image" content="https://judokit.example/techniques/${id}/og.png">`);
    expect(existsSync(`${dist}techniques/${id}/og.png`)).toBe(true);

    // 내부 링크와 앵커가 모두 이어진다
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const m of html.matchAll(/\shref="([^"]+)"/g)) {
      const href = m[1] as string;
      if (href.startsWith('#')) expect(ids.has(href.slice(1)), `${id} ${href}`).toBe(true);
      else if (href.startsWith('/')) expect(resolveInternal(href), `${id} ${href}`).toBe(true);
      else expect(href, `${id} 외부 링크`).toMatch(/^https:\/\//);
    }
    for (const m of html.matchAll(/popovertarget="([^"]+)"/g)) expect(ids.has(m[1]), `${id} ${m[1]}`).toBe(true);
    for (const m of html.matchAll(/data-for="([^"]+)"/g)) expect(ids.has(m[1]), `${id} ${m[1]}`).toBe(true);

    // 처음 열 때 외부로 불러오는 것이 없다(iframe·외부 img·script·stylesheet)
    expect(html).not.toMatch(/<iframe/);
    expect(html).not.toMatch(/<(img|script|source)[^>]+src="https?:/);
    expect(html).not.toMatch(/<link[^>]+rel="(stylesheet|preconnect|dns-prefetch|preload)"[^>]+href="https?:/);
  });
});

describe.skipIf(!built)('사이트맵', () => {
  it('출시 전에는 만들지 않는다', () => {
    expect(existsSync(`${dist}sitemap-index.xml`)).toBe(false);
  });
});
