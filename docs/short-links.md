# Short links under the QR (x.gd)

Under every QR we print a short URL, e.g. `x.gd/k7m2qx` (11 characters, lower case), instead of
`reunivo.reunivostartup.workers.dev/s/K7M2QXP`. Anyone can type it into a browser and land straight on the tag's
chat, even when the QR is too damaged to scan. It is made for free with **x.gd**, which redirects directly (no
preview page, no ads).

## Setup (once)

1. Get a free API key: open https://x.gd/en/developer, enter your email, confirm the email you receive.
   The key is 32 characters (0-9, a-f).
2. On Render (backend → Environment) add `RV_SHORT_LINK_KEY` = that key, and redeploy.
   Never put the key in the code or in git.

Without the key no links are made: Print Setup shows "Try again" and nothing can be printed. The site address the
links lead to defaults to `https://reunivo.reunivostartup.workers.dev`; when the domain changes, set `RV_PUBLIC_URL`
on Render too (see docs/changing-the-site-domain.md).

## How it works

- The **QR itself still holds our own link** (`<site>/s/K7M2QXP`). Scanning never touches x.gd.
- **Every printed tag carries its short URL; the code is never printed instead.** Opening Print Setup makes the
  missing links for that job right away (`POST /api/tags/short-links`, 10 codes per request). Print / Download stays
  disabled until every code has one; if x.gd refuses (wrong key, or its limit: HTTP 429), the page says so and
  offers "Try again".
- The backend (`ShortLinks.java`) also makes links in the background, one every 20 seconds: at start-up, after codes
  are generated and when an admin opens the inventory.
- We choose the code (`shortid`): 6 lower-case characters from an alphabet without 0, 1, i, l and o, easy to type.

## Why x.gd

| Service | Direct redirect | Printed length | Verdict |
|---|---|---|---|
| x.gd | yes | 11 | **used**: free key, made for apps and servers |
| is.gd | yes | 11 | refuses requests from cloud servers (403), so our backend can't use it |
| v.gd | no, always shows a preview page | 10 | dropped (its links that were made keep working) |
| da.gd | — | 10 | dropped: links stopped redirecting minutes after being made |

Safe: HTTPS; we only send x.gd the public link `<site>/s/<code>`; the key stays on Render. No free third party can
promise "forever"; if x.gd ever went away, printed QRs still scan and only the typed URL would stop working.

## Settings (optional)

| Variable | Default | Meaning |
|---|---|---|
| `RV_SHORT_LINK_KEY` | (none) | the x.gd API key: **required** |
| `RV_SHORT_LINK_API` | `https://xgd.io/V1/shorten?url={url}&shortid={slug}&key={key}&analytics=false` | the shortener; plain-text or JSON `{ "shorturl" }` answers both work |
| `RV_SHORT_LINK_SLUG_LENGTH` | `6` | characters after `x.gd/` (x.gd's minimum for a chosen code is 6) |
| `RV_SHORT_LINK_PAUSE_MILLIS` | `20000` | wait between two background links |

A link longer than 11 characters is never stored.
