// Moving to a new domain: printed QRs keep the address they were printed with, so the old domain must keep pointing at
// this worker, which sends every page there on to the same path on the new one (/s/K7M2QXP, /?qrId=RV-…, …).
//   PUBLIC_URL     the site's address now, e.g. "https://reunivo.app" (keep it equal to VITE_PUBLIC_URL).
//   REDIRECT_FROM  old hostnames, comma separated, e.g. "reunivo.reunivostartup.workers.dev". Only these redirect, so
//                  local runs and Cloudflare preview links are never sent away.
// A temporary (302) redirect, so a later move to yet another domain isn't stuck in browsers' caches.
// /api/* is never redirected: a tab still open on the old domain keeps working (a redirect would turn its POSTs into GETs).
export const movedTo = (url, env) => {
  if (!env.PUBLIC_URL || url.pathname.startsWith('/api/')) return null;
  const oldHosts = String(env.REDIRECT_FROM ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (!oldHosts.includes(url.hostname.toLowerCase())) return null;
  const target = new URL(url.pathname + url.search, env.PUBLIC_URL);
  return target.host === url.host ? null : target.toString();
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const moved = movedTo(url, env);
    if (moved) return Response.redirect(moved, 302);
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
