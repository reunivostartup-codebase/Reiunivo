-- QR Print Studio: product sizes, short codes, admin activation and assignment, and studio settings.
-- Uses only SQL that works on PostgreSQL and H2. The old CHECK on tags.size and tags.status is left alone:
-- the product/size now lives in "product", and "ready = FALSE" marks a generated code an admin has not activated yet.

-- Product and size key, e.g. sticker-square-2.5, sticker-circle-1, bagtag-card, keychain-3.
ALTER TABLE tags ADD COLUMN product VARCHAR(30);
-- 7 characters printed as RV-XXXXXXX under the QR. The QR itself holds <site>/s/XXXXXXX.
ALTER TABLE tags ADD COLUMN short_code VARCHAR(7);
-- Existing tags were usable before this change, so they stay usable.
ALTER TABLE tags ADD COLUMN ready BOOLEAN DEFAULT TRUE NOT NULL;
-- What an admin assigned the code to before it ships, and for whom: admin_test or end_user.
ALTER TABLE tags ADD COLUMN assigned_item VARCHAR(60);
ALTER TABLE tags ADD COLUMN assign_context VARCHAR(12);
-- "Chargers and adapters" is longer than the old 20 characters.
ALTER TABLE tags ALTER COLUMN item_category SET DATA TYPE VARCHAR(40);
CREATE UNIQUE INDEX tags_short_code_idx ON tags (short_code);

-- Studio settings saved by admins as JSON: lostfound, design, print.
CREATE TABLE app_settings (
    name       VARCHAR(40)     PRIMARY KEY,
    value_json VARCHAR(600000) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
