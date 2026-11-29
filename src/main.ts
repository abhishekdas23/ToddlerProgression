import './ui/styles.css';
import { DinoGameApp } from './ui/gameApp';

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Missing #app root element');
}

const app = new DinoGameApp(appRoot);

// Support ?autotest=1 query parameter to run the live visual self-test loop automatically
const params = new URLSearchParams(window.location.search);
if (params.get('autotest') === '1') {
  window.setTimeout(() => {
    void app.runVisualSelfTest();
  }, 400);
}

// Register offline PWA Service Worker cleanly (only on http/https)
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
