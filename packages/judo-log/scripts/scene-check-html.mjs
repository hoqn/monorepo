#!/usr/bin/env node
/**
 * `docs/content/video-scene-check.md` 「표」에서 S씨 확인 파일 `video-scene-check.html`을 만든다(파일로 여는 페이지, 의존성 없음).
 *   node scripts/scene-check-html.mjs
 * 「사람 확인 전」 줄만 「맞아요 / 고칠 시각」 칸을 단다. 「S씨 확인」 줄은 접힌 목록으로만 보인다.
 * YouTube 링크는 정수 초(`&t=`가 소수를 받지 않는다). 적은 것은 브라우저 localStorage(`judo-log:video-scene-check:v2`).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'content');
const md = readFileSync(join(DOCS, 'video-scene-check.md'), 'utf8');
const rows = md
  .slice(md.indexOf('## 표'))
  .split('\n')
  .filter((l) => /^\| .+ \(`[\w-]{11}`\) \| (장면|단계) \|/.test(l))
  .map((l) => {
    const c = l.slice(2, -2).split(' | ');
    const href = (cell) => /\]\(([^)]+)\)/.exec(cell)?.[1] ?? '';
    return {
      tech: c[0].replace(/ \(`.*$/, ''),
      id: /`([\w-]{11})`/.exec(c[0])[1],
      kind: c[1], label: c[2], app: c[3], at: c[4],
      img: href(c[6]), prev: href(c[7]), seen: c[8], shortcut: c[9], check: c[10],
    };
  });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const secs = (at) => Math.floor(Number(at));
const prevAt = (src) => /-([\d.]+)\.jpg$/.exec(src)?.[1] ?? '';
const todo = rows.filter((r) => r.check === '사람 확인 전');
const done = rows.filter((r) => r.check === 'S씨 확인');
const techs = [...new Set(todo.map((r) => r.tech))];

const todoRow = (r) => {
  const key = esc(`${r.id}|${r.kind}|${r.label}|${r.at}`);
  return `<tr data-key="${key}"${r.kind === '단계' ? ' class="step"' : ''}>
<td>${r.kind}</td>
<td><b>${esc(r.app)}</b><br><small>${esc(r.label)}</small></td>
<td class="t"><b>${r.at}</b><br><a href="https://www.youtube.com/watch?v=${r.id}&t=${secs(r.at)}s" target="_blank" rel="noopener">YouTube ${secs(r.at)}초부터</a></td>
<td><img src="${r.img}" alt="${esc(r.tech)} ${r.at}초" loading="lazy"><small>${r.at}초</small></td>
<td><img src="${r.prev}" alt="직전 ${prevAt(r.prev)}초" loading="lazy"><small>직전 ${prevAt(r.prev)}초</small></td>
<td>${esc(r.seen)}</td>
<td class="ok"><label><input type="radio" name="${key}" value="ok"> 맞아요</label><br>
<label><input type="radio" name="${key}" value="fix"> 고칠 시각</label> <input type="text" inputmode="decimal" size="7" placeholder="예: 12.25" aria-label="고칠 시각(초)"><br>
<input type="text" class="memo" size="18" placeholder="메모(선택)" aria-label="메모"></td>
</tr>`;
};
const head = '<table><thead><tr><th>종류</th><th>앱 이름<br><small>긴 이름</small></th><th>시각(초)<br><small>링크</small></th><th>캡처</th><th>직전 캡처</th><th>무엇이 보였나</th><th>확인</th></tr></thead>\n<tbody>';
const doneList = done
  .map((r) => `<li>${esc(r.tech)} ${r.kind} <b>${esc(r.app)}</b> ${r.at}${r.shortcut === '바로 가기' ? ' (바로 가기)' : ''} <small>${esc(r.label)}</small></li>`)
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>영상 장면·단계 확인 (S씨, 다시 볼 줄 ${todo.length})</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;margin:16px;color:#222;line-height:1.5}
table{border-collapse:collapse;width:100%;margin-bottom:24px} th,td{border:1px solid #ccc;padding:6px;vertical-align:top;font-size:14px}
th{background:#f4f4f4;position:sticky;top:0;z-index:1} img{width:240px;height:auto;display:block}
tr.step td{background:#fffbe8} td.t{white-space:nowrap} td.ok{white-space:nowrap}
tr.done-ok td.ok{background:#e8f6e8} tr.done-fix td.ok{background:#fdecec}
nav a{margin-right:12px} textarea{width:100%;font-family:ui-monospace,monospace;font-size:13px}
.note{background:#f6f6f6;padding:8px 12px;border-radius:6px}
</style></head><body>
<h1>영상 장면·단계 확인</h1>
${todo.length === 0 ? '<p class="note"><b>지금 다시 볼 줄이 없어요.</b> 모든 줄이 확인됐어요(아래 「확인된 줄」). 표가 바뀌어 「사람 확인 전」 줄이 생기면 이 자리에 다시 나와요.</p>\n' : ''}<p class="note"${todo.length === 0 ? ' hidden' : ''}>이번에는 <b>새로 바로 가기를 달 입문이 아닌 메치기 ${techs.length}개</b>(${techs.map(esc).join('·')})의 단계 자리예요. 이 ${todo.length}줄만 봐 주세요.
줄마다 <b>YouTube 링크</b>를 눌러 그 시각 근처를 보고, 「맞아요」 또는 「고칠 시각」(초, 소수 가능)을 적어 주세요.
<b>링크는 정수 초부터 시작해요</b>(예: 12.75 → 12초). 그래서 표 시각보다 최대 0.75초 앞에서 시작해요. 새 캡처는 YouTube 표시 없이 영상 프레임만 찍었어요.
적은 것은 이 브라우저에 남아요. 다 적으면 맨 아래 「결과 글로 보기」를 눌러 나온 글을 보내 주세요.</p>
<p><small>방법·근거는 같은 폴더의 <code>video-scene-check.md</code> 「입문이 아닌 메치기 단계 재기」. 캡처는 옆 폴더 <code>video-scene-check/</code>(상대 경로). 이 파일은 <code>scripts/scene-check-html.mjs</code>가 표에서 만들어요.</small></p>
<nav>${techs.map((t) => `<a href="#v-${todo.find((r) => r.tech === t).id}">${esc(t)}</a>`).join('')}<a href="#confirmed">확인된 줄</a>${todo.length === 0 ? '' : '<a href="#result">결과</a>'}</nav>
${techs
  .map((t) => {
    const list = todo.filter((r) => r.tech === t);
    return `<h2 id="v-${list[0].id}">${esc(t)} <code>${list[0].id}</code></h2>\n${head}\n${list.map(todoRow).join('\n')}\n</tbody></table>`;
  })
  .join('\n')}
<h2 id="confirmed">확인된 줄 (${done.length}줄)</h2>
<details${todo.length === 0 ? ' open' : ''}><summary>「맞아요」와 이름만 고친 줄, 재확인한 줄. 다시 볼 필요는 없어요</summary>
<p><small>이름 기준: 「뒤…」 = 거는 쪽(홍백 띠) 등 쪽, 「앞…」 = 받는 쪽(검은 띠) 등 쪽.</small></p>
<ul>
${doneList}
</ul></details>
<section${todo.length === 0 ? ' hidden' : ''}>
<h2 id="result">결과</h2>
<p><button type="button" id="show">결과 글로 보기</button> <button type="button" id="clear">적은 것 모두 지우기</button></p>
<textarea id="out" rows="10" readonly placeholder="「결과 글로 보기」를 누르면 여기에 나와요. 전부 골라 복사해 보내 주세요."></textarea>
</section>
<script>
(function () {
  var STORE = 'judo-log:video-scene-check:v2';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { saved = {}; }
  var rows = Array.prototype.slice.call(document.querySelectorAll('tr[data-key]'));
  function parts(tr) {
    var radios = tr.querySelectorAll('input[type=radio]');
    var texts = tr.querySelectorAll('td.ok input[type=text]');
    return { ok: radios[0], fix: radios[1], at: texts[0], memo: texts[1] };
  }
  function paint(tr) {
    var p = parts(tr);
    tr.classList.toggle('done-ok', p.ok.checked);
    tr.classList.toggle('done-fix', p.fix.checked);
  }
  function save() {
    var out = {};
    rows.forEach(function (tr) {
      var p = parts(tr);
      var v = p.ok.checked ? 'ok' : p.fix.checked ? 'fix' : '';
      if (v || p.at.value || p.memo.value) out[tr.dataset.key] = { v: v, at: p.at.value, memo: p.memo.value };
      paint(tr);
    });
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch (e) { /* 파일로 열 때 저장이 막힌 브라우저면 결과 글만 쓴다 */ }
  }
  rows.forEach(function (tr) {
    var p = parts(tr);
    var s = saved[tr.dataset.key];
    if (s) { p.ok.checked = s.v === 'ok'; p.fix.checked = s.v === 'fix'; p.at.value = s.at || ''; p.memo.value = s.memo || ''; }
    p.at.addEventListener('input', function () { if (p.at.value) p.fix.checked = true; save(); });
    [p.ok, p.fix, p.memo].forEach(function (el) { el.addEventListener('input', save); el.addEventListener('change', save); });
    paint(tr);
  });
  document.getElementById('show').addEventListener('click', function () {
    var lines = ['영상 | 종류 | 앱 이름 | 표 시각 | 확인 | 메모'];
    var left = 0;
    rows.forEach(function (tr) {
      var k = tr.dataset.key.split('|');
      var p = parts(tr);
      var tech = tr.closest('table').previousElementSibling.textContent.trim();
      var app = tr.querySelector('td:nth-child(2) b').textContent;
      var v = p.ok.checked ? '맞아요' : p.fix.checked ? ('고칠 시각 ' + (p.at.value || '(빈칸)')) : '아직';
      if (v === '아직') left += 1;
      lines.push([tech, k[1], app, k[3], v, p.memo.value].join(' | '));
    });
    lines.unshift('남은 줄 ' + left + '개 / ' + rows.length + '개');
    document.getElementById('out').value = lines.join('\\n');
  });
  document.getElementById('clear').addEventListener('click', function () {
    if (!confirm('적은 것을 모두 지울까요?')) return;
    try { localStorage.removeItem(STORE); } catch (e) { /* 없음 */ }
    rows.forEach(function (tr) { var p = parts(tr); p.ok.checked = false; p.fix.checked = false; p.at.value = ''; p.memo.value = ''; paint(tr); });
    document.getElementById('out').value = '';
  });
})();
</script>
</body></html>
`;
writeFileSync(join(DOCS, 'video-scene-check.html'), html);
console.log(`video-scene-check.html: 다시 볼 줄 ${todo.length}, 확인된 줄 ${done.length}`);
