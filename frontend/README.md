# Reunivo — web app (frontend)

The React app for owners, finders and admins. **The full guide (features, architecture, API, deployment) is
[docs/README.md](../docs/README.md).**

```bash
npm install
npm run dev        # http://localhost:5173 with the mock API (every call answers; demo data)
npm run dev:api    # same, but /api goes to the real backend on http://localhost:8080
npm test           # 161 tests (vitest + Testing Library + msw)
npm run build      # production build in dist/ (no mock code)
```

Demo logins (mock API and the backend's local profile): `priya@demo.com` / `demo123` (owner),
`admin@reunivo.app` / `admin123` (super admin).

Where things are: pages in `src/pages`, features in `src/features`, shared UI in `src/components`, API calls in
`src/services/apiCalls.js`, every text in `src/i18n/reunivo.json`, the mock API in `src/mocks`.
