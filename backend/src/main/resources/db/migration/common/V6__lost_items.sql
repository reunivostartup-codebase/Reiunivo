-- When the owner reported the item lost. NULL while the item is safe with them.
-- Set and cleared with POST /api/tags/{code}/lost. Works on PostgreSQL and H2.
ALTER TABLE tags ADD COLUMN lost_since TIMESTAMP WITH TIME ZONE;
