ALTER TABLE api_tokens ADD COLUMN scopes_json TEXT NOT NULL DEFAULT '[]';
UPDATE api_tokens SET revoked_at=COALESCE(revoked_at, unixepoch()) WHERE scopes_json='[]';
