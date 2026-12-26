-- Short-lived, one-time handoff codes for native GitHub OAuth.
CREATE TABLE mobile_auth_codes (
 code_hash TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX idx_mobile_auth_codes_expiry ON mobile_auth_codes(expires_at);
