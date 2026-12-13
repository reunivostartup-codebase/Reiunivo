// Reunivo service worker: scan alerts only (no caching, so the site always loads fresh).
// The server sends an encrypted push when a finder scans a tag or writes; the browser decrypts it and we show it in the
// phone's notification bar, even when the site is closed. Tapping it opens (or focuses) the right page.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// payload: { title, body, url, tag } from backend PushService.Alert
self.addEventListener('push', (event) => {
  let alert = {};
  try { alert = event.data ? event.data.json() : {}; } catch { alert = { body: event.data?.text() }; }
  event.waitUntil((async () => {
    await self.registration.showNotification(alert.title || 'Reunivo', {
      body: alert.body || 'One of your Reunivo tags has new activity.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      lang: 'en',
      tag: alert.tag, // one alert per item: a newer one replaces the older
      renotify: true, // ...and still rings and vibrates, instead of replacing it silently
      silent: false, // play the phone's notification sound
      vibrate: [300, 120, 300, 120, 600],
      timestamp: Date.now(),
      data: { url: alert.url || '/allQRsListed' },
    });
    // With Reunivo open on screen many phones play no notification sound, so the page plays its own chime.
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    tabs.filter((t) => t.visibilityState === 'visible').forEach((t) => t.postMessage({ type: 'rv-alert-sound' }));
  })());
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
