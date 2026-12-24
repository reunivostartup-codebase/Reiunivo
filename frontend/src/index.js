import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import i18n from './i18n'; // texts first, so every component can translate on its first render
import './styles/global.css';
import { MOCKS_ON } from './services/mockMode';
import { registerAlertsWorker } from './push/pushClient';
import { reloadOnStaleBuild } from './utils/staleBuild';

// Dev only: the mock service worker answers /api/* calls. Set VITE_USE_MOCKS=false to hit a real API.
// Browsers only run service workers on https:// or on localhost / 127.0.0.1. Opened as http://192.168.x.x:5173
// (e.g. on a phone) there is no service worker, so mocking can't start. The app still opens, and says why.
async function startMocks() {
  if (!import.meta.env.DEV || !MOCKS_ON) return; // DEV written here so production builds leave the mock code out
  if (!globalThis.isSecureContext || !('serviceWorker' in navigator)) {
    console.error(i18n.t('app.mocks.insecure', { origin: location.origin }));
    return;
  }
  try {
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass' });
  } catch (err) {
    console.error(i18n.t('app.mocks.failed'), err);
  }
}

reloadOnStaleBuild(); // a tab opened before the last deploy reloads instead of crashing on Scan QR or Studio
registerAlertsWorker(); // scan alerts (does nothing while the local mock API is on)
startMocks().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
