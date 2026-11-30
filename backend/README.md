# Reunivo backend

The Java API for Reunivo (QR lost & found tags). Spring Boot 3, Java 17, Maven.
It implements every call the frontend makes. Data is kept **in memory for now**, behind repository interfaces, so you can connect your own database without touching the controllers or the rules.

## Run it

You need **Java 17+** and **Maven 3.9+** (`brew install maven` on a Mac).

```bash
cd backend
mvn spring-boot:run      # starts on http://localhost:8080
mvn test                 # runs the tests
mvn package              # builds target/reunivo-backend-0.1.0.jar  (java -jar ...)
```

**With the frontend:**

```bash
# terminal 1
cd backend && mvn spring-boot:run
# terminal 2
cd frontend && npm install && npm run dev:api
```

`npm run dev:api` turns the frontend's mock API off. Its Vite server forwards every `/api/...` call to `localhost:8080`, so the browser sees one address and the session cookie just works.

**Demo data** (loaded at start, turn off with `rv.seed-demo-data=false`):

| Who | Email | Mobile | Password |
|---|---|---|---|
| Priya (user) | `priya@demo.com` | `9876543210` | `demo123` |
| Rahul (user) | `rahul@demo.com` | `9876500001` | `demo123` |
| Admin | `admin@reunivo.app` | `9876500002` | `admin123` |

Tags `RV-000000001` to `RV-000000004` are linked to Priya and Rahul. `RV-000000005` to `RV-000000007` are unassigned, ready for "Activate a tag". Unlike the frontend mock, **the real server checks passwords** and only knows codes an admin has generated.

---

## API

Every error answers `{ "code": "SOME_CODE" }` with the matching HTTP status. The frontend turns each code into a message (`frontend/src/constants/error.json`), so no wording lives here. "Login" means a session cookie (`RVSESSION`, HttpOnly).

| Endpoint | Who | Body → answer |
|---|---|---|
| `POST /api/login` | anyone | `{ email \| mobile, password }` → `{ user }` + session cookie |
| `POST /api/signup` | anyone | `{ name, email, mobile, password }` → 201 `{ user }`, logged in |
| `POST /api/logout` | anyone | → `{ message }`; ends the session |
| `GET /api/me` | logged in | → `{ user }` |
| `GET /api/health` | anyone | → `{ status: "ok" }` |
| `GET /api/tags` | anyone | → `{ tags }`. Admin: all. User: their own. Visitor: `[]` |
| `POST /api/tags/generate` | admin | `{ size: small \| large, count: 1..48 }` → 201 `{ tags }` (next codes in the sequence, unassigned) |
| `GET /api/tags/{code}` | logged in | → `{ tag }`. Owner or admin: full. Others: only code, size, status |
| `POST /api/tags/activate` | user | `{ code, item: { name, category, note } }` → `{ tag }`. The owner is always the logged-in user |
| `POST /api/tags/{code}/update` | the tag's owner | `{ item }` → `{ tag }` (reuse a tag for another item) |
| `POST /api/tags/{code}/events` | anyone | `{ event: { type: scan \| message, place, finder, text } }` → `{ ok }`. Ignored for unknown or unlinked tags |
| `GET /api/found/{code}` | anyone | → `{ tag }` for the public finder page: item and note only. `ownerId` only for the owner |
| `GET /api/chats/{code}?finderId=…` | a finder | → `{ messages }`: only that finder's own thread |
| `GET /api/chats/{code}` | the tag's owner | → `{ messages }`: every thread, with thread ids instead of finder ids |
| `POST /api/chats/{code}/messages` | finder or owner | `{ from, finderId \| to, name, text }` → 201 `{ message }` |
| `POST /api/sendlocation` | anyone | `{ code \| null, lat, lng }` → 201 `{ ok }`. Stored rounded to 2 decimals |

A tag is `{ code, size, status, ownerId, batch, activatedAt, item: { name, category, note }, events: [{ type, at, place, finder?, text? }] }`.
A user is `{ id, name, email, mobile, role }` with `role` `"user"` or `"admin"`.

**Error codes:** `INVALID_REQUEST` (400, also broken JSON), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `TOO_MANY_REQUESTS` (429), `INVALID_CREDENTIALS` (401: wrong password or no such account, the same answer for both), `INVALID_PASSWORD` (401, nothing typed), `INVALID_USERNAME` (400, not a valid email or mobile), `INVALID_NAME`, `INVALID_EMAIL`, `INVALID_MOBILE`, `WEAK_PASSWORD`, `PASSWORD_TOO_LONG` (400), `EMAIL_EXISTS`, `MOBILE_EXISTS` (409), `TAG_NOT_FOUND` (404), `TAG_NOT_ACTIVE`, `TAG_ALREADY_LINKED` (409), `INVALID_ITEM_NAME` (400), `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG`, `INVALID_FINDER`, `INVALID_SENDER`, `UNKNOWN_THREAD`, `INVALID_LOCATION` (400), `GENERIC_ERROR` (500).

**Rules**
- Tag ids are `RV-` + 9 digits. Mobile numbers are exactly 10 digits. Emails need `name@domain.tld`.
- Item name up to 60 characters, note up to 500, chat message up to 1000. Unknown categories become "Other".
- Text from the browser has control characters removed and is trimmed. It is shown as plain text, so HTML in it can't run.

---

## How it is secured

- **Passwords** are stored as BCrypt hashes and never returned.
- **Sessions:** the browser gets an opaque, HttpOnly, SameSite=Lax cookie. A new session id is issued at every login (stops session fixation). Identity comes only from the session. **An `x-user-id` header is ignored** (the frontend mock uses it, the real server never trusts it).
- **Who may do what** is checked on the server for every call: owners can only change their own tags, only admins generate tags, only the owner of a tag reads its chat or replies.
- **Finder privacy:** a finder's private id never reaches the owner. The owner gets a one-way thread id (HMAC with a server secret). The public finder page hides the history, the batch and the owner id. Locations are rounded to about 1 km by the server itself.
- **No secrets in answers or logs:** unexpected errors are logged, and the client only gets `GENERIC_ERROR`. The `User` object never prints its hash.
- **Abuse limits** (in memory, per server): 10 login attempts per account per 15 minutes, 30 chat messages per person per minute, 60 public events or locations per IP per minute. Over the limit gives 429.
- **The server sets** message ids, timestamps and senders, so a forged `id` or `at` is ignored.
- **Before going live:** serve over HTTPS and set `server.servlet.session.cookie.secure=true`; set `RV_THREAD_SECRET` to a long random value; restrict `RV_ALLOWED_ORIGINS`; move sessions and rate limits out of memory if you run more than one server (for example Spring Session with your database or Redis).

**Login doesn't reveal which accounts exist:** an unknown email or mobile and a wrong password both answer `INVALID_CREDENTIALS`, and the password is checked against a dummy hash when the account is missing, so both take about the same time. Sign-up still says `EMAIL_EXISTS` / `MOBILE_EXISTS`, which is normal for a sign-up form; add your own limits or verification there if that matters.

---

## Project layout

```
backend/
├── pom.xml
├── docs/schema.sql                 suggested SQL tables for your database
└── src/
    ├── main/resources/application.yml   port, cookie, limits, demo data
    ├── main/java/com/reunivo/
    │   ├── ReunivoApplication.java
    │   ├── config/        AppProperties (the rv.* settings), WebConfig (CORS, BCrypt)
    │   ├── common/        ErrorCode, ApiException, GlobalExceptionHandler, Validators, RateLimiter
    │   ├── user/          User, UserRepository (+ in-memory)
    │   ├── auth/          AuthService (login, sign up, sessions), AuthController
    │   ├── tag/           Tag, TagRepository (+ in-memory), TagService (the rules), TagController, FoundController
    │   ├── chat/          ChatMessage, ChatRepository (+ in-memory), ThreadIds, ChatService, ChatController
    │   ├── location/      LocationRecord, LocationRepository (+ in-memory), LocationController
    │   └── seed/          DemoDataSeeder
    └── test/java/com/reunivo/   ApiFlowTest (every endpoint), common/CommonTest
```

Controllers only translate HTTP. The rules live in the `*Service` classes. Storage lives behind the `*Repository` interfaces. That split is what makes the database swap small.

---

## Connect your database

The four repository interfaces are the only code that touches storage: `UserRepository`, `TagRepository`, `ChatRepository`, `LocationRepository`. The in-memory classes carry `@Profile("!db")`, so a second set of classes marked `@Profile("db")` replaces them with no other change.

1. **Add dependencies** to `pom.xml`, for example `spring-boot-starter-data-jpa` and your driver (`org.postgresql:postgresql`).
2. **Create the tables.** `docs/schema.sql` is a PostgreSQL starting point. Use Flyway or Liquibase to run it.
3. **Write the four repository classes** with `@Repository @Profile("db")`, implementing the interfaces, backed by JPA entities or `JdbcTemplate`. Sketch for users:
   ```java
   @Repository @Profile("db")
   class JpaUserRepository implements UserRepository {
       private final UserJpa jpa;            // interface UserJpa extends JpaRepository<UserEntity, String> { ... }
       public Optional<User> findByEmail(String email) { return jpa.findByEmailIgnoreCase(email).map(UserEntity::toUser); }
       // findById, findByMobile, save: same idea, converting between UserEntity and the User record
   }
   ```
4. **Turn the demo data off and select the profile:**
   ```yaml
   spring:
     profiles.active: db
     datasource: { url: jdbc:postgresql://localhost:5432/reunivo, username: ..., password: ... }
   rv:
     seed-demo-data: false
   ```
   (`DemoDataSeeder` is already skipped under the `db` profile.) Create your first admin with an SQL insert, using a BCrypt hash.
5. **Tag codes:** `TagService.generate` finds the highest code and adds one. With several servers, use the database sequence (`tag_code_seq`) inside the same transaction. `activate` is `synchronized` in memory; with a database, use a transaction plus the `version` column (optimistic lock) so two people can't activate the same tag.
6. **Events:** in memory they live inside `Tag`. In SQL they are the `tag_events` table: load the newest 200 with the tag and insert new ones from `TagService.addEvent`.
7. **Sessions and rate limits** are in memory. For more than one server, add Spring Session (JDBC or Redis) and move `RateLimiter` to Redis or your gateway.

Your tests can reuse `ApiFlowTest`: it only uses HTTP, so it should pass against the database version too (set the `db` profile and a test database).
