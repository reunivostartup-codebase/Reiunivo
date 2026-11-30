-- Suggested schema (PostgreSQL). Not run by the app: use it as a starting point when you connect your database.
-- It matches what the repositories store: users, tags with their events, chat messages, and finder locations.

CREATE TABLE users (
    id             TEXT PRIMARY KEY,
    name           TEXT        NOT NULL,
    email          TEXT        NOT NULL UNIQUE,          -- always stored lower-case
    mobile         CHAR(10)    NOT NULL UNIQUE,          -- 10 digits
    password_hash  TEXT        NOT NULL,                 -- BCrypt, never the password
    role           TEXT        NOT NULL CHECK (role IN ('USER', 'ADMIN')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tag codes are RV- plus 9 digits. Let the database hand out the numbers so two admins can't clash.
CREATE SEQUENCE tag_code_seq START 1;

CREATE TABLE tags (
    code          CHAR(12) PRIMARY KEY CHECK (code ~ '^RV-[0-9]{9}$'),
    size          TEXT        NOT NULL CHECK (size IN ('small', 'large')),
    status        TEXT        NOT NULL CHECK (status IN ('unassigned', 'active')),
    owner_id      TEXT REFERENCES users (id),
    batch         TEXT,
    activated_at  TIMESTAMPTZ,
    item_name     TEXT,
    item_category TEXT,
    item_note     TEXT,
    version       BIGINT      NOT NULL DEFAULT 0,        -- optimistic lock: stops two people activating the same tag
    CHECK ((status = 'active') = (owner_id IS NOT NULL AND item_name IS NOT NULL))
);
CREATE INDEX tags_owner_idx ON tags (owner_id);

-- A scan or a first message from a finder. Newest first when shown.
CREATE TABLE tag_events (
    id         BIGSERIAL PRIMARY KEY,
    tag_code   CHAR(12)    NOT NULL REFERENCES tags (code),
    type       TEXT        NOT NULL CHECK (type IN ('scan', 'message')),
    place      TEXT,
    finder     TEXT,
    text       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tag_events_tag_idx ON tag_events (tag_code, created_at DESC);

-- finder_id is the finder's private random id. Never send it to the owner (the API gives the owner a thread id).
CREATE TABLE chat_messages (
    id         UUID PRIMARY KEY,
    tag_code   CHAR(12)    NOT NULL REFERENCES tags (code),
    finder_id  TEXT        NOT NULL,
    sender     TEXT        NOT NULL CHECK (sender IN ('finder', 'owner')),
    name       TEXT        NOT NULL DEFAULT '',
    text       TEXT        NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_thread_idx ON chat_messages (tag_code, finder_id, created_at);

-- Approximate finder positions (rounded to 2 decimals by the API). tag_code is null on the lookup page.
CREATE TABLE finder_locations (
    id         UUID PRIMARY KEY,
    tag_code   CHAR(12),
    lat        DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng        DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
    created_at TIMESTAMPTZ      NOT NULL DEFAULT now()
);
CREATE INDEX finder_locations_tag_idx ON finder_locations (tag_code, created_at DESC);
