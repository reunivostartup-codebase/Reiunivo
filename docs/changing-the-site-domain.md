# Changing the site's domain without breaking printed QRs

A printed QR holds the address it was printed with, for example
`https://reunivo.reunivostartup.workers.dev/s/K7M2QXP`. That can never change. So when the site moves, the old
domain keeps pointing at the same Cloudflare worker, and the worker sends every QR visit on to the same path on the
new domain. Finders land on the new site; nothing has to be reprinted.

## The settings

| Where | Setting | What it is |
|---|---|---|
| `frontend/.env.production` | `VITE_PUBLIC_URL` | The address put inside **new** QRs and printed under them. Read at build time. |
| `wrangler.jsonc` and `frontend/wrangler.jsonc` (keep both the same) | `PUBLIC_URL` | The site's address now. Old domains redirect here. |
| same files | `REDIRECT_FROM` | Old hostnames, comma separated (no `https://`). Only these redirect. |
| Render (backend) | `RV_PUBLIC_URL` | Where new v.gd short links lead (see docs/short-links.md). |

`VITE_PUBLIC_URL`, `PUBLIC_URL` and `RV_PUBLIC_URL` must always be the same address. v.gd links already made keep
the old address; the worker forwards them like printed QRs.

## Moving to a new domain, step by step

Example: moving from `reunivo.reunivostartup.workers.dev` to `reunivo.app`.

1. In Cloudflare, add `reunivo.app` to the **reunivo** worker as a Custom Domain (Workers & Pages → reunivo →
   Settings → Domains & Routes). Leave the `workers.dev` address **enabled**: printed QRs still use it.
2. Set the new address everywhere:
   - `frontend/.env.production`: `VITE_PUBLIC_URL=https://reunivo.app`
   - both `wrangler.jsonc` files:
     ```jsonc
     "PUBLIC_URL": "https://reunivo.app",
     "REDIRECT_FROM": "reunivo.reunivostartup.workers.dev"
     ```
3. Deploy (push; Cloudflare rebuilds).
4. Check: open `https://reunivo.reunivostartup.workers.dev/s/<a real short code>`. It should land on
   `https://reunivo.app/s/…` and then on the tag's chat. Scan one printed QR with a phone to be sure.

Moving again later: put the new address in all three places and **add** the previous one to `REDIRECT_FROM`
(e.g. `"reunivo.reunivostartup.workers.dev, reunivo.app"`). Never remove a domain that is on printed QRs.

## Keep the old domain alive

Printed QRs only work while their domain still points at this worker. If you used your own domain (not
`workers.dev`), keep renewing it for as long as those tags are in use.

## What is redirected

- QR and finder addresses on an old domain: `/`, `/?qrId=…`, `/s/…`, `/scanFoundQr…`, `/qrId=…`
  (these run through the worker; see `run_worker_first` in `wrangler.jsonc`). Other pages on an old domain, such as
  `/login`, are served as before and are not forwarded.
- `/api/…` is never redirected, so a tab still open on the old domain keeps working.
- The redirect is temporary (302), so a later move isn't stuck in browsers' caches.

## Inside the app

The in-app scanners accept a QR from any domain: they read the short code (or tag code) from the link and open it on
the current site, so they need no change.

## Backend

The frontend talks to the API through the worker (same address), so the backend needs no change. Only if you ever
call the API directly from the browser (`VITE_API_URL`) add the new address to `RV_ALLOWED_ORIGINS` on the backend.
