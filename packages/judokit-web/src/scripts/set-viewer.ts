/**
 * /set/ 전용. 주소의 세트를 읽어(앱 공유 링크와 같은 규칙) 미리 그린 기술 카드를 순서대로 보인다.
 * 세트가 없거나 잘못되면 아무것도 하지 않는다: 추천 연결 세트 목록이 그대로 남는다.
 */
import { buildAppDeepLink, parseSetShareParams } from '../lib/set-share';

const set = parseSetShareParams(new URLSearchParams(location.search));
const view = document.querySelector<HTMLElement>('[data-set-view]');

if (set && view) {
  const cards = view.querySelector<HTMLElement>('[data-set-cards]');
  const names: string[] = [];
  set.techniqueIds.forEach((id, i) => {
    const tpl = document.querySelector<HTMLTemplateElement>(`template[data-set-card="${CSS.escape(id)}"]`);
    if (!tpl || !cards) return;
    names.push(tpl.dataset.name ?? id);
    const node = tpl.content.cloneNode(true) as DocumentFragment;
    const n = node.querySelector<HTMLElement>('[data-n]');
    if (n) n.textContent = String(i + 1).padStart(2, '0');
    cards.append(node);
  });

  // 세트 이름이 이 페이지의 제목(h1)이 된다
  const nameEl = view.querySelector<HTMLElement>('[data-set-name]');
  if (nameEl) {
    const h1 = document.createElement('h1');
    h1.id = nameEl.id;
    h1.className = 'set-title';
    h1.textContent = set.name;
    nameEl.replaceWith(h1);
  }
  const flow = view.querySelector<HTMLElement>('[data-set-flow]');
  if (flow) flow.textContent = names.join(' → ');
  const app = view.querySelector<HTMLAnchorElement>('[data-set-app]');
  if (app) app.href = buildAppDeepLink(set.name, set.techniqueIds);
  document.title = `${set.name} | JudoKit`;

  view.hidden = false;
  // 위에 세트가 있으니 추천 목록은 h1 대신 h2로 낮춘다
  const title = document.querySelector<HTMLElement>('[data-starters-title]');
  if (title) {
    const h2 = document.createElement('h2');
    h2.id = title.id;
    h2.textContent = '다른 추천 연결 세트';
    title.replaceWith(h2);
  }
}
