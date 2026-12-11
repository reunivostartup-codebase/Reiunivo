-- Super-admin controls. Works on PostgreSQL and H2.
-- can_generate: whether an admin may generate QR codes. The super admin switches it on and off. Existing admins keep access.
ALTER TABLE users ADD COLUMN can_generate BOOLEAN DEFAULT TRUE NOT NULL;
-- created_by: the admin (users.id) who generated the code. Codes made before this change have none.
ALTER TABLE tags ADD COLUMN created_by VARCHAR(64);
CREATE INDEX tags_created_by_idx ON tags (created_by);
