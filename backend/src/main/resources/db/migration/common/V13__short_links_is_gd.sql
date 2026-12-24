-- Short links move from v.gd to is.gd: is.gd redirects straight to the tag's page, v.gd always shows browsers a
-- preview page first. An is.gd link is 11 characters (is.gd/k7m2q), so the column grows. The v.gd links made so far
-- are cleared so every tag is printed with an is.gd link from now on; v.gd links never expire, so any tag already
-- printed with one keeps working.
ALTER TABLE tags ALTER COLUMN short_url SET DATA TYPE VARCHAR(16);
UPDATE tags SET short_url = NULL WHERE short_url LIKE 'v.gd/%';
