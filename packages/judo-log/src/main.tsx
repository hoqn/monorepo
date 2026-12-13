import ReactDOM from 'react-dom/client';
// 이 순서를 지킬 것 — reset → astryx. 테마(src/theme.ts)는 <Theme>이 런타임에 주입한다(HANDOFF 9장).
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import App from './App.tsx';
import { requestPersistentStorage } from './lib/persist';
import { startServiceWorkerUpdates } from './components/ServiceWorkerUpdate';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(<App />);
}

// 기록이 이 브라우저에만 있다. 실패해도 앱은 그대로다.
void requestPersistentStorage();

// 새 버전이 첫 실행부터 보이게: 손대기 전이면 바로, 시작했으면 뒤로 갈 때 바꾼다(lib/sw-update.ts)
startServiceWorkerUpdates();
