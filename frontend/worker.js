export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The site root goes straight to the login page. A scanned QR (/?qrId=…) still loads the app, which opens the finder page.
    if (url.pathname === '/' && !url.searchParams.has('qrId')) {
      return Response.redirect(new URL('/login', url.origin).toString(), 302);
    }
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    const target = new URL(url.pathname + url.search, env.API_ORIGIN);
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', url.protocol.slice(0, -1));

    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
    });
  },
};
