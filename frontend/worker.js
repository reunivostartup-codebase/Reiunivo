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
    // The backend's rate limits key on the visitor's address. Send only the address Cloudflare saw, so a visitor
    // can't dodge a limit by sending their own X-Forwarded-For.
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') ?? '');
    headers.set('X-Forwarded-Host', url.host);
    headers.set('X-Forwarded-Proto', url.protocol.slice(0, -1));

    const answer = await fetch(target, { method: request.method, headers, body: request.body, redirect: 'manual' });
    const out = new Response(answer.body, answer);
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('Cache-Control', 'no-store'); // API answers are personal: never cache them
    out.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    return out;
  },
};
