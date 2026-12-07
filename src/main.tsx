import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      const root = document.getElementById('root');
      if (!root || root.childElementCount === 0) {
        refreshing = true;
        window.location.reload();
        return;
      }
      window.dispatchEvent(new CustomEvent('engprep-sw-update'));
    });

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        // 离线时 update 必然失败，不能让它变成未捕获的 rejection（会弹一行报错）
        void reg.update().catch(() => {
          /* 电脑不在线 / 断网，属正常 */
        });
        // #84 Notify UI when an updated service worker has finished installing
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('engprep-sw-update'));
            }
          });
        });
      })
      .catch(() => {
        /* offline cache is optional */
      });
  });
}

// Ask the browser not to evict IndexedDB (attempts, ink strokes, Anki basket).
if (navigator.storage?.persist) {
  void navigator.storage.persist();
}
