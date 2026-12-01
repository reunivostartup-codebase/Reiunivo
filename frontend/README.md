# Reunivo — web app (frontend)

The website. The Java API lives in [`../backend`](../backend/README.md). This folder runs on its own with the mock API, or against the real backend with `npm run dev:api`.

QR lost & found tags. A React app (Vite + React Router) that talks to an API.
**There is no real backend yet.** In development, every `/api/...` call is answered by a mock API (MSW, a service worker), so the app already works exactly as it will against a real server. When your DB-backed API is ready you switch the mock off and nothing in the pages changes.

## Run it

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). In the browser console you should see `[MSW] Mocking enabled`.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site, with the mock API on. |
| `npm run dev:api` | Starts the site against the **real Java backend** on `localhost:8080` (mock API off). Start the backend first. |
| `npm test` | Runs all automated tests once. |
| `npm run test:watch` | Re-runs the tests every time you save. |
| `npm run build` | Makes the production version in `dist/`. |

### Settings (optional, in `.env.local`)

| Variable | Default | Meaning |
|---|---|---|
| `VITE_USE_MOCKS` | on in dev | Set to `false` to stop the mock API and call a real server. `npm run dev:api` does this for you. |
| `VITE_API_URL` | same origin | Base URL of the real API, e.g. `https://api.example.com`. Leave empty in dev: Vite forwards `/api` to `localhost:8080` (see `vite.config.js`). |

---

## Try it: demo data

**Log in:** with the mock, any valid email (or 10-digit mobile number) and any password works, and you are logged in as Priya. The two buttons under the form fill in an email only. See [Login](#login-and-sign-up).

**Sign up:** `/signup`. Try `priya@demo.com` or mobile `9876543210` to see the "already registered" errors.

**Tag ids** (`RV-` + 9 digits):

| Code | State |
|---|---|
| `RV-000000001` | Priya's house keys. Has a finder's message. |
| `RV-000000002` | Priya's backpack |
| `RV-000000003` | Priya's dog Bruno |
| `RV-000000004` | Rahul's suitcase (another user) |
| `RV-000000005` to `RV-000000007` | Not activated yet. Use these on "Activate a tag". |
| `RV-000000008` to `RV-000000010` | Test tags for a user created through sign-up (id `u-new`). |

Any other 9-digit code is accepted by the mock too (see [Tags](#tags-and-qr-codes)).

---

## Pages (routes)

| Route | Who | What it does |
|---|---|---|
| `/` | Everyone | Home, with two paths: **"I found something"** and **"I have Reunivo tags"**. `/?qrId=RV-…` redirects to that tag. |
| `/scanFoundQr` | Anyone | Finder **scans with the camera or types the 9 digits** (the `RV-` is part of the input). |
| `/scanFoundQr/:code` | Anyone | **The page a QR opens.** Shows the item and the owner's note, records a scan, and lets the finder message the owner, then chat. |
| `/login` | Everyone | Log in with email or mobile number. |
| `/signup` | Everyone | Create an account (name, email, mobile, password). |
| `/scanQR` | Users | **Activate a tag** in 3 steps: scan or type the code → describe the item (note up to 500 characters) → "Registration successful". |
| `/allQRsListed` | Users | **My tags.** Fetches fresh data from the API every time it opens. Search, and a "Scanned" badge. |
| `/allQRsListed/:code` | Users | One tag: printable QR, item details, scan and message history, owner chat, and **Edit tag**: change the item's name, category and note so the tag can be reused for something else. |
| `/generateQR` | Admin | Generate a batch of Small or Large tags (up to 48), print the sheet, see the inventory. |
| anything else | Everyone | "Page not found". `/qrId=RV-…` is treated as a scan link. |

**Access rules**
- Logged out and opening a user or admin page → sent to `/login`, then back after logging in.
- A user opening `/generateQR`, or an admin opening a user page → sent to their own home.
- A user can't open another user's tag.
- **Log out** asks first ("Log out of Reunivo?"), then calls `POST /api/logout` and goes Home. If the server can't end the session, you **stay logged in** and an error popup (with **Try again**) tells you. The one exception is a 401, which means the session is already gone, so you are logged out.

---

## Tags and QR codes

- Every tag id is **`RV-` plus 9 digits**, in sequence: `RV-000000001`, `RV-000000002`, … (`src/utils/qr.js`). The `RV-` is built into the input (`CodeField`), so people type only the 9 digits printed on the tag. Letters and symbols can't be typed; pasting a full `RV-000000001` works.
- **The QR holds `<site>/?qrId=RV-000000001`.** Scanning it goes straight to that tag's finder page (`src/routes/QrRedirect.js`). `/scanFoundQr?qrId=…`, `/qrId=RV-…` and the older `/scanFoundQr/RV-…` also work. A bad id falls back to the "type your code" page.
- **Camera scanning** (`QrScanner`) is on the finder page and the Activate page. It uses the browser's built-in QR detector when there is one, otherwise `jsqr`. If the camera is blocked or missing it says so and you type the code instead. Browsers only allow the camera on HTTPS or `localhost`.
- **Admin Generate** continues the sequence after the highest existing id.
- **The mock accepts every valid code.** A known tag returns its data. Any other valid code opens as a generic item owned by Priya, so the finder page and chat always work. Activating an unknown code treats it as a new, unassigned tag.

---

## Login and sign up

**Validation** (`src/utils/validators.js`, one place used everywhere: forms and the mock API):
- **Email:** `name@domain.tld`, with a dot in the domain and a 2+ letter ending. `wedfewdf`, `a@b` and `a@demo.c` are rejected.
- **Mobile number:** digits only, exactly **10**. No `+`, spaces or dashes; typing letters is blocked. To allow only Indian numbers, change `MOBILE_REGEX` to `^[6-9]\d{9}$`.

**Password fields** (`PasswordField`) have an eye button to show or hide what you typed. They are used on login and sign-up (both password fields).

**Login** (`/login`): a toggle switches between **Email** and **Mobile number**. The form checks the value before calling the API. It sends `{ email, password }` or `{ mobile, password }` to `POST /api/login`.

**Sign up** (`/signup`): both an email **and** a mobile number are required. The form checks every field first: name, valid email, valid 10-digit mobile, password of at least 6 characters, matching confirmation. A successful sign-up logs the new user in.

---

## Finder location

As soon as a finder page opens (`/scanFoundQr` or `/scanFoundQr/:code`), the app asks the browser for the position and, if the finder allows it, sends it to **`POST /api/sendlocation`** with `{ code, lat, lng }` (`code` is `null` on the lookup page, where no tag is chosen yet). It lives in `src/hooks/useSendLocation.js`.

- The browser always shows its own "Allow location?" prompt. A page can't skip it. If the finder refuses, nothing is sent and the page works as normal.
- It is sent once per page visit. A failed send is silent (it's a background call, so it doesn't interrupt the finder with a popup).
- Coordinates are rounded to 2 decimals (about 1 km, `LOCATION_DECIMALS` in the hook), so only an approximate place leaves the device. Raise it if you need precision, and say so in your privacy text.
- On a tag page the same position is also saved as the scan's place ("Near 28.61, 77.21 (approx.)") that the owner sees.

## Chat (finder ⇄ owner)

Chat runs on our own API: **no Socket.IO, no third-party service**. After a finder sends their first note, both sides chat in-app (`ChatPanel`). The finder stays anonymous.

**How it works** (`src/chat/apiTransport.js`): the browser calls `GET /api/chats/:code` to read the conversation and `POST /api/chats/:code/messages` to send. To keep server load low it polls only as often as needed:

| Situation | Behaviour |
|---|---|
| Nothing new arrives | Slows down: 3 s, 4.5 s, 6.8 s … up to 30 s |
| A new message arrives, or you send one | Back to 3 s |
| The tab is hidden | Stops completely |
| You return to the tab | Checks once right away |
| The API fails | Waits longer (doubling, up to 30 s); the status bar shows "Reconnecting…" |

**APIs**

| API | Who | Notes |
|---|---|---|
| `GET /api/chats/:code?finderId=…` | finder | Only that finder's own thread. |
| `GET /api/chats/:code` + `x-user-id` | owner | Every thread. Header must match the tag's owner, else 403. Finder ids are replaced by a one-way thread id. |
| `POST /api/chats/:code/messages` | both | Body `{ from, finderId \| to, name, text }`. Owner replies need `x-user-id` and a valid `to` thread. Returns 201. |

**Keeping the data safe** (the mock enforces these; your backend must too):
- The **server** sets `id`, `at` and `from`. Never trust the browser for them.
- Text is trimmed, control characters stripped, 1 to 1000 characters. Names max 40. Messages render as plain text, so HTML can't run.
- A finder can only read their own thread. The owner never receives the finder's id or contact details.
- Only the tag's owner can read all threads or reply, and only into an existing thread.
- Identify the owner from a real session or token, not `x-user-id` (the Java backend in `../backend` does this), and add rate limiting.
- Make `GET /api/chats/:code` cheap: support `?after=<last message id or time>` so it returns only new messages, and an `ETag` so an unchanged thread answers `304` with no body.

Suggested table: `chat_messages(id, tag_code, finder_id, sender, name, text, created_at)`, indexed on `(tag_code, finder_id, created_at)`.

**Testing in the mock**
- Messages are kept in `localStorage`, so two tabs can talk: the finder on `/scanFoundQr/RV-000000001`, and the owner logged in as Priya on that tag's page.
- **Scripted owner replies:** after a finder writes, the mock adds a reply from `src/__mock__/chatReplies.json` about 1.5 seconds later, in order, so one person can test alone. It is skipped if a real owner answered in the last 30 seconds. Delete that block in the `POST` handler when you have a real backend.

---

## Errors and the error popup

Every failure is shown in one attractive popup, and each error code maps straight to its message in one file: **`src/constants/error.json`**.

```json
"INVALID_PASSWORD": "That password isn't right. Check it and try again."
```

**Codes in the file:** `GENERIC_ERROR` (Something went wrong), `NETWORK_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_CREDENTIALS`, `INVALID_PASSWORD`, `INVALID_USERNAME`, `INVALID_NAME`, `INVALID_EMAIL`, `INVALID_MOBILE`, `WEAK_PASSWORD`, `PASSWORD_TOO_LONG`, `INVALID_REQUEST`, `TOO_MANY_REQUESTS`, `EMAIL_EXISTS`, `MOBILE_EXISTS`, `LOGOUT_FAILED`, `TAG_NOT_FOUND`, `TAG_ALREADY_LINKED`, `CAMERA_UNAVAILABLE`, `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG`, `INVALID_FINDER`, `INVALID_SENDER`, `UNKNOWN_THREAD`. To change a message, edit the JSON. To add an error, add an entry and use its code.

**How an error travels**
1. The API answers with an error status and `{ "code": "INVALID_PASSWORD" }`. If it sends no code, the HTTP status picks one (401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, anything else `GENERIC_ERROR`).
2. `invokeAPI.js` throws it as an `ApiError` (`src/services/errors.js`) with `.code` and `.status`. If the request never reaches the server (offline, blocked in DevTools), the code is `NETWORK_ERROR`. So "can't reach the server" is never shown as "wrong password".
3. The page's `catch` block calls `showError(err)`. `showError` accepts a caught error or just a code: `showError('TAG_ALREADY_LINKED')`. Pass `{ onRetry }` to add a **Try again** button.
4. `ErrorDialog.js` shows the popup: a warning icon, "Oops!" and the message (the code is never shown to the user). Escape, the backdrop or **Close** dismisses it.

**Where the popup appears:** login, sign-up, log out, loading tags, activating and editing a tag, the Activate lookup (tag already in use), the finder page, the camera, and failed chat sends. Chat **polling** failures only change the "Reconnecting…" status, because a popup every few seconds would be noise.

**What stays inline:** checks done in the browser before any request (invalid email format, 10-digit mobile, short password, wrong-length tag code) show next to the field, so the user fixes it straight away. Anything the **API** rejects goes to the popup.

**Add a handler:** in a page, `try { await someApi(); } catch (err) { showError(err, { onRetry: retry }); }`. In the mock, return `fail('MY_CODE', 400)` from `handlers.js`.

---

## The mock API

**How it works.** `src/index.js` starts a service worker (`public/mockServiceWorker.js`, generated by MSW, don't edit it) before React renders. The worker catches every `fetch` to `/api/...` and hands it to a handler in `src/mocks/handlers.js`. The handler returns JSON from `src/__mock__/*.json`. The request never leaves the browser; in DevTools → Network it shows as served by the service worker.

**All APIs**

| API | Returns |
|---|---|
| `POST /api/login` | `{ user }`; 400 `INVALID_USERNAME` (bad email or mobile); 401 `INVALID_PASSWORD` (empty password) |
| `POST /api/signup` | 201 `{ user }`; 400 `INVALID_NAME` / `INVALID_EMAIL` / `INVALID_MOBILE` / `WEAK_PASSWORD`; 409 `EMAIL_EXISTS` / `MOBILE_EXISTS` |
| `POST /api/logout` | `{ message }` |
| `GET /api/tags` | `{ tags }` (every tag) |
| `GET /api/tags/:code` | `{ tag }`, or 404 `TAG_NOT_FOUND` for a malformed code |
| `POST /api/tags/generate` | Admin. Body `{ size, count }` -> 201 `{ tags }` (the next codes in the sequence, unassigned). 400 `INVALID_REQUEST` for a bad size or count. |
| `POST /api/tags/activate` | `{ tag }` (becomes active and owned by the user); 409 `TAG_ALREADY_LINKED` |
| `POST /api/tags/:code/update` | Body `{ item: { name, category, note } }` + `x-user-id`. Returns `{ tag }`. 400 `INVALID_ITEM_NAME`; 403 `FORBIDDEN` (not the owner); 404 `TAG_NOT_FOUND`; 409 `TAG_NOT_ACTIVE`. The server cleans the values (unknown category becomes Other). |
| `POST /api/tags/:code/events` | Saves a scan or message event on the tag |
| `GET /api/found/:code` | The tag for the public finder page, any valid code |
| `POST /api/sendlocation` | Body `{ code \| null, lat, lng }` -> 201. 400 `INVALID_LOCATION` for impossible coordinates or a malformed code. Sent when a finder page opens. |
| `GET`/`POST /api/chats/...` | See [Chat](#chat-finder--owner) |

**The mock "database".** Tags live in memory in `handlers.js`, so activate, update and events survive the re-fetch that My tags does on every visit. A page reload resets them to `src/__mock__/tags.json`. Chat messages live in `localStorage`.

**Add a new API (3 steps)**
1. Put the response in `src/__mock__/thing.json`.
2. Add a handler in `src/mocks/handlers.js`, e.g. `http.get('/api/thing', () => HttpResponse.json(thing))`.
3. Add the endpoint to `src/services/apiConfig.js` and a function to `src/services/apiCalls.js`.

**Calling it from the app** (`src/services/`)
- `invokeAPI.js`: one small `fetch` wrapper. It sends JSON, throws an `Error` (with `.status`) for any non-2xx answer, and returns the parsed JSON. The caller decides what to show.
- `apiConfig.js`: the base URL and the `endpoints` list.
- `apiCalls.js`: one function per API (`loginApi`, `signupApi`, `getTagsApi`, `activateTagApi`, …). Pages and context call these, never `mock.js`.

**Moving to a real backend.** Set `VITE_API_URL=https://your-api` and `VITE_USE_MOCKS=false`. If a real response has a different shape, adjust the matching function in `AppContext.js`. Keep the rules listed under Chat on the server.

---

## Folder structure

```
reunivo-web/
├── index.html               page shell Vite serves; React mounts into <div id="root">
├── vite.config.js           build + test settings (lets .js files contain JSX)
├── public/
│   └── mockServiceWorker.js generated by MSW (don't edit)
└── src/
    ├── index.js             entry: starts the mock worker (dev), then renders <App />
    ├── App.js               root component: providers + router
    ├── __mock__/            JSON the mock API returns (tags, login, signup, logout, chat replies)
    ├── mocks/
    │   ├── handlers.js      the mock API: one handler per endpoint, and the mock database
    │   ├── browser.js       worker for the browser
    │   └── node.js          same handlers for the tests
    ├── services/
    │   ├── invokeAPI.js     the fetch wrapper (throws ApiError with a code)
    │   ├── errors.js        ApiError + turns any error into an entry of error.json
    │   ├── apiConfig.js     base URL + endpoint paths
    │   └── apiCalls.js      one function per API
    ├── chat/
    │   ├── apiTransport.js  the chat polling (no sockets)
    │   ├── chatClient.js    chat API for the UI + the finder's private id
    │   └── useChat.js       React hook
    ├── routes/
    │   ├── index.js         every route, in one list
    │   ├── ProtectedRoute.js  login / role guard
    │   └── QrRedirect.js    /?qrId=… redirect
    ├── pages/               one file per page (Home, Login, SignUp, ScanQR, …)
    ├── components/
    │   ├── common/          reusable UI: Button, Card, Field, CodeField, QrScanner, ChatPanel, …
    │   └── layout/Layout.js header, nav, footer, logout pop-up
    ├── context/AppContext.js  app state: user, tags, and the actions (they call the API)
    ├── hooks/useAuth.js
    ├── constants/
    │   ├── routes.js        every URL path, in one place
    │   └── error.json       every error code mapped to its message
    ├── data/mock.js           demo users, categories, tag sizes
    ├── utils/
    │   ├── qr.js            tag id rules, scan-link parsing, next ids
    │   └── validators.js    email and mobile rules
    ├── styles/global.css    all styles; colours and fonts are variables at the top
    └── test/                test helpers
```

## How to add things

- **A new page:** create `src/pages/MyPage.js`, add its path to `src/constants/routes.js`, then add one line to `src/routes/index.js`. Wrap it in `ProtectedRoute` if it needs login.
- **A new shared component:** create it in `src/components/common/` and export it from `index.js` there.
- **A new API:** see "Add a new API" above.
- **Change colours or fonts:** edit the variables at the top of `src/styles/global.css`.
- **Change what a validation accepts:** edit `src/utils/validators.js` or `src/utils/qr.js`. The forms and the mock API both use them.

## Tests

`npm test` runs 118 tests with Vitest and Testing Library. The mock API is on in tests too (`src/setupTests.js`), and its database resets after each test.
- **Routes and guards:** every route renders, redirects work, scan links open the right tag.
- **Flows:** login (email, mobile, errors), sign-up (valid, every invalid field, duplicate email and mobile), logout, activate a tag, My tags re-fetching, edit a tag (reuse it for another item), finder lookup (typing and camera fallback), generate a batch.
- **Errors:** wrong password, server down, blocked request (`NETWORK_ERROR`), unexpected 500, failed logout and retry, the error catalogue, status-to-code mapping, all shown through the popup.
- **Chat:** the finder writes and gets a scripted reply; the API rules (who can read what, who can reply, text checks, ignored forged fields).
- **Helpers:** tag ids, scan-link parsing, email and mobile validators.

## Not built yet

- **The mock has no real backend or database.** It resets on reload (chat messages stay in the browser's `localStorage`). The Java backend in `../backend` is the real one, which stores data in PostgreSQL (Supabase), or in memory when run with the `local` profile.
- **The mock doesn't check logins.** (The Java backend does.) The mock accepts any valid email or mobile with any password, and always returns Priya. The Admin demo button therefore also logs in as Priya. To test the admin pages, set `"role": "admin"` in `src/__mock__/login.json`.
- **The mock has no real auth or sessions.** `x-user-id` on chat, update and generate calls is a stand-in the mock uses (the Java backend ignores it and uses a session cookie). There is no password reset, OTP or email/mobile verification.
- **Errors from the server must carry a `code`.** Without one, only the HTTP status decides the message.
- **No real notifications** (SMS / email / push). A finder's message shows up in the owner's activity list.
- **Location** is only requested when the finder ticks the box. The mock stores "Shared by finder", not coordinates.
- **Chat uses polling**, which costs a request every few seconds while a chat is open. For real-time with no repeated asking, Server-Sent Events are an option.
