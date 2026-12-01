-- Only runs on PostgreSQL (Supabase), not on the local H2 database.
--
-- Supabase puts every table in the "public" schema on the internet through its own REST API.
-- Switching on Row Level Security with no policies means that API (and anyone holding the public "anon" key)
-- can read and write NOTHING in these tables.
-- This server connects with the database owner role, which is not affected, so it still works normally.

ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_counter       ENABLE ROW LEVEL SECURITY;
ALTER TABLE tags              ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE finder_locations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE flyway_schema_history ENABLE ROW LEVEL SECURITY;
