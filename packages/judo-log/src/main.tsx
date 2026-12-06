import ReactDOM from 'react-dom/client';
// 이 순서를 지킬 것 — reset → astryx. 테마(src/theme.ts)는 <Theme>이 런타임에 주입한다(HANDOFF 9장).
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import App from './App.tsx';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(<App />);
}
