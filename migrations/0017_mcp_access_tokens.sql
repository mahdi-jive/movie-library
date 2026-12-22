CREATE TABLE IF NOT EXISTS mcp_access_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  scopes TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  last_used_at INTEGER,
  rate_window_started_at INTEGER NOT NULL DEFAULT 0,
  rate_requests INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mcp_access_tokens_active ON mcp_access_tokens(token_hash, expires_at, revoked_at);
