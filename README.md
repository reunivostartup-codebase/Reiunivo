# Reunivo

> **New here? Read the complete developer guide: [docs/README.md](docs/README.md)** (features, business rules,
> frontend, backend, API, data model, security, push notifications, i18n, testing, deployment). Hosting costs:
> [docs/reunivo-hosting-costs.html](docs/reunivo-hosting-costs.html).

QR lost & found tags. Two parts, each in its own folder with its own README, so you can split them into two repositories whenever you like (each folder is self-contained):

| Folder | What | Stack |
|---|---|---|
| [`frontend/`](frontend/README.md) | The website | React, Vite. Has a built-in mock API so it runs on its own. |
| [`backend/`](backend/README.md) | The API | Java 17, Spring Boot 3, Maven. PostgreSQL on Neon (an in-memory H2 database for running on your laptop). |

## Run everything

```bash
# terminal 1: the API on http://localhost:8080  (needs Java 17+ and Maven)
# the "local" profile uses a throw-away in-memory database with demo data. For Neon see backend/README.md.
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=local

# terminal 2: the website on http://localhost:5173, talking to the real API
cd frontend && npm install && npm run dev:api
```

Open http://localhost:5173 and log in with `priya@demo.com` / `demo123`.

Frontend only, with no backend (the mock API answers): `cd frontend && npm run dev`.

## How they connect

- The frontend calls `/api/...`. In `npm run dev:api`, Vite forwards those to `localhost:8080`, so the browser sees one address and the session cookie works.
- Every error is `{ "code": "..." }`. The frontend maps each code to a message under `errors` in `frontend/src/i18n/reunivo.json`. The backend's `ErrorCode` enum uses the same names. Add a new code in both.
- The frontend's mock API (`frontend/src/mocks/handlers.js`) and the Java backend implement the same contract. The backend's README has the full list.

## Splitting into two repositories

Each folder has its own `.gitignore`. To make `backend/` its own repo: `cp -R backend ../reunivo-backend && cd ../reunivo-backend && git init`. Do the same for `frontend/`. Nothing in one folder imports from the other.
