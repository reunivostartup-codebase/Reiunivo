-- Only runs on PostgreSQL (Neon, Supabase, ...), not on the local H2 database.
--
-- Some hosts (Supabase, for example) put every table in the "public" schema on the internet through their own REST API.
-- Switching on Row Level Security with no policies means that API (and anyone holding the public "anon" key)
-- can read and write NOTHING in these tables.
-- This server connects with the database owner role, which is not affected, so it still works normally.
-- On Neon it changes nothing today. It is kept so the tables stay private if you move to Supabase later.

ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_counter       ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags              ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE finder_locations  ENABLE ROW LEVEL SECURITY;

-- Flyway's own table (flyway_schema_history) is left alone on purpose. Flyway keeps it locked while a migration runs,
-- so changing it from inside a migration would make the migration wait for itself forever.
-- It only holds the list of migrations that ran, no user data.
