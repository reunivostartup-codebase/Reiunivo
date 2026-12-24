# Short links under the QR (is.gd)

Under every QR we print a short URL, e.g. `is.gd/k7m2q` (11 characters), instead of
`reunivo.reunivostartup.workers.dev/s/K7M2QXP`. Anyone can type it into a browser and land straight on the tag's
chat, even when the QR is too damaged to scan. It is made for free with **is.gd** (no account, no key, no cost) and
redirects directly, with no preview page.

## Setup

Nothing to set: the backend uses `https://reunivo.reunivostartup.workers.dev` by default. When the domain changes,
set `RV_PUBLIC_URL` on Render to the new address (see docs/changing-the-site-domain.md). Laptops and tests never make
links (application-local.yml).

## How it works

- The **QR itself still holds our own link** (`<site>/s/K7M2QXP`). Scanning never touches is.gd.
- **Every printed tag carries its short URL; the code is never printed instead.** Opening Print Setup makes the
  missing links for that job right away (`POST /api/tags/short-links`, 10 codes per request). Print / Download stays
  disabled until every code has one; if is.gd refuses (its limit is 200 new links an hour), the page says so and
  offers "Try again".
- The backend (`ShortLinks.java`) also makes links in the background, one every 20 seconds: at start-up, after codes
  are generated and when an admin opens the inventory, so most codes already have theirs before printing.
- Codes are lower case (`is.gd/k7m2q`), from an alphabet without 0, 1, i, l and o, so they're easy to type.

## Why is.gd

| Service | Direct redirect | Printed length | Verdict |
|---|---|---|---|
| is.gd | yes | 11 | **used**: free, no key, run since 2008 |
| v.gd | no, always shows a preview page | 10 | dropped (V13 clears its links; printed ones keep working) |
| da.gd | — | 10 | dropped: links stopped redirecting minutes after being made |
| x.gd | yes | ~10 | needs an API key, mixed-case codes, unpublished limits |

Safe: HTTPS; links can't be edited after they are made, so nobody can point ours elsewhere; we only send is.gd the
public link `<site>/s/<code>`. Free forever can't be promised by any third party (is.gd was down for two days in
2014); if it ever went away, printed QRs still scan and only the typed URL would stop working.

## Settings (optional)

| Variable | Default | Meaning |
|---|---|---|
| `RV_SHORT_LINK_API` | `https://is.gd/create.php?format=simple&url={url}&shorturl={slug}` | the shortener; must answer the link as plain text |
| `RV_SHORT_LINK_SLUG_LENGTH` | `5` | characters after `is.gd/` (is.gd's minimum is 5) |
| `RV_SHORT_LINK_PAUSE_MILLIS` | `20000` | wait between two background links |

A link longer than 11 characters is never stored.
