-- Only runs on PostgreSQL. Same reason as V2: keep the new table private from any host REST API.
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
