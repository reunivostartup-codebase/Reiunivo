# Short links under the QR (v.gd)

Under every QR we print a link of **at most 10 characters**, e.g. `v.gd/k7m2q`, instead of
`reunivo.reunivostartup.workers.dev/s/K7M2QXP`. It is made for free with **v.gd** (no account, no key, no cost).

## Turn it on

Nothing to set: the backend uses `https://reunivo.reunivostartup.workers.dev` by default. When the domain changes,
set `RV_PUBLIC_URL` on Render to the new address (see docs/changing-the-site-domain.md). Setting it to an empty
value turns short links off; laptops and tests never make links (application-local.yml).

All existing codes get their link after the next deploy, newest first, about 180 an hour (v.gd's limit is 200).
Print / Download warns when selected codes are still waiting, because those would print `RV-K7M2QXP` instead.

## How it works

- The **QR itself still holds our own link** (`<site>/s/K7M2QXP`). Scanning never touches v.gd.
- Only the **printed text** uses v.gd. Someone typing `v.gd/k7m2q` sees v.gd's preview page (it shows our
  address), taps through once, and lands on the tag's chat.
- The backend (`ShortLinks.java`) makes the links in the background, one every 20 seconds (v.gd allows 200 an hour):
  when it starts, after codes are generated, and when an admin opens the inventory. A batch of 100 codes takes
  about 35 minutes. Until a tag has its link, `RV-K7M2QXP` is printed. Check the inventory before printing.
- No timer runs, so the Neon database can still go to sleep.

## Is v.gd safe and free forever?

- **Free:** v.gd has no paid plan and no account; links never expire (v.gd FAQ).
- **Safe:** HTTPS; links can't be edited after they are made, so nobody can point ours somewhere else; the preview
  page shows the real destination. We only send v.gd the public link `<site>/s/<code>`, never personal data.
- **Forever:** no free third party can promise that. v.gd/is.gd have run since 2009, but is.gd was down for two
  days in 2014. If v.gd ever went away, printed QRs still scan; only the typed text would stop working.
- **da.gd was tried and rejected:** its links stopped redirecting minutes after being made.

## Settings (optional)

| Variable | Default | Meaning |
|---|---|---|
| `RV_SHORT_LINK_API` | `https://v.gd/create.php?format=simple&url={url}&shorturl={slug}` | the shortener; must answer the link as plain text |
| `RV_SHORT_LINK_SLUG_LENGTH` | `5` | characters after `v.gd/` (5 gives exactly 10) |
| `RV_SHORT_LINK_PAUSE_MILLIS` | `20000` | wait between two links |

A link longer than 10 characters is never stored. To own the links completely later, buy a 2-letter domain
and point `RV_SHORT_LINK_API` at your own shortener.
