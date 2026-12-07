CREATE TABLE api_tokens (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 token_prefix TEXT NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 last_used_at INTEGER,
 revoked_at INTEGER
);
CREATE INDEX ix_api_tokens_user_id ON api_tokens(user_id);
CREATE INDEX ix_api_tokens_expiry ON api_tokens(expires_at);
