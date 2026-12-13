import { MOCKS_ON } from '../services/mockMode';
import { getPushKeyApi, subscribePushApi } from '../services/apiCalls';
import { playAlertSound } from './alertSound';

// Phone/browser scan alerts (Web Push). The server pushes when a finder scans or writes; public/sw.js shows it.
// States:  on | ask (not decided yet) | denied (blocked in the browser) | install (iPhone: add to Home Screen first)
//          | unsupported (this browser can't, or the local mock API is on)

const WORKER_URL = '/sw.js';
const isIPhone = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

/** Can this browser get pushes from our server at all? (Not with the local mock API, which has no push server.) */
const pushSupported = () => !MOCKS_ON && globalThis.isSecureContext === true
  && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Registers the service worker that shows alerts, and plays the chime it asks for. Called once at start-up (index.js). */
export function registerAlertsWorker() {
  if (!pushSupported()) return;
  navigator.serviceWorker.register(WORKER_URL).catch(() => { /* alerts just stay off */ });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'rv-alert-sound') playAlertSound(); });
}

/** Where this browser stands right now. */
export async function pushState() {
  if (!pushSupported()) return isIPhone() && !isInstalled() && !MOCKS_ON ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'ask';
  const reg = await navigator.serviceWorker.getRegistration(WORKER_URL);
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'ask';
}

/** Asks the person (this must run from a tap), subscribes this browser and tells the server. Returns the new state. */
export async function enablePush(userId) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'ask';
  const reg = await navigator.serviceWorker.register(WORKER_URL);
  await navigator.serviceWorker.ready;
  const { key } = await getPushKeyApi();
  let sub = await reg.pushManager.getSubscription();
  if (sub && toBase64Url(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; } // the server key changed
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(key) });
  await subscribePushApi(sub.toJSON(), userId);
  return 'on';
}

/** Re-links an existing subscription to whoever is logged in now (e.g. after logging in on this phone). */
export async function relinkPush(userId) {
  if ((await pushState()) !== 'on') return;
  const sub = await (await navigator.serviceWorker.getRegistration(WORKER_URL))?.pushManager.getSubscription();
  if (sub) await subscribePushApi(sub.toJSON(), userId).catch(() => {});
}

const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toBase64Url = (buffer) => (buffer ? btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '');
