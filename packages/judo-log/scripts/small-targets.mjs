/**
 * 누르는 것(버튼·탭·라디오) 중 높이 44px 미만을 센다. `ui-check.mjs`·`shoot-browse.mjs`가 쓴다.
 *
 * 건너뛰는 것(스펙 11 3-2): Astryx `ClickableCard`는 접근성 이름을 가진 보이지 않는 `<button>`(1×1px)을 카드 안에 두고,
 * 실제로 누르는 자리는 카드 전체다. 그래서 `aria-label`이 있고 1×1px 이하인 `button`/`a`의 부모가 44×44px 이상이면
 * 그 부모를 재고 단추는 건너뛴다. 건너뛴 것은 `skipped`로 따로 돌려준다(다른 곳에 1px 단추가 새로 생기면 바로 보이게).
 *
 * DateInput 달력 아이콘(16px)도 입력칸 전체(44px)가 같은 달력을 열어 같은 방식으로 건너뛰고 `skipped`에 적는다.
 *
 * 돌려주는 값: `{ small: ['이름 높이', …], skipped: ['ClickableCard: 이름 폭×높이', …] }`
 */
export const smallTargets = (page) =>
  page.eval(`(() => {
    const MIN = 43.5;
    const visible = (n) => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && n.closest('[hidden], [inert], [aria-hidden="true"]') === null;
    };
    const name = (n) => (n.getAttribute('aria-label') || n.textContent.trim()).slice(0, 20);
    const small = [];
    const skipped = [];
    for (const n of document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="radio"]')) {
      if (!visible(n)) continue;
      const r = n.getBoundingClientRect();
      if (r.height >= MIN) continue;
      const isProxy = (n.tagName === 'BUTTON' || n.tagName === 'A') && n.hasAttribute('aria-label') && r.width <= 1 && r.height <= 1;
      if (isProxy) {
        const p = n.parentElement?.getBoundingClientRect();
        if (p && p.width >= MIN && p.height >= MIN) {
          skipped.push('ClickableCard: ' + name(n) + ' ' + Math.round(p.width) + '×' + Math.round(p.height));
          continue;
        }
      }
      // DateInput 달력 아이콘: 입력칸(44px) 자체를 누르면 달력이 열려 아이콘은 같은 일을 하는 덧단추다. 따로 적는다
      const field = n.parentElement;
      if (n.tagName === 'BUTTON' && field?.querySelector(':scope > input[role="combobox"]') && field.getBoundingClientRect().height >= MIN) {
        skipped.push('DateInput: ' + name(n) + ' ' + Math.round(field.getBoundingClientRect().width) + '×' + Math.round(field.getBoundingClientRect().height));
        continue;
      }
      // 글 속 링크(출처 등)는 예전부터 글자 높이라 뺀다(스펙 7-2 「버린 안」의 이유와 같다)
      if (n.tagName === 'A') continue;
      small.push(name(n) + ' ' + Math.round(r.height));
    }
    return { small, skipped };
  })()`);
