-- Generated QR codes no longer wait for an admin to activate them: any user can claim a code as soon as it exists.
-- So the "ready" flag (added in V3) has no job left. Codes that were still waiting become claimable with it.
ALTER TABLE tags DROP COLUMN ready;
