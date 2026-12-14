# Reunivo — the complete developer guide

> Read this first. It explains what Reunivo does, every business rule, how the frontend and backend are built,
> how they talk, how data is stored, how to run and test everything, and how it is deployed.
> Hosting costs are in [reunivo-hosting-costs.html](reunivo-hosting-costs.html).

---

## Summary

**Reunivo is a lost-and-found service built on QR tags.** People stick a Reunivo tag (sticker, bag tag or keychain) on
their belongings. When someone finds a lost item, they scan the QR with any phone camera, no app or account needed,
and can message the owner privately. The owner gets an instant phone notification and chats with the finder until
the item is back home. Nobody's phone number is ever shared.

| | |
|---|---|
| **Who uses it** | **Owners** (logged-in users who protect their items), **finders** (anyone who scans a tag, no login), **admins** (generate, design and print tags), and one **super admin** (decides who is an admin and who may generate QR codes) |
| **Frontend** | React 19 single-page app (Vite), react-router, react-i18next. Hosted on **Cloudflare Workers** |
| **Backend** | Java 17, Spring Boot 3, plain JDBC (`JdbcTemplate`), Flyway migrations, Spring Session JDBC. Hosted on **Render** (Docker) |
| **Database** | PostgreSQL on **Neon** (H2 in memory for local runs and tests) |
| **Phone alerts** | Web Push (VAPID). The server encrypts and signs pushes itself, using only the JDK |
| **Texts** | Every visible text is in [`frontend/src/i18n/reunivo.json`](../frontend/src/i18n/reunivo.json) |
| **Tests** | Frontend: 174 (vitest + Testing Library + msw). Backend: 64 (JUnit + MockMvc on H2) |

**The core loop:** an admin generates codes and prints them, an owner activates a code for an item, a finder scans it
and messages the owner, the owner gets a push and chats, and the item comes home.

---

## Table of contents

1. [Business requirements and features](#1-business-requirements-and-features)
2. [Repository layout](#2-repository-layout)
3. [Run it locally](#3-run-it-locally)
4. [Frontend](#4-frontend)
5. [Backend](#5-backend)
6. [The API](#6-the-api)
7. [Data model and migrations](#7-data-model-and-migrations)
8. [Security](#8-security)
9. [Phone notifications (Web Push)](#9-phone-notifications-web-push)
10. [Texts and translations (i18n)](#10-texts-and-translations-i18n)
11. [Testing](#11-testing)
12. [Deployment](#12-deployment)
13. [Configuration reference](#13-configuration-reference)
14. [How to add things](#14-how-to-add-things)
15. [Known limits and decisions to make](#15-known-limits-and-decisions-to-make)

---

## 1. Business requirements and features

### 1.1 Roles

| Role | How you become one | What you can do |
|---|---|---|
| **Finder** | Scan any Reunivo QR. No account | See the item and the owner's note, report where it is, chat with the owner anonymously |
| **Owner (user)** | Sign up with name, email, 10-digit mobile and password | Activate tags, edit items, mark items lost/found, read and answer all finder messages, get phone alerts |
| **Admin** | The super admin promotes an existing account | Everything an owner can, plus the **Print Studio**: generate (if allowed), design, print, activate, assign and delete codes |
| **Super admin** | Configured by email (`RV_SUPER_ADMIN_EMAIL`, or the first admin's `RV_ADMIN_EMAIL`) | Everything an admin can, plus **Team & access**: make or remove admins, switch QR generation on or off per admin, see how many codes each admin generated |

Admins and owners share the same everyday screens. Admins (the backend sends `isAdmin: true` with the user) have an **Admin view** switch in the top bar that opens the
Print Studio; inside the studio the same switch brings them back to the user view. Everyone lands on **My tags**
after logging in.

### 1.2 Tag codes

- Every tag has a **record code**, `RV-` plus 9 digits (`RV-000000042`). Numbers come from a database counter
  (`tag_counter`) and are **never reused**, not even after a code is deleted.
- Every tag also has a **short code** of 7 characters, printed under the QR as `RV-K7M2QXP`. The alphabet has no
  `0 1 I L O`, so it can't be misread. The QR itself holds `<site>/s/K7M2QXP`.
- Old links still work: `/?qrId=RV-000000001`, `/scanFoundQr/RV-000000001`.
- **Status:** `inactive` / "Inactive" (just generated; nobody can claim it) → an admin presses **Activate** →
  `unassigned` / "Ready" (any user who scans it can claim it) → `active` / "In use" (linked to an owner and an item).
  In the database Inactive is `status = 'unassigned' AND ready = FALSE` (V11).

### 1.3 Admin: the Print Studio (`/generateQR`)

| Section | What it does |
|---|---|
| **Setup Guide** | A step-by-step walkthrough (Next, Back, Skip, Replay; readable with motion off): choose products → generate → Lost & Found → design → print → manage codes |
| **Products** | Pick QR stickers (square or circle, 1–4 cm), PVC bag tags (card size) or keychains (1–4 cm), set quantities, and generate one mixed batch (up to 500 codes). New codes start **Inactive** until an admin activates them. Admins whose generation is switched off see why and can't generate |
| **Lost & Found** | What a finder sees after scanning: alert message, graphic (emoji or uploaded image), thank-you heading and text, the finder's ready-made message, the owner's four scripted starter messages and their delay. Plus the QR size and the spacing between QR, message and graphic on the bag tag back, with live finder and tag previews (and a button to use that layout in Design Studio) |
| **Design Studio** | Place and size elements on each face: QR, short code, REUNIVO logo, scan instruction, alert message, graphic (bag tag), decorative shapes. Stickers are front only; bag tags and keychains have a branded front and a QR back. Warns when a QR is too small to scan |
| **Print Setup** | Sheet size (A4, A3, US Letter, SRA3), orientation, margins, gaps, bleed, cut lines; auto-arrange; front and back sheets aligned for double-sided printing |
| **QR Inventory** | Every code, with search and filters by status and product. Select one or many to **Preview, Activate, Print, Assign to Item or Delete**. On narrow screens the table becomes a list of cards |
| **Team** (super admin only) | Everyone with an account: make admin / remove admin, the "can generate QR codes" switch, QR codes generated per admin (per batch, with how many are in use), and **Delete user** (their tags become free to claim again) |

**Business rules**

- **Admin activation:** a new code is Inactive; only after an admin activates it can a user claim it (the server answers
  409 `TAG_INACTIVE` before that, and the finder page says the tag isn't active yet). Activate changes only the selected
  Inactive codes.
- **Assign to Item** asks No or Yes. Yes needs an item and a context, **Admin Test** or **End User**; the inventory shows
  both. The item is pre-selected when a customer activates that code. No clears it.
- **Delete** removes only **unclaimed** codes (no owner). A code linked to someone's item is
  always kept, and the server enforces this too. Deleted numbers are never handed out again, so a QR printed by
  mistake can never point at someone else's item.
- Every generated code records **which admin generated it** (`tags.created_by`), for the Team page.

### 1.4 Owner: My tags, activation, items

- **Activate a tag** (`/scanQR`), in three steps:
  1. Scan with the camera, or type the code.
  2. Name the item, choose a category and add an optional note for finders.
  3. Done.
- **Scan alerts are mandatory to answer during activation.** The owner must turn phone alerts on before **Activate tag**
  unlocks. If this phone can't do push (blocked in the browser, an iPhone without the app on its Home Screen, or an
  unsupported browser), they see why and may continue.
- **My tags** (`/allQRsListed`): search, an All / Lost filter, and the unread message count per item.
- **Item page** (`/allQRsListed/:code`):
  - The QR, item details and the owner's note.
  - **Messages** button, Preview finder page, and Rename or edit item (one tag protects one item and can be reused).
  - **Is it missing?** card: **Mark as lost** (with confirmation) and **I found it**. While lost, finders see
    "The owner is looking for this".
  - Who has written about the item, and the scan and message activity.

### 1.5 Owner: Messages (`/messages`)

- One inbox for every conversation on every item. A conversation is **one finder about one item**.
- Filters: All / Unread / Lost items, plus a single-item picker. The URL keeps the state
  (`?show=unread&item=RV-…&chat=…`), so links and the Back button work.
- Wide screens show the list and the chat side by side; phones show one at a time.
- **Unread counts:** in the nav badge, on item cards and in the list. They are remembered per browser.
- Replies go to that finder only. The owner never sees the finder's private id, only a one-way thread id.

### 1.6 Finder: the scanned-QR page (`/scanFoundQr/:code`)

**This page is critical:** it must open instantly. It has no login and no intro animation.

- It shows a thank-you and the item name.
- It shows the owner's note, and the "owner is looking for this" banner if the item is marked lost.
- **Report form:** the first message (pre-filled, editable), an optional first name, and the place. The place can be
  typed, or shared as a location with one tap; location is only asked when the finder presses the button.
- After sending, the finder gets a **private chat** with the owner on the same page, and comes back to it on a
  later visit.
- If a code isn't linked, the page explains what to do: hand the item in at reception or a help desk.
- **No phone numbers are exchanged.**

### 1.7 Notifications

- **Phone (Web Push):** the owner's phones get a notification when a finder **scans** a tag (at most one per tag per
  minute) or **writes a message**. This works even when Reunivo is closed. Tapping it opens the item or the
  conversation. See [section 9](#9-phone-notifications-web-push).
- **In the app:** the bell lists new scans and reports while Reunivo is open, and toasts appear.

### 1.8 Login, sessions, errors

- **Log in** with email or mobile plus password. Login attempts are rate limited.
- **Sessions** live on the server (cookie `RVSESSION`, HttpOnly, SameSite=Lax, 8 h) and survive backend restarts,
  because they are stored in Postgres.
- `/` always redirects to `/login`. A logged-in person is sent on to My tags. At the Cloudflare edge this is an
  instant 302.
- **Errors:** every API error has a `code`, and the popup shows that code's text from `reunivo.json`. Unexpected
  errors also show a reference that matches a line in the backend log.
- **Slow start (sleeping backend):** on Render's free plan the backend sleeps after 15 minutes without traffic and
  takes a minute or two to wake. While the app checks a remembered login it shows a start-up screen ("Connecting…",
  then "The server is waking up…"), never a blank page. Finder pages don't wait for it. Every API call gives up after
  3 minutes with `SERVER_TIMEOUT` ("Reunivo is taking too long to answer") instead of waiting forever.
- **Expired session:** if the server says the login has ended (401 `UNAUTHORIZED`), closing the popup logs the user
  out and opens `/login`. Logging in again returns them to where they were.

### 1.9 Look and feel

- **Brand palette:** coral, lavender and turquoise on cream. Fonts: Bricolage Grotesque, Kalam for handwritten
  touches, Fraunces for studio titles.
- **Motion:** a one-time intro (the four logo pieces assemble, about 1.3 s, never on finder pages), plus small
  entrance and feedback animations. Only `transform` and `opacity` are animated, and everything is off for
  `prefers-reduced-motion`.
- Fully responsive down to 320 px wide phones. The Print Studio sections size themselves by the width of the content
  area (CSS container queries), so the sidebar never leaves a section squeezed or half-empty on tablets and laptops.
- **Installable app:** it can be added to the Home Screen (manifest and icons), which iPhones require for alerts.

---

## 2. Repository layout

```
Reiunivo/
├── frontend/              React app (also the Cloudflare Worker that serves it)
│   ├── public/            sw.js (push service worker), manifest, icons, mockServiceWorker.js (dev only)
│   ├── src/               see section 4
│   ├── worker.js          Cloudflare Worker: redirects / to /login, proxies /api/* to the backend
│   └── wrangler.jsonc     Worker config (used when deploying from frontend/)
├── backend/               Spring Boot API (Dockerfile included)
├── docs/                  this guide and the hosting costs page
├── wrangler.jsonc         Worker config used when Cloudflare builds from the repository root
└── package.json           root scripts: build the frontend, deploy the worker
```

---

## 3. Run it locally

| What | Command | Notes |
|---|---|---|
| **Frontend with the mock API** (fastest) | `cd frontend && npm install && npm run dev` | http://localhost:5173. A mock service worker answers every `/api` call with demo data, and every input succeeds (200). Demo logins: `priya@demo.com` / `demo123` (owner), `admin@reunivo.app` / `admin123` (super admin) |
| **Backend** | `cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=local` | http://localhost:8080 with an in-memory H2 database and the same demo data. No Neon needed |
| **Frontend against the real backend** | `cd frontend && npm run dev:api` | Vite proxies `/api` to `localhost:8080` |
| **Backend against Neon** | `cd backend && source neon.env && mvn spring-boot:run` | `neon.env` is git-ignored and holds the secrets |

**Notes**

- Service workers (mocking and push) only run on `https://` or `localhost`. Opening the dev server by its LAN IP
  disables mocking; the app still opens and says why in the console.
- The local mock keeps chats in `localStorage`, so a finder tab and an owner tab can talk to each other. Tags and
  other data reset on reload.

---

## 4. Frontend

### 4.1 Stack

React 19 · Vite · react-router 7 · react-i18next · msw (mock API) · vitest + Testing Library. JSX lives in `.js` files
(see `vite.config.js`). Styling is one stylesheet, [`src/styles/global.css`](../frontend/src/styles/global.css), with
design tokens at the top.

### 4.2 Folder map (`frontend/src`)

| Folder | What's inside |
|---|---|
| `index.js`, `App.js` | Entry point: loads translations, registers the push worker, starts the dev mock API, renders the providers and router. Also mounts the intro splash |
| `i18n/` | `index.js` (i18next set-up) and **`reunivo.json`** (every text) |
| `routes/` | The route table, `ProtectedRoute` (login and role guard), `QrRedirect` (old `?qrId=` links), `endSession` (logout and redirect after a 401) |
| `pages/` | One file per route. `pages/studio/` holds the Print Studio, one folder per tab: `products/`, `design/`, `print/`, `inventory/`, `team/` |
| `features/` | Self-contained features: `messages/` (inbox provider, conversation list and view, grouping logic), `lost/` (badge, lost card), `found/` (everything on the finder page) |
| `components/` | `common/` (buttons, fields, modal, error popup, toast, QR, scanner…), `layout/` (nav, bell, view switch, intro), `chat/` (status bar, message list, composer), `studio/` (tag artwork, icons) |
| `context/` | `AppContext` (user, tags, actions), split into `useSession`, `useTagList` and `tagActions` |
| `services/` | `invokeAPI` (fetch wrapper: errors, cookies, session end), `apiCalls` (one function per endpoint), `apiConfig`, `errors`, `mockMode` |
| `push/` | Web Push client (`pushClient`), the `usePushAlerts` hook and the `AlertsSetup` UI |
| `chat/` | Polling chat transport: `poller` backs off from 3 s to 30 s and pauses while the tab is hidden |
| `constants/`, `utils/` | Routes, products and sizes, studio defaults; QR helpers, artwork maths, validators |
| `mocks/` | The dev mock API (msw), split by area under `mocks/routes/`. `devFallbacks` makes every call answer 200 locally |

### 4.3 How a request flows

Each page calls a function in `services/apiCalls.js`, which goes through `services/invokeAPI.js`. That function:

- sends the request with the session cookie (`credentials: 'include'`);
- throws an `ApiError` with a known `code` on any failure;
- fires `rv:session-ended` on a 401 `UNAUTHORIZED`.

The caller catches the error and calls `showError(err)`, which opens the popup with that code's text.

### 4.4 State

- **`AppContext`:** the logged-in user (kept in `localStorage`, so it survives closing the app, and refreshed from `/api/me` on start
  and when the studio opens), the tag list, and every tag action.
- **`InboxProvider`:** the owner's whole inbox, polled once for the whole app.
- **Studio settings** (design, print) come from `/api/settings/:name` through `useSettings`.

### 4.5 Production files

`npm run build` writes `dist/`: `index.html`, the JS/CSS bundle, `sw.js`, `manifest.webmanifest` and icons. The mock
worker and all mock code are excluded from production builds.

---

## 5. Backend

### 5.1 Packages (`backend/src/main/java/com/reunivo`)

| Package | Responsibility |
|---|---|
| `auth` | Login, sign-up, logout, `/api/me`. Who is calling, taken from the session only. Role checks: `requireAdmin`, `requireGenerator`, `requireSuperAdmin` |
| `user` | `User`, `Role` (USER/ADMIN), `UserRepository`, `UserView` (what the browser sees) |
| `tag` | Tags: list, lookup, generate, ready, delete, assign, activate, update, lost, events, short codes. `TagRepository` holds the SQL |
| `chat` | Finder ⇄ owner messages, thread ids (HMAC of the finder id), the owner inbox |
| `location` | `/api/sendlocation`, the finder's approximate position |
| `settings` | Studio settings (`lostfound`, `design`, `print`) as JSON |
| `admin` | The super admin's Team API |
| `push` | Web Push: VAPID keys, encryption, subscriptions, sending |
| `seed` | `DemoDataSeeder` (local demo data) and `AdminBootstrap` (creates the first admin from environment variables) |
| `common` | `ApiException`, `ErrorCode`, `GlobalExceptionHandler`, `RateLimiter`, `Validators`, `Db` |
| `config` | `AppProperties` (all `rv.*` settings) and `WebConfig` (CORS, request size limit) |

### 5.2 Conventions

- **Layers:** controller (HTTP only) → service (business rules) → repository (SQL only, `JdbcTemplate`, always `?`
  placeholders).
- **Errors:** throw `ApiException(ErrorCode.X)`. The handler answers `{ "code": "X" }` with that code's HTTP status.
  Unexpected errors answer `GENERIC_ERROR` with a `ref` that is logged. **Every `ErrorCode` must have a text under
  `errors` in `reunivo.json`.**
- **Identity** comes only from the session. Any `x-user-id` header the browser sends is ignored; only the mock API
  reads it.

---

## 6. The API

All paths start with `/api`. Bodies and answers are JSON. Errors are `{ "code" }`, plus `ref` for unexpected ones.

| Method & path | Who | Body → answer | Notes |
|---|---|---|---|
| `POST /login` | anyone | `{ email \| mobile, password }` → `{ user }` | Rate limited per account |
| `POST /signup` | anyone | `{ name, email, mobile, password }` → 201 `{ user }` | |
| `POST /logout` | logged in | → `{ message }` | |
| `GET /me` | logged in | → `{ user }` | `user`: `id, name, email, mobile, role, isAdmin, superAdmin, canGenerate`. `isAdmin: true` turns on the Admin view (Print Studio); `superAdmin: true` adds Team |
| `POST /me` | logged in | `{ name, email, mobile }` → `{ user }` | Profile page. Sign-up rules; 409 `EMAIL_EXISTS` / `MOBILE_EXISTS` |
| `POST /me/password` | logged in | `{ currentPassword, newPassword }` → `{ ok }` | 400 `WRONG_PASSWORD`. Rate limited |
| `GET /health` | anyone | → `{ status }` | For the host's health check |
| `GET /tags` | logged in | → `{ tags }` | Admins: all tags; users: their own |
| `GET /tags/{code}` | logged in | → `{ tag }` | Full details for the owner and admins; status only for others |
| `POST /tags/activate` | logged in | `{ code, item }` → `{ tag }` | 409 `TAG_INACTIVE` (not activated by an admin yet), 409 `TAG_ALREADY_LINKED` |
| `POST /tags/{code}/update` | owner | `{ item }` → `{ tag }` | Rename or reuse the tag |
| `POST /tags/{code}/lost` | owner | `{ lost }` → `{ tag }` | Sets or clears `lostSince` |
| `POST /tags/{code}/events` | public | `{ event: { type: scan\|message, place, finder, text } }` → `{ ok }` | Scans trigger a push. Rate limited per address |
| `POST /tags/generate` | admin allowed to generate | `{ lines: [{ size, qty }] }` → 201 `{ tags }` | ≤ 500 codes. 403 `GENERATE_NOT_ALLOWED` |
| `POST /tags/delete` | admin | `{ codes }` → `{ deleted, kept }` | Unclaimed codes only |
| `POST /tags/ready` | admin | `{ codes }` → `{ tags }` | "Activate": Inactive codes become Ready; others unchanged |
| `POST /tags/{code}/assign` | admin | `{ assign, item, context }` → `{ tag }` | `context`: `admin_test` or `end_user`, required with `assign: true` (400 `INVALID_ASSIGN_CONTEXT`) |
| `GET /s/{shortCode}` | public | → `{ code }` | Resolves a printed short code |
| `GET /found/{code}` | public | → `{ tag }` | What a finder sees (item, note, `lostSince`). Rate limited |
| `GET /chats` | logged in | → `{ messages }` | The owner's inbox across all their tags |
| `GET /chats/{code}?finderId=` | finder / owner | → `{ messages }` | A finder sees their own thread; the owner sees every thread |
| `POST /chats/{code}/messages` | finder / owner | `{ from, finderId \| to, name, text }` → 201 `{ message }` | Finder messages trigger a push. Rate limited |
| `POST /sendlocation` | public | `{ code, lat, lng }` → 201 | Rounded to about 1 km |
| `GET /settings/{name}` | public | → `{ value }` | `lostfound`, `design` or `print` |
| `PUT /settings/{name}` | admin | `{ value }` → `{ value }` | |
| `GET /admin/team` | super admin | → `{ members, untracked }` | Members carry `generated`, `inUse` and `batches[]` |
| `POST /admin/team/{userId}` | super admin | `{ role?, canGenerate? }` → `{ member }` | 400 `CANT_CHANGE_SUPER_ADMIN` |
| `POST /admin/team/{userId}/delete` | super admin | → `{ deleted }` | Their tags become unclaimed; their chats on them are removed |
| `GET /push/key` | public | → `{ key }` | VAPID public key |
| `POST /push/subscribe` | logged in | `PushSubscription.toJSON()` → 201 | Only known push services are accepted |
| `POST /push/unsubscribe` | logged in | `{ endpoint }` → `{ ok }` | |

---

## 7. Data model and migrations

Flyway runs the migrations on start. **Never edit a migration that has already run; always add a new one.**

- `migration/common`: SQL that works on PostgreSQL and H2.
- `migration/postgresql`: PostgreSQL-only extras.
- `migration/h2`: H2-only variants.

| Migration | What it adds |
|---|---|
| V1 | `users`, `tag_counter`, `tags`, `tag_events`, `chat_messages`, `finder_locations` |
| V2 (pg) | Row-level security on V1 tables, so a host REST API can't expose them |
| V3 | Print Studio: `tags.product`, `short_code`, `ready`, `assigned_item`, `assign_context` (unused now); `app_settings` |
| V4 (pg) | RLS on `app_settings` |
| V5 (pg + h2) | `spring_session`, `spring_session_attributes` (logins survive restarts) |
| V6 | `tags.lost_since` |
| V7 | `users.can_generate`, `tags.created_by` (+ index) |
| V8 | `push_subscriptions` (endpoint, user, keys) |
| V9 (pg) | RLS on `push_subscriptions` |
| V10 | Drops `tags.ready` (codes were claimable without an admin) |
| V11 | Adds `tags.ready` back (default TRUE, so existing codes stay claimable): new codes are inactive until an admin activates them |

**Key relations**

- `tags.owner_id` → `users.id`.
- `tag_events.tag_code` and `chat_messages.tag_code` → `tags.code`.
- `push_subscriptions.user_id` → `users.id` (cascade delete).
- `chat_messages` stores the finder's private `finder_id` and the one-way `thread_id` the owner sees.

---

## 8. Security

- **Sessions:** server-side, in an HttpOnly cookie (`RVSESSION`). `Secure` is on by default, so production must use
  HTTPS. The local profile turns it off. A new session id is issued at every login.
- **Passwords:** BCrypt only, at most 72 bytes. "No such account" and "wrong password" give the same answer and take
  the same time.
- **Authorization:** checked in every service. Owners only touch their own tags and threads. Only admins use the
  studio, only allowed admins generate, and only the super admin manages the team. A linked code can never be
  deleted.
- **Rate limits** (in memory, per instance), configured under `rv.rate-limit`:
  - logins: 10 per account per 15 min
  - chat: 30 per person per minute, plus a per-address cap
  - public endpoints (events, location, found page): 60 per address per minute
- **Input:**
  - All text is cleaned of control characters and limited in length.
  - Request bodies are capped at 2 MB.
  - SQL always uses placeholders.
  - Messages are shown as plain text, so HTML can't run.
- **Privacy:**
  - Finders and owners never see each other's numbers or ids; owners see only a hashed thread id.
  - Locations are rounded to about 1 km and asked for only on a tap.
- **Push:** only `https` addresses of real push services (Google FCM, Mozilla, Apple, Microsoft) are stored, so the
  server can't be made to call arbitrary addresses.
- **Database:** row-level security on PostgreSQL. The backend uses the owner role, which RLS doesn't restrict.

---

## 9. Phone notifications (Web Push)

```
owner taps "Turn on scan alerts"
  → browser asks permission → registers /sw.js → subscribes with the server's VAPID public key
  → POST /api/push/subscribe (stored per user)
finder scans or writes
  → TagService / ChatService → PushService.scanned / messaged
  → encrypt (RFC 8291 aes128gcm) + sign (RFC 8292 VAPID JWT) with JDK crypto
  → POST to the push service (FCM / Apple / Mozilla) → phone shows the notification → tap opens the page
```

- **Keys:** generate once with `npx web-push generate-vapid-keys`, then set `RV_PUSH_PUBLIC_KEY` and
  `RV_PUSH_PRIVATE_KEY` on the backend. **Never change them**: every phone would have to allow alerts again.
  Without keys, a temporary pair is used and a warning is logged (fine for local runs).
- **Platforms:**
  - **Android Chrome / desktop:** works straight away.
  - **iPhone (iOS 16.4+):** only after *Share → Add to Home Screen*, opening Reunivo from there, and allowing
    alerts. The app explains this.
- **Delivery rules:**
  - Sending runs in the background and never fails the finder's request.
  - Scan alerts are limited to one per tag per minute.
  - Subscriptions that are gone (404/410) are deleted.
- **Verified:** the encryption is checked against the RFC 8291 example (`WebPushCryptoTest`). The first real-phone
  test needs the deployed site and keys.
- `public/sw.js` only handles push and notification clicks. It caches nothing, so the site always loads fresh.

---

## 10. Texts and translations (i18n)

- **Every visible text** is in [`frontend/src/i18n/reunivo.json`](../frontend/src/i18n/reunivo.json). It is grouped
  by area:

  | Area | Covers |
  |---|---|
  | `app` | Shared components, login, nav, chat |
  | `owner` | My tags, items, messages, lost |
  | `finder` | The scanned-QR page and its default texts |
  | `studio` | The admin Print Studio |
  | `errors` | One message per API error code |

- **How to use it:**
  - Components: `const { t } = useTranslation(); t('owner.myTags.title')`.
  - Plain modules: `import i18n from '../i18n'; i18n.t(...)`.
  - Values: `t('key', { name })` with `{{name}}` in the JSON.
  - Plurals: `t('key', { count })` with `key_one` / `key_other`.
- **Not translated (data):**
  - item category names (stored on items)
  - size and status keys
  - event data sent to the API
- **Adding a language:** add a JSON file next to `reunivo.json` and list it under `resources` in `i18n/index.js`.

---

## 11. Testing

| | Command | What's covered |
|---|---|---|
| Frontend | `cd frontend && npm test` | 174 tests: every page flow (login, sign-up, activation and the alerts step, finder report and chat, inbox, lost, studio generate/activate/assign/delete/design/print, team and access, admin view), routes and guards, error popup, session end, mock API rules, utils |
| Backend | `cd backend && mvn test` | 64 tests: every endpoint through MockMvc on H2 (auth, roles, team, generate/delete/assign, profile, delete user, activation, lost, chat privacy, rate limits, push subscribe), repository SQL, Web Push crypto against the RFC example |

The frontend tests use the **strict** mock handlers, which apply the real API rules. Local dev uses the always-200
`devHandlers`.

---

## 12. Deployment

```
Browser ──► Cloudflare Worker (frontend/worker.js + static dist/)
              ├─ "/"        → 302 /login  (unless ?qrId=)
              ├─ static     → index.html, JS, sw.js, manifest, icons
              └─ "/api/*"   → proxied to the backend (API_ORIGIN, e.g. https://reiunivo.onrender.com)
                                   └─ Spring Boot on Render (Docker) ──► Neon PostgreSQL
                                   └─ Web Push → FCM / Apple / Mozilla → owners' phones
```

**Frontend (Cloudflare Workers)**

- Cloudflare builds from the repository root: `npm run build` (installs and builds `frontend/`) and deploys with
  `wrangler deploy`, using the root `wrangler.jsonc`.
- `API_ORIGIN` in `wrangler.jsonc` points at the backend. Keep the root and `frontend/wrangler.jsonc` in sync.
- `run_worker_first: ["/", "/api/*"]` lets the Worker redirect `/` and proxy the API. Everything else is served as
  static assets, with single-page-app fallback.
- Set `VITE_PUBLIC_URL` (in `frontend/.env.production`) to the real site address before building; it goes inside
  printed QR codes.

**Backend (Render, Docker)**

- `backend/Dockerfile` builds the jar and runs it as a non-root user on `$PORT`.
- Health check: `GET /api/health`.
- Set the environment variables listed in [section 13](#13-configuration-reference).
- Flyway migrates the database on start.

**Database (Neon)**

- Use the **direct** connection string (not `-pooler`), split into `DB_URL` (JDBC), `DB_USER` and `DB_PASSWORD`.
- The connection pool is small and recycles every 4 minutes to suit Neon's auto-suspend.

**Release checklist**

1. Backend tests and frontend tests are green.
2. New migrations only add; none edit old ones.
3. The `RV_PUSH_*` keys are set and unchanged.
4. `RV_COOKIE_SECURE` is true (HTTPS).
5. `RV_SEED_DEMO_DATA` is false.
6. `RV_THREAD_SECRET` is set and never changed.
7. Deploy the backend first (so migrations run), then the frontend.

---

## 13. Configuration reference

**Backend** (environment variables, read in `application.yml`)

| Variable | Required | Meaning |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | yes | Neon JDBC connection (direct, not pooler) |
| `PORT` | host sets it | HTTP port (default 8080) |
| `RV_THREAD_SECRET` | yes | Long random secret behind chat thread ids. Never change it |
| `RV_PUSH_PUBLIC_KEY`, `RV_PUSH_PRIVATE_KEY` | yes (prod) | VAPID key pair (base64url) for phone alerts |
| `RV_PUSH_SUBJECT` | no | Contact for push services (default `mailto:support@reunivo.app`) |
| `RV_SUPER_ADMIN_EMAIL` | no | The super admin; defaults to `RV_ADMIN_EMAIL` |
| `RV_ADMIN_NAME`, `RV_ADMIN_EMAIL`, `RV_ADMIN_MOBILE`, `RV_ADMIN_PASSWORD` | first start | Creates the first admin if no account with that email exists. Remove the password afterwards |
| `RV_ALLOWED_ORIGINS` | if the API is called cross-origin | CORS origins (default `http://localhost:5173`) |
| `RV_COOKIE_SECURE` | no | Default `true`. Set `false` only for plain-http deployments |
| `RV_SEED_DEMO_DATA` | no | Default `false`. Loads demo users and tags into an empty database |

**Frontend** (build time)

| Variable | Meaning |
|---|---|
| `VITE_PUBLIC_URL` | Site address printed inside QR codes |
| `VITE_API_URL` | Call the API on another origin (normally empty: same origin through the Worker) |
| `VITE_USE_MOCKS` | `false` turns the dev mock API off (`npm run dev:api` does this) |

---

## 14. How to add things

- **A page:**
  1. Create it in `pages/`.
  2. Add a route in `routes/index.js` (wrap it with `user(...)` or `admin(...)`).
  3. Add its texts under the right area in `reunivo.json`.
- **An API endpoint:**
  1. Add the controller method, then the service rule (with an `ErrorCode` if needed), then the repository SQL.
  2. Add a MockMvc test.
  3. Add the function in `apiCalls.js`, a mock route in `mocks/routes/`, and an `errors.CODE` text.
- **A database change:** add `V12__what_it_does.sql` in `migration/common`. Use `migration/postgresql` for RLS or
  other PostgreSQL-only SQL.
- **A text:** add a key in `reunivo.json` and use `t('area.page.key')`. Never write literals in JSX.

---

## 15. Known limits and decisions to make

- **Proxy headers:** `forward-headers-strategy: framework` trusts `X-Forwarded-For`. The Cloudflare worker overwrites
  it with the visitor's real address, but someone calling the Render URL directly could still set it.
- **Admin rights:** any admin, even one with generation off, can delete unclaimed codes and assign
  codes. Newly promoted admins can generate by default (`can_generate` defaults to true).
- **No paging:** the admin `GET /tags` and the Team list return everything.
- **Missing limits:** sign-up has no per-address limit, and push subscriptions per user are unlimited.
- **Single instance:** rate limits are in memory, per server instance. With several instances, use a shared store.
- **Per-browser read state:** unread counts are remembered per browser, not across devices.
- **Large bundle:** the main JS bundle is about 670 kB (QR scanning library). Code-splitting the studio would shrink
  the first load.
- **First real push test:** needs the deployed site, the VAPID keys and a real phone (Android first; iPhone via the
  Home Screen).
