# Reunivo — web app prototype

The clickable prototype of the Reunivo website: QR lost & found tags.
It's a React app with React Router. **There's no backend yet.** All data comes from plain JavaScript objects in `src/data/mock.js`, and changes you make while clicking around reset when you reload.

## Run it

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site locally. Saving a file updates the page instantly. |
| `npm test` | Runs all automated tests once (34 tests). |
| `npm run test:watch` | Re-runs the tests every time you save. |
| `npm run build` | Makes the production version in `dist/`. |

### Demo accounts

| Who | Email | Password |
|---|---|---|
| User (Priya) | `priya@demo.com` | `demo123` |
| Admin | `admin@reunivo.app` | `admin123` |

The login page has one-tap buttons for both.

### Demo tag codes

| Code | State |
|---|---|
| `RV-7K2M9Q` | Priya's house keys. Has a finder's message. |
| `RV-4HT8WE` | Priya's backpack |
| `RV-P3LX6D` | Priya's dog Bruno |
| `RV-9QZ2NB` | Rahul's suitcase (another user) |
| `RV-DEMO01`, `RV-DEMO02`, `RV-DEMO03` | Not activated yet. Use these on "Activate a tag". |

---

## Chat (finder ⇄ owner)
After a finder sends their first note, both sides chat in-app (`src/components/common/ChatPanel.js`). The finder stays anonymous.

- **Live mode:** `npm run dev:all` starts the Socket.IO server (`server/index.js`, port 3001) and the site together. Or run `npm run server` in a second terminal.
- **Demo mode:** if the server isn't running, chat falls back automatically to a browser-only demo. Messages sync across tabs, so open the finder page (`/scanFoundQr/RV-7K2M9Q`) in one tab and the owner's tag (log in as `priya@demo.com`) in another. With no owner tab open, a scripted owner replies. Force it with `VITE_CHAT_MODE=demo`.
- The server keeps messages in memory only, and the owner role isn't authenticated yet (prototype limit).

## Pages (routes)

These follow the flow diagram: anonymous finders, registered users, and the admin team.

| Route | Who | What it does |
|---|---|---|
| `/` | Everyone | Home, with two paths: **"I found something"** and **"I have Reunivo tags"**. |
| `/scanFoundQr` | Anyone, no login | Finder enters a code (if the QR is damaged). |
| `/scanFoundQr/:code` | Anyone, no login | **The page a QR opens.** Shows the item and the owner's note, records a scan, and lets the finder message the owner privately (with an optional location). |
| `/login` | Everyone | Log in. Users go to their tags, admins go to Generate QRs. After logging in, you return to the page you were trying to open. |
| `/scanQR` | Users | **Activate a tag** in 3 steps: scan or type the code → describe the item → "Registration successful". |
| `/allQRsListed` | Users | **My tags**: every item linked to the user, with search, and a "Scanned" badge when a finder has scanned it. |
| `/allQRsListed/:code` | Users | One tag: its printable QR, item details, the scan and message history, and **De-link tag** (with a confirmation pop-up). A de-linked code can be activated again on `/scanQR`. |
| `/generateQR` | Admin | Generate a batch of Small or Large tags (up to 48), see them as a printable sheet, **Print sheet**, and view the full tag inventory. |
| anything else | Everyone | A friendly "page not found". |

**Access rules**
- Logged out and opening a user or admin page → sent to `/login`, then back to that page after logging in.
- A user opening `/generateQR`, or an admin opening a user page → sent to their own home page.
- A user can't open another user's tag; they're sent back to My tags.
- **Log out** always asks first ("Log out of Reunivo?"), then goes to Home.

---

## Folder structure

```
reunivo-web/
├── index.html               the page shell Vite serves; React mounts into <div id="root">
├── vite.config.js           build + test settings (lets .js files contain JSX)
├── public/                  static files (favicon)
└── src/
    ├── index.js             entry point: renders <App /> into the page
    ├── App.js               root component: providers + router
    ├── routes/
    │   ├── index.js         every route, in one list
    │   └── ProtectedRoute.js  login / role guard
    ├── pages/               one file per page (Home, Login, ScanQR, …)
    ├── components/
    │   ├── common/          reusable UI: Button, Card, Field, Modal, QrTag, Badge, …
    │   │   └── index.js     import them all from one place
    │   └── layout/
    │       └── Layout.js    header, nav, footer, logout pop-up
    ├── context/
    │   └── AppContext.js    app state: logged-in user, tags, and actions
    ├── hooks/
    │   └── useAuth.js       login state for components
    ├── constants/
    │   └── routes.js        every URL path, in one place
    ├── data/
    │   └── mock.js          mock users, tags, categories (edit this to change the demo data)
    ├── utils/
    │   └── qr.js            code formatting, new codes, dates
    ├── styles/
    │   └── global.css       all styles; colours and fonts are variables at the top
    └── test/                test helpers
```

**About `index.html`:** Vite needs one HTML file as the shell. It only holds `<div id="root">` and loads `src/index.js`. Everything you see is rendered by React from `App.js`.

**About `.js` files:** components use the `.js` extension even though they contain JSX. `vite.config.js` is set up to allow that. New components should also be `.js`.

## How to add things

- **A new page:** create `src/pages/MyPage.js`, add its path to `src/constants/routes.js`, then add one line to `src/routes/index.js`. Wrap it in `ProtectedRoute` if it needs login.
- **A new shared component:** create it in `src/components/common/` and export it from `src/components/common/index.js`.
- **Change the demo data:** edit `src/data/mock.js`.
- **Change colours or fonts:** edit the variables at the top of `src/styles/global.css`.
- **Connect a real backend later:** the actions in `src/context/AppContext.js` (`login`, `activate`, `delink`, `addEvent`, `generate`) are the only place that changes data. Replace their insides with API calls and the pages don't need to change.

## Tests

`npm test` runs 34 tests with Vitest and Testing Library:
- **Every route** renders, and the login / role guards redirect correctly.
- **The main flows:** wrong and correct login, returning to the requested page, the logout pop-up (cancel, Escape and confirm), activating a tag (unknown, already-linked and new codes), search, de-linking and re-activating, the finder sending a message, and generating a batch (including the 48 limit).
- **The helpers** that format and create tag codes.

## Not built yet (prototype limits)

- No real database or API. Data resets on reload, except staying logged in within the same browser tab.
- No real camera scanning. The scanner box is a visual placeholder; codes are typed in. In the real app the phone's camera opens the QR link directly.
- No sign-up page, real notifications (SMS / email / push), or live chat. A finder's message shows up in the owner's activity list.
- Location is only requested from the browser when the finder ticks the box. The demo stores "Shared by finder", not real coordinates.
