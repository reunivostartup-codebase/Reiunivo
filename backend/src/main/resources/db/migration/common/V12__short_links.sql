-- The short link printed under the QR, made with a free link shortener, e.g. "v.gd/k7m2q" (never more than 10
-- characters, stored without https://). It leads to <site>/s/<short_code>. Empty until the shortener has made it
-- (see ShortLinks); the QR itself never uses it, so scanning never depends on the shortener.
ALTER TABLE tags ADD COLUMN short_url VARCHAR(10);
CREATE UNIQUE INDEX tags_short_url_idx ON tags (short_url);
