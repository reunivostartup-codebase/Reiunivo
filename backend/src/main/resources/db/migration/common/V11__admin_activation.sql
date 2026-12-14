-- Brings back the admin "Activate" step from the Print Studio brief: a newly generated code is Inactive until an admin
-- activates it, and only then can a user claim it. Inactive is "status = 'unassigned' AND ready = FALSE"; the status
-- column's CHECK (V1) is left alone. Every code that already exists was claimable, so it stays claimable (DEFAULT TRUE).
ALTER TABLE tags ADD COLUMN ready BOOLEAN DEFAULT TRUE NOT NULL;
