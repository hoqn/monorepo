/**
 * /search/ 전용. 앱 통합 검색(searchAll)을 그대로 돌리고, 맞는 부분은 굵게만(밑줄·바탕색 없음) 보인다.
 * 글은 모두 textContent로 넣는다(검색어를 HTML로 넣지 않는다). 주소의 ?q=는 replaceState로 따라간다.
 */
import { searchAll } from '@/lib/unified-search';
import { highlightParts } from '@/lib/search-highlight';
import { CATEGORY_LABEL } from '@/data/techniques';
import { TERM_CATEGORY_LABEL } from '@/data/glossary-types';

const form = document.querySelector<HTMLFormElement>('[data-search-form]');
const input = document.querySelector<HTMLInputElement>('[data-search-input]');
const results = document.querySelector<HTMLElement>('[data-search-results]');
const status = document.querySelector<HTMLElement>('[data-search-status]');

interface Row {
  href: string;
  title: string;
  sub: string;
}

function highlighted(text: string, query: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const part of highlightParts(text, query)) {
    if (part.match) {
      const strong = document.createElement('strong');
      strong.textContent = part.text;
      frag.append(strong);
    } else {
      frag.append(part.text);
    }
  }
  return frag;
}

function group(label: string, rows: Row[], query: string): HTMLElement | null {
  if (rows.length === 0) return null;
  const section = document.createElement('section');
  section.className = 'result-group';
  const h = document.createElement('h2');
  h.textContent = label;
  const count = document.createElement('span');
  count.textContent = String(rows.length);
  h.append(count);
  const ul = document.createElement('ul');
  ul.className = 'result-list';
  for (const r of rows) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'result';
    a.href = r.href;
    const title = document.createElement('span');
    title.className = 'result-title';
    title.append(highlighted(r.title, query));
    const sub = document.createElement('span');
    sub.className = 'result-sub';
    sub.append(highlighted(r.sub, query));
    a.append(title, sub);
    li.append(a);
    ul.append(li);
  }
  section.append(h, ul);
  return section;
}

function render(query: string) {
  if (!results || !status) return;
  const q = query.trim();
  results.replaceChildren();
  if (q === '') {
    status.textContent = '기술 이름, 초성(ㅇㄷㄹ), 일본어, 로마자, 용어로 찾을 수 있어요.';
    return;
  }
  const r = searchAll(q);
  const sections = [
    group(
      '기술',
      r.techniques.map((t) => ({ href: `/techniques/${t.id}/`, title: t.ko, sub: `${t.jp} · ${t.romaji} · ${CATEGORY_LABEL[t.category]}` })),
      q,
    ),
    group(
      '용어',
      r.terms.map((t) => ({
        href: `/glossary/#term-${t.id}`,
        title: t.term,
        sub: `${TERM_CATEGORY_LABEL[t.category]} · ${t.shortDefinition}`,
      })),
      q,
    ),
    group(
      '기초',
      r.fundamentals.map((h) => ({
        href: `/basics/#${h.fundamental.id}`,
        title: h.fundamental.koreanName,
        sub: h.matchedSegment ? `영상 속 동작 · ${h.matchedSegment}` : h.fundamental.romaji,
      })),
      q,
    ),
    group(
      '비슷한 기술',
      r.similar.map((t) => ({ href: `/techniques/${t.id}/`, title: t.ko, sub: `${t.romaji} · 이름이 비슷해요` })),
      q,
    ),
  ].filter((s): s is HTMLElement => s !== null);
  const total = r.techniques.length + r.terms.length + r.fundamentals.length + r.similar.length;
  status.textContent =
    total === 0
      ? `「${q}」에 맞는 기술이나 용어를 찾지 못했어요. 다른 이름이나 초성으로 찾아 보세요.`
      : `「${q}」 검색 결과 ${total}개`;
  results.append(...sections);
}

function syncUrl(query: string) {
  const url = new URL(location.href);
  if (query.trim()) url.searchParams.set('q', query.trim());
  else url.searchParams.delete('q');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

let timer: ReturnType<typeof setTimeout> | undefined;

if (form && input) {
  const initial = new URLSearchParams(location.search).get('q') ?? '';
  input.value = initial;
  render(initial);

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      render(input.value);
      syncUrl(input.value);
    }, 120);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(timer);
    render(input.value);
    syncUrl(input.value);
  });
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('[data-suggest]');
    if (!link) return;
    event.preventDefault();
    input.value = link.dataset.suggest ?? '';
    render(input.value);
    syncUrl(input.value);
    input.focus();
  });
}
