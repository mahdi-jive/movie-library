CREATE TABLE IF NOT EXISTS content_review_state (
  film_id INTEGER PRIMARY KEY REFERENCES films(id) ON DELETE CASCADE,
  schema_version INTEGER NOT NULL,
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('reviewed','needs_attention')),
  issues_json TEXT NOT NULL DEFAULT '[]',
  checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_content_review_state_status
  ON content_review_state(status, schema_version, checked_at);
