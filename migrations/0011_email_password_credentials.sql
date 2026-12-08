-- Email/password credentials for the existing administrator account.
CREATE TABLE user_credentials (
 user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 password_hash TEXT NOT NULL,
 password_salt TEXT NOT NULL,
 iterations INTEGER NOT NULL CHECK(iterations>=100000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
