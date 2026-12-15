/**
 * 의존성 없는 헤드리스 Chrome 조작 도구(Chrome DevTools Protocol, Node 22 내장 WebSocket).
 * puppeteer·playwright를 들이지 않으려고 필요한 만큼만 적었다. `ui-check.mjs`·`shoot.mjs`가 쓴다.
 *
 * CHROME_PATH 환경변수가 없으면 macOS 기본 경로의 Chrome을 쓴다.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `args`: Chrome에 더 넘길 플래그(측정 스크립트가 사이트 격리를 끄는 데 쓴다) */
export async function launch({ args = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'judo-log-cdp-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      // YouTube iframe을 같은 프로세스에서 그린다. Chrome 159(2026-12-15 자동 업데이트)부터 헤드리스에서 deviceScaleFactor 2로 찍으면
      // 다른 프로세스 iframe(사이트 격리)이 상자의 절반 크기로 그려졌다(DOM의 video는 상자를 꽉 채운다. 앱이 아니라 캡처 문제).
      // 웹 보안은 그대로 켜 둔다. CDP_SITE_ISOLATION=1이면 이 두 플래그를 빼고 실제 브라우저처럼 격리한다.
      ...(process.env.CDP_SITE_ISOLATION === '1' ? [] : ['--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process']),
      ...args,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let wsUrl = null;
  for (let i = 0; i < 50 && wsUrl === null; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      wsUrl = (await res.json()).webSocketDebuggerUrl;
    } catch {
      await sleep(100);
    }
  }
  if (wsUrl === null) throw new Error('Chrome을 띄우지 못했어요');

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id !== undefined && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg));
    }
  };

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      ws.send(JSON.stringify({ id: nextId, method, params, sessionId }));
    });

  async function newPage({ width = 375, height = 812, offline = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await call('Page.enable');
    await call('Runtime.enable');
    await call('Network.enable');
    await call('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: true,
    });
    if (offline) {
      await call('Network.emulateNetworkConditions', {
        offline: true,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    }

    const page = {
      async eval(expression) {
        const out = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description ?? 'eval 실패');
        return out.result.value;
      },
      async goto(url, waitMs = 1200) {
        const loaded = new Promise((resolve) => {
          const fn = (msg) => {
            if (msg.sessionId === sessionId && msg.method === 'Page.loadEventFired') {
              listeners.splice(listeners.indexOf(fn), 1);
              resolve();
            }
          };
          listeners.push(fn);
        });
        // 해시만 다른 주소는 같은 문서 안 이동이라 다시 불러오지 않는다. 저장 상태를 새로 읽게 늘 새로 연다.
        const [path, hash = ''] = url.split('#');
        const fresh = `${path}${path.includes('?') ? '&' : '?'}_=${Date.now()}${hash === '' ? '' : `#${hash}`}`;
        await call('Page.navigate', { url: fresh });
        await Promise.race([loaded, sleep(8000)]);
        await sleep(waitMs);
      },
      async hash(hash, waitMs = 600) {
        await page.eval(`location.hash = ${JSON.stringify(hash)}`);
        await sleep(waitMs);
      },
      /** 보이는 텍스트(또는 aria-label)가 맞는 첫 버튼·링크·역할 요소를 누른다. */
      async click(text, waitMs = 500) {
        const ok = await page.eval(`(() => {
          const want = ${JSON.stringify(text)};
          const visible = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && n.closest('[hidden], [inert]') === null; };
          const nodes = [...document.querySelectorAll('button, a, [role="button"], [role="tab"], [role="switch"], [role="radio"], label, li, input[type="checkbox"]')].filter(visible);
          const hit = nodes.find((n) => (n.getAttribute('aria-label') ?? '').trim() === want)
            ?? nodes.find((n) => n.textContent.trim() === want)
            ?? nodes.find((n) => n.textContent.trim().startsWith(want));
          if (!hit) return false;
          hit.scrollIntoView({ block: 'center' });
          hit.click();
          return true;
        })()`);
        if (!ok) throw new Error(`누를 것을 못 찾았어요: ${text}`);
        await sleep(waitMs);
      },
      async scrollTo(text, waitMs = 300) {
        await page.eval(`(() => {
          const want = ${JSON.stringify(text)};
          const all = [...document.querySelectorAll('h1,h2,h3,h4,h5,p,span,button,label')];
          const hit = all.find((n) => { const r = n.getBoundingClientRect(); return r.height > 0 && n.textContent.trim().startsWith(want); });
          hit?.scrollIntoView({ block: 'start' });
        })()`);
        await sleep(waitMs);
      },
      async screenshot(path) {
        const { data } = await call('Page.captureScreenshot', { format: 'png' });
        writeFileSync(path, Buffer.from(data, 'base64'));
      },
      /**
       * 끌기(영상 막대 등). (x0,y0)에서 눌러 `points`의 x를 차례로 지나 마지막 자리에서 놓는다. `stepMs`마다 한 칸.
       * `onMove(i)`를 주면 칸마다 부른다(끄는 중 캡처). 놓기 전에 멈추려면 `release: false`.
       */
      async drag({ x0, y, points, stepMs = 120, onMove, release = true }) {
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y, button: 'left', buttons: 1, clickCount: 1 });
        for (let i = 0; i < points.length; i += 1) {
          await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: points[i], y, button: 'left', buttons: 1 });
          await sleep(stepMs);
          if (onMove) await onMove(i);
        }
        if (release) {
          const x = points.length > 0 ? points[points.length - 1] : x0;
          await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
        }
      },
      async release({ x, y }) {
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
      },
      /** 가로 넘침. 넘치면 가장 오른쪽으로 튀어나간 요소 몇 개를 돌려준다. */
      async overflow() {
        return page.eval(`(() => {
          const vw = window.innerWidth;
          const sw = document.documentElement.scrollWidth;
          const offenders = [...document.querySelectorAll('body *')]
            .map((el) => ({ el, r: el.getBoundingClientRect() }))
            .filter(({ r }) => r.width > 0 && r.right > vw + 0.5)
            .sort((a, b) => b.r.right - a.r.right)
            .slice(0, 5)
            .map(({ el, r }) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ' right=' + Math.round(r.right) + ' w=' + Math.round(r.width));
          return { vw, sw, ok: sw <= vw, offenders };
        })()`);
      },
      async offline(on) {
        await call('Network.emulateNetworkConditions', {
          offline: on,
          latency: 0,
          downloadThroughput: -1,
          uploadThroughput: -1,
        });
      },
      /** CDP 명령을 이 페이지 세션에 바로 보낸다(Animation.setPlaybackRate 등). */
      cdp: (method, params = {}) => call(method, params),
      close: () => send('Target.closeTarget', { targetId }),
    };
    return page;
  }

  async function close() {
    try {
      await send('Browser.close');
    } catch {
      // 이미 닫혔으면 무시
    }
    proc.kill();
    await new Promise((resolve) => {
      proc.once('exit', resolve);
      setTimeout(resolve, 2000);
    });
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    } catch {
      // Chrome이 아직 파일을 쥐고 있으면 임시 폴더는 OS가 치운다.
    }
  }

  return { newPage, close };
}

export { sleep };
