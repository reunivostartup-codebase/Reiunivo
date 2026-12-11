// Reunivo service worker: scan alerts only (no caching, so the site always loads fresh).
// The server sends an encrypted push when a finder scans a tag or writes; the browser decrypts it and we show it in the
// phone's notification bar, even when the site is closed. Tapping it opens (or focuses) the right page.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// payload: { title, body, url, tag } from backend PushService.Alert
self.addEventListener('push', (event) => {
  let alert = {};
  try { alert = event.data ? event.data.json() : {}; } catch { alert = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(alert.title || 'Reunivo', {
    body: alert.body || 'Someone found one of your things.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: alert.tag, // one alert per item: a newer one replaces the older
    renotify: true,
    data: { url: alert.url || '/allQRsListed' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = tabs.find((t) => t.url.startsWith(self.location.origin));
    if (open) { await open.focus(); return open.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
