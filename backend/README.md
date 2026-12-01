# Reunivo backend

The Java API for Reunivo (QR lost & found tags).
**Spring Boot 3 · Java 17 · Maven · PostgreSQL on Supabase.**

The code is written to be read: small classes, plain SQL, comments in plain English.

---

## 1. Run it

You need **Java 17+** and **Maven 3.9+** (`brew install maven` on a Mac).

```bash
cd backend

# Try it on your laptop. Uses a throw-away in-memory database with demo data. No Supabase needed.
mvn spring-boot:run -Dspring-boot.run.profiles=local

# Run the tests (they use the same in-memory database)
mvn test

# Build the jar for a server
mvn package          # creates target/reunivo-backend-0.1.0.jar
```

The API is then at http://localhost:8080 (try http://localhost:8080/api/health).

**With the website** (two terminals):

```bash
cd backend  && mvn spring-boot:run -Dspring-boot.run.profiles=local
cd frontend && npm install && npm run dev:api
```

`npm run dev:api` turns the website's built-in mock off and forwards every `/api/...` call to `localhost:8080`.

**Demo logins** (the `local` profile creates them): `priya@demo.com` / `demo123`, `rahul@demo.com` / `demo123`, admin `admin@reunivo.app` / `admin123`.

**Run against Supabase:** set `DB_URL`, `DB_USER`, `DB_PASSWORD` and start without the `local` profile. The step-by-step setup is a separate guide (see section 7).

---

## 2. The big picture

```
Browser (the website)
   │   JSON over HTTP, plus a session cookie
   ▼
Controller      reads the request, calls a service, returns JSON          (no rules, no SQL)
   ▼
Service         the rules: who may do what, what is valid                (no SQL)
   ▼
Repository      the SQL: reads and writes the tables                     (no rules)
   ▼
Database        PostgreSQL on Supabase  (H2 in memory when running "local")
```

Each layer has one job. If you want to change a rule, you only look in a Service. If you want to change a query, only in a Repository.

### Follow one request: "link a tag to my account"

`POST /api/tags/activate` with `{ "code": "RV-000000005", "item": { "name": "House keys", ... } }`

1. **`TagController.activate`** gets the JSON. It asks `AuthService.require` who is logged in (401 if nobody). Then it calls the service.
2. **`TagService.activate`** checks the rules: the user must be a normal user (not admin), the item needs a name (cleaned and shortened), the tag must exist.
3. **`TagRepository.activate`** runs one SQL statement:
   `UPDATE tags SET status = 'active', owner_id = ?, ... WHERE code = ? AND status = 'unassigned'`
   If two people press the button at the same moment, the database lets only one UPDATE change the row. The other gets "0 rows changed", and the service answers `TAG_ALREADY_LINKED`.
4. The service reads the tag back and the controller returns `{ "tag": { ... } }`.

If anything throws an `ApiException`, **`GlobalExceptionHandler`** turns it into `{ "code": "..." }` with the right HTTP status. The website shows the message for that code.

---

## 3. Project layout

```
backend/
├── pom.xml                              the libraries we use
└── src/
    ├── main/
    │   ├── resources/
    │   │   ├── application.yml          settings for the real run (Supabase)
    │   │   ├── application-local.yml    settings for the laptop run (H2 + demo data)
    │   │   └── db/migration/
    │   │       ├── common/V1__create_tables.sql                the tables
    │   │       └── postgresql/V2__enable_row_level_security.sql    Supabase only
    │   └── java/com/reunivo/
    │       ├── ReunivoApplication.java  starts the app
    │       ├── config/                  AppProperties (the rv: settings), WebConfig (CORS, password hasher)
    │       ├── common/                  shared helpers (see below)
    │       ├── user/                    User, UserRepository
    │       ├── auth/                    AuthController, AuthService (login, sign up, sessions)
    │       ├── tag/                     Tag, TagRepository, TagService, TagController, FoundController
    │       ├── chat/                    ChatMessage, ChatRepository, ChatService, ChatController, ThreadIds
    │       ├── location/                LocationRecord, LocationRepository, LocationController
    │       └── seed/                    DemoDataSeeder (demo data for the local run)
    └── test/java/com/reunivo/           ApiFlowTest (every endpoint), tag/TagRepositoryTest (the SQL), common/CommonTest
```

**`common/`**
- `ErrorCode`: every error the API can answer with, and its HTTP status.
- `ApiException`: throw it anywhere to stop and return an error.
- `GlobalExceptionHandler`: the one place that turns errors into `{ "code": "..." }`.
- `Validators`: the rules for emails, mobiles, tag codes, and for cleaning text.
- `RateLimiter`: stops too many tries (login guessing, chat flooding).
- `Db`: converts times between Java and the database.

**Records.** `User`, `Tag`, `ChatMessage`... are Java `record`s: small read-only data holders. To change data we run SQL and load it again.

---

## 4. The API

Every error answers `{ "code": "SOME_CODE" }`. The website turns each code into a message (`frontend/src/constants/error.json`), so no wording lives here. "Logged in" means the session cookie `RVSESSION`.

| Endpoint | Who | Body → answer |
|---|---|---|
| `POST /api/login` | anyone | `{ email or mobile, password }` → `{ user }` + session cookie |
| `POST /api/signup` | anyone | `{ name, email, mobile, password }` → 201 `{ user }`, logged in |
| `POST /api/logout` | anyone | → `{ message }`; ends the session |
| `GET /api/me` | logged in | → `{ user }` |
| `GET /api/health` | anyone | → `{ status: "ok" }` |
| `GET /api/tags` | anyone | → `{ tags }`. Admin: all. User: their own. Visitor: none |
| `POST /api/tags/generate` | admin | `{ size: small or large, count: 1 to 48 }` → 201 `{ tags }` (the next codes, unassigned) |
| `GET /api/tags/{code}` | logged in | → `{ tag }`. Owner or admin: everything. Others: only code, size, status |
| `POST /api/tags/activate` | user | `{ code, item: { name, category, note } }` → `{ tag }` (the owner is always you) |
| `POST /api/tags/{code}/update` | the owner | `{ item }` → `{ tag }` (reuse the tag for another item) |
| `POST /api/tags/{code}/events` | anyone | `{ event: { type: scan or message, place, finder, text } }` → `{ ok }` |
| `GET /api/found/{code}` | anyone | → `{ tag }` for the public finder page: item and note only |
| `GET /api/chats/{code}?finderId=...` | a finder | → `{ messages }`: only that finder's own conversation |
| `GET /api/chats/{code}` | the owner | → `{ messages }`: every conversation, with thread ids |
| `POST /api/chats/{code}/messages` | finder or owner | `{ from, finderId or to, name, text }` → 201 `{ message }` |
| `POST /api/sendlocation` | anyone | `{ code or null, lat, lng }` → 201 `{ ok }`; stored rounded to 2 decimals |

A tag looks like `{ code, size, status, ownerId, batch, activatedAt, item: { name, category, note }, events: [ { type, at, place, finder?, text? } ] }`.
A user looks like `{ id, name, email, mobile, role }`, where `role` is `"user"` or `"admin"`.

**Error codes:** `INVALID_REQUEST` (400, also broken JSON), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `TOO_MANY_REQUESTS` (429), `INVALID_CREDENTIALS` (401, wrong password or no such account: the same answer for both), `INVALID_PASSWORD` (401, nothing typed), `INVALID_USERNAME` (400, not a valid email or mobile), `INVALID_NAME`, `INVALID_EMAIL`, `INVALID_MOBILE`, `WEAK_PASSWORD`, `PASSWORD_TOO_LONG` (400), `EMAIL_EXISTS`, `MOBILE_EXISTS` (409), `TAG_NOT_FOUND` (404), `TAG_NOT_ACTIVE`, `TAG_ALREADY_LINKED` (409), `INVALID_ITEM_NAME` (400), `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG`, `INVALID_FINDER`, `INVALID_SENDER`, `UNKNOWN_THREAD`, `INVALID_LOCATION` (400), `GENERIC_ERROR` (500).

**Rules.** Tag ids are `RV-` + 9 digits. Mobile numbers are exactly 10 digits. Emails need `name@domain.tld`. Item name up to 60 characters, note up to 500, chat message up to 1000. An unknown category becomes "Other". Text from the browser has control characters removed and is trimmed.

---

## 5. How login and sessions work

1. `POST /api/login` checks the password with BCrypt. On success the server stores the user id in the HTTP session and sends the browser a cookie `RVSESSION`.
2. The cookie is `HttpOnly` (JavaScript can't read it) and `SameSite=Lax` (not sent on cross-site POSTs). It holds a random session id, nothing else.
3. On every later call, `AuthService.current(request)` looks up the user from the session. **That is the only way identity is decided.** A header like `x-user-id` is ignored (the website's mock uses it, the real server never trusts it).
4. A new session id is issued at every login (this prevents "session fixation").

Wrong password and unknown account give the same `INVALID_CREDENTIALS` answer, and the password is checked against a dummy hash when the account is missing, so both take about the same time. Nobody can use the login to find out which emails are registered.

---

## 6. Security checklist

- Passwords are stored only as BCrypt hashes, and never sent out.
- Who may do what is checked **on the server** for every call. The browser's checks are only for convenience.
- All SQL uses `?` placeholders, so visitor text can never become SQL (no SQL injection).
- A finder's private id never reaches the owner. The owner sees a one-way **thread id** (an HMAC of the finder id with a server secret, saved next to the message).
- The public finder page hides the history, the batch and the owner id. Locations are rounded to about 1 km by the server itself.
- The server sets message ids and times, so a forged `id` or `at` is ignored.
- Unexpected errors are logged on the server, and the browser only gets `GENERIC_ERROR`.
- Limits (in memory, per server): 10 login attempts per account per 15 minutes, 30 chat messages per person per minute, 60 public events or locations per visitor address per minute. Over the limit gives 429.
- Supabase: Row Level Security is switched on for every table (migration `V2`), so Supabase's own public REST API can read nothing. Only this server, with the database password, can.

**Before going live:** serve over HTTPS and set `server.servlet.session.cookie.secure: true`; set `RV_THREAD_SECRET` to a long random value; set `RV_ALLOWED_ORIGINS`; keep `rv.seed-demo-data: false`. If you run more than one server, move sessions (Spring Session JDBC) and the rate limiter (Redis) out of memory.

---

## 7. The database (Supabase)

Supabase is a hosted **PostgreSQL** database. We only use it as a normal Postgres. We don't use Supabase's own login, storage or REST API.

**Tables** (`db/migration/common/V1__create_tables.sql`):

| Table | What it holds |
|---|---|
| `users` | accounts: name, email, mobile, BCrypt hash, role |
| `tags` | the printed tags: code, size, status, owner, batch, and the item (name, category, note) |
| `tag_events` | scans and first messages shown in the owner's activity |
| `tag_counter` | one row that hands out tag numbers (RV-000000001, 2, 3...) safely |
| `chat_messages` | chat, with the finder's private id and the safe thread id |
| `finder_locations` | approximate finder positions |

**Migrations (Flyway).** The SQL files in `db/migration` create the tables. Flyway runs each file once at start-up and remembers it in the table `flyway_schema_history`. **Never edit a file that has already run.** To change the database later, add a new file such as `V3__add_something.sql`. The `postgresql` folder holds files that only run on Supabase (the security switch); the `common` folder runs everywhere.

**Settings** (`application.yml`, filled from environment variables):

| Variable | Meaning |
|---|---|
| `DB_URL` | the JDBC address of your Supabase database (`jdbc:postgresql://...`) |
| `DB_USER` | the database user |
| `DB_PASSWORD` | the database password |
| `RV_THREAD_SECRET` | long random text for thread ids |
| `RV_ALLOWED_ORIGINS` | websites allowed to call the API directly (optional) |

**Why a counter table for tag numbers?** `reserveCodes` adds to one row inside a transaction. A transaction locks that row until it finishes, so two admins printing at once can never get the same numbers. It is plain SQL that works on every database.

**Why `UPDATE ... WHERE status = 'unassigned'` for linking?** One statement, decided by the database, so two people can't both link the same tag. `TagRepositoryTest` proves it with eight threads racing.

*The step-by-step guide to create the Supabase project and connect this backend comes next. It will be added here.*
