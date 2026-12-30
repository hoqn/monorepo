/**
 * 빌드 결과(dist)를 검사한다. 먼저 `pnpm build`를 돌린다(`pnpm verify`가 순서대로 한다).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TECHNIQUES } from '@/data/techniques';
import { STARTER_COMBO_SETS } from '@/data/starter-sets';
import { TERMS } from '@/data/terms';
import { FUNDAMENTALS } from '@/data/fundamentals';
import { CONFUSABLES } from '@/data/confusables';
import { ALL_COMPARE_PAIRS } from '../src/lib/compare';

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

    // 처음 열 때 외부로 불러오는 것은 강도관 시연 썸네일(i.ytimg.com 정적 이미지)뿐이다.
    // iframe·외부 script·stylesheet는 없고, 플레이어는 재생을 누를 때 넣는다.
    expect(html).not.toMatch(/<iframe/);
    expect(html).not.toMatch(/<(script|source)[^>]+src="https?:/);
    expect(html).not.toMatch(/<link[^>]+rel="(stylesheet|preconnect|dns-prefetch|preload)"[^>]+href="https?:/);
    for (const m of html.matchAll(/<img[^>]+src="(https?:[^"]+)"/g)) {
      expect(m[1], `${id} 외부 이미지`).toMatch(/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/);
    }
    const t = TECHNIQUES.find((x) => x.id === id);
    if (t?.videoId) expect(html).toContain(`src="https://i.ytimg.com/vi/${t.videoId}/hqdefault.jpg"`);
    // 웹에는 청색·분류색이 없다
    expect(html).not.toMatch(/tone-(throw|grapple)|--(blue|amber|green|throw|grapple|danger|accent)/);
  });
});

describe.skipIf(!built)('홈', () => {
  const html = built ? readFileSync(`${dist}index.html`, 'utf8') : '';

  it('기술 49개 페이지로 모두 이어진다', () => {
    for (const t of TECHNIQUES) expect(html, t.id).toContain(`href="/techniques/${t.id}/"`);
  });

  it('입문 핵심 네 기술을 시연 사진으로 보인다', () => {
    const ids = STARTER_COMBO_SETS.find((s) => s.id === 'starter-core-4')?.techniqueIds ?? [];
    expect(ids).toHaveLength(4);
    for (const id of ids) {
      const t = TECHNIQUES.find((x) => x.id === id);
      expect(t?.videoId, id).toBeTruthy();
      expect(html).toContain(`src="https://i.ytimg.com/vi/${t?.videoId}/hqdefault.jpg"`);
    }
    expect(html.match(/<img[^>]+src="https:/g)).toHaveLength(4);
  });

  it('처음 열 때 플레이어·외부 스크립트가 없고 화면 글에 대시가 없다', () => {
    expect(html).not.toMatch(/<iframe/);
    expect(html).not.toMatch(/<(script|source)[^>]+src="https?:/);
    expect(html).not.toMatch(/<link[^>]+rel="(stylesheet|preconnect|dns-prefetch|preload)"[^>]+href="https?:/);
    expect(visibleText(html)).not.toMatch(/[–—]/);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  });
});

/** 모든 페이지에 같은 규칙: 외부로 불러오는 것은 강도관 썸네일뿐, 대시·청색·빈칸 없음, 링크·앵커가 이어진다 */
function commonChecks(html: string, label: string, opts: { appLink?: boolean } = {}) {
  const text = visibleText(html);
  expect(html).toMatch(/<html lang="ko"/);
  expect(html.match(/<h1[\s>]/g), `${label} h1`).toHaveLength(1);
  expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  expect(text, label).not.toMatch(/\bundefined\b|\bnull\b|\[object Object\]|NaN/);
  expect(text, label).not.toMatch(/[–—]/);
  expect(html).not.toMatch(/<iframe/);
  expect(html).not.toMatch(/<(script|source)[^>]+src="https?:/);
  expect(html).not.toMatch(/<link[^>]+rel="(stylesheet|preconnect|dns-prefetch|preload)"[^>]+href="https?:/);
  for (const m of html.matchAll(/<img[^>]+src="(https?:[^"]+)"/g)) {
    expect(m[1], `${label} 외부 이미지`).toMatch(/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/);
  }
  expect(html).not.toMatch(/tone-(throw|grapple)|--(blue|amber|green|throw|grapple|danger|accent)/);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\shref="([^"]+)"/g)) {
    const href = (m[1] as string).replace(/&amp;/g, '&');
    if (href.startsWith('#')) expect(ids.has(href.slice(1)), `${label} ${href}`).toBe(true);
    else if (href.startsWith('/')) {
      expect(resolveInternal(href), `${label} ${href}`).toBe(true);
      const hash = href.split('#')[1];
      if (hash) {
        const target = readFileSync(`${dist}${(href.split('#')[0] as string).split('?')[0]!.slice(1)}index.html`, 'utf8');
        expect(target, `${label} ${href} 앵커`).toContain(` id="${decodeURIComponent(hash)}"`);
      }
    } else if (opts.appLink && href.startsWith('judoapp://')) continue;
    else expect(href, `${label} 외부 링크`).toMatch(/^https:\/\//);
  }
  for (const m of html.matchAll(/popovertarget="([^"]+)"/g)) expect(ids.has(m[1]), `${label} ${m[1]}`).toBe(true);
  for (const m of html.matchAll(/data-for="([^"]+)"/g)) expect(ids.has(m[1]), `${label} ${m[1]}`).toBe(true);
}

const read = (route: string) => readFileSync(`${dist}${route.slice(1)}index.html`, 'utf8');

describe.skipIf(!built)('새 페이지 공통 규칙', () => {
  const routes = [
    '/',
    '/privacy/',
    '/search/',
    '/glossary/',
    '/basics/',
    '/confusables/',
    '/set/',
    ...ALL_COMPARE_PAIRS.map((p) => `/compare/${p.slug}/`),
  ];
  it.each(routes)('%s', (route) => {
    expect(existsSync(`${dist}${route.slice(1)}index.html`), route).toBe(true);
    commonChecks(read(route), route);
  });

  it('머리 메뉴 다섯 칸과 꼬리 링크가 모든 페이지에 있고, 지금 칸이 맞다', () => {
    const current: Record<string, string> = {
      '/': '/',
      '/techniques/o-soto-gari/': '/',
      '/search/': '/search/',
      '/glossary/': '/glossary/',
      '/basics/': '/basics/',
      '/confusables/': '/confusables/',
      [`/compare/${ALL_COMPARE_PAIRS[0]!.slug}/`]: '/confusables/',
    };
    for (const [route, nav] of Object.entries(current)) {
      const html = read(route);
      for (const href of ['/', '/search/', '/glossary/', '/basics/', '/confusables/', '/set/', '/privacy/']) {
        expect(html, `${route} ${href}`).toContain(`href="${href}"`);
      }
      const marked = [...html.matchAll(/<a href="([^"]+)" aria-current="page"/g)].map((m) => m[1]);
      expect(marked, route).toEqual([nav]);
    }
  });
});

describe.skipIf(!built)('기술 페이지 출처 쪽', () => {
  it('PDF 쪽 표시와 #page=N 주소가 함께 나온다', () => {
    const html = read('/techniques/ashi-garami/');
    expect(html).toMatch(/#page=191"/);
    expect(html).toContain(' · 191쪽');
  });
  it('출처 주소에 날 한글·일본어가 없다', () => {
    for (const t of TECHNIQUES) {
      const html = readFileSync(pageFile(t.id), 'utf8');
      const sources = /<section id="sources"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '';
      for (const m of sources.matchAll(/href="(https?:[^"]+)"/g)) expect(m[1], t.id).toMatch(/^[\x21-\x7e]+$/);
    }
  });
  it('용어 풀이에서 용어 사전으로 이어진다', () => {
    const html = read('/techniques/o-soto-gari/');
    expect(html).toMatch(/href="\/glossary\/#term-[\w-]+"[^>]*>용어 사전에서 보기/);
  });
});

describe.skipIf(!built)('홈 검색', () => {
  it('JS 없이 /search/로 보내는 GET 폼', () => {
    const html = read('/');
    expect(html).toMatch(/<form[^>]+action="\/search\/"[^>]+method="get"/);
    expect(html).toMatch(/<input[^>]+name="q"/);
    expect(html).not.toMatch(/<script/);
  });
});

describe.skipIf(!built)('검색', () => {
  const html = built ? read('/search/') : '';
  it('검색 스크립트는 /search/에만 있다', () => {
    const src = /<script type="module" src="([^"]+)"/.exec(html)?.[1];
    expect(src).toBeTruthy();
    for (const t of TECHNIQUES) expect(readFileSync(pageFile(t.id), 'utf8')).not.toContain(src as string);
    for (const route of ['/', '/glossary/', '/basics/', '/confusables/', '/set/', '/privacy/']) {
      expect(read(route), route).not.toContain(src as string);
    }
  });
  it('추천 검색어와 JS 없을 때 안내', () => {
    for (const q of ['ㅇㄷㄹ', '업어치기', '구즈시', '낙법', '안뒤축']) expect(html).toContain(`data-suggest="${q}"`);
    expect(html).toMatch(/<noscript>[\s\S]*href="\/"[\s\S]*href="\/glossary\/"[\s\S]*<\/noscript>/);
  });
});

describe.skipIf(!built)('용어', () => {
  const html = built ? read('/glossary/') : '';
  it(`용어 ${TERMS.length}개가 모두 앵커로 있다`, () => {
    expect(TERMS).toHaveLength(47);
    for (const t of TERMS) expect(html, t.id).toContain(`id="term-${t.id}"`);
    expect(html.match(/class="term-entry"/g)).toHaveLength(TERMS.length);
  });
});

describe.skipIf(!built)('기초', () => {
  const html = built ? read('/basics/') : '';
  it('기초 3개가 앵커와 썸네일로, 플레이어 없이', () => {
    expect(FUNDAMENTALS).toHaveLength(3);
    for (const f of FUNDAMENTALS) {
      expect(html, f.id).toContain(`id="${f.id}"`);
      expect(html).toContain(`src="https://i.ytimg.com/vi/${f.videoId}/hqdefault.jpg"`);
      for (const s of f.segments) expect(html).toContain(s.koreanName);
    }
    expect(html).not.toMatch(/<iframe/);
  });
});

describe.skipIf(!built)('헷갈리는 기술 · 비교', () => {
  it('네 묶음과 모든 짝 비교 페이지', () => {
    const html = read('/confusables/');
    expect(CONFUSABLES).toHaveLength(4);
    expect(html.match(/class="index-section confusable-group"/g)).toHaveLength(4);
    expect(ALL_COMPARE_PAIRS).toHaveLength(6);
    for (const p of ALL_COMPARE_PAIRS) expect(html).toContain(`href="/compare/${p.slug}/"`);
    expect(readdirSync(`${dist}compare`).sort()).toEqual(ALL_COMPARE_PAIRS.map((p) => p.slug).sort());
  });
  it.each(ALL_COMPARE_PAIRS.map((p) => p.slug))('%s 비교: 두 기술 링크, 단계 표, 출처', (slug) => {
    const pair = ALL_COMPARE_PAIRS.find((p) => p.slug === slug)!;
    const html = read(`/compare/${slug}/`);
    expect(html).toContain(`href="/techniques/${pair.a.id}/"`);
    expect(html).toContain(`href="/techniques/${pair.b.id}/"`);
    expect(html).toMatch(/<table class="compare-table"/);
    expect(html).toMatch(/class="diff-sources"/);
  });
  it('강도관 정의 PDF 출처는 쪽까지', () => {
    const html = read('/compare/o-uchi-gari-vs-ko-uchi-gari/');
    expect(html).toMatch(/#page=3"[^>]*>[^<]*· 3쪽/);
  });
});

describe.skipIf(!built)('연결 세트', () => {
  const html = built ? read('/set/') : '';
  it('추천 세트가 JS 없이 보이고 /set/ 링크로 이어진다', () => {
    for (const s of STARTER_COMBO_SETS) {
      expect(html).toContain(s.name);
      expect(html).toContain(`href="/set/?name=${encodeURIComponent(s.name)}&amp;ids=${s.techniqueIds.join(',')}"`);
    }
  });
  it('기술 49개 카드 템플릿과 세트 스크립트', () => {
    for (const t of TECHNIQUES) expect(html).toContain(`data-set-card="${t.id}"`);
    expect(html).toMatch(/<script type="module" src="\/_astro\/[^"]+\.js"/);
  });
});

describe.skipIf(!built)('사이트맵', () => {
  it('출시 전에는 만들지 않는다', () => {
    expect(existsSync(`${dist}sitemap-index.xml`)).toBe(false);
  });
});
