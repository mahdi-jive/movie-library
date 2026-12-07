-- Login initiation rate limiting; stores only a daily rotating hash of the client IP.
CREATE TABLE auth_rate_limits (
 key_hash TEXT PRIMARY KEY,
 window_started_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 blocked_until INTEGER NOT NULL DEFAULT 0,
 updated_at INTEGER NOT NULL
);
CREATE INDEX ix_auth_rate_limits_updated_at ON auth_rate_limits(updated_at);
