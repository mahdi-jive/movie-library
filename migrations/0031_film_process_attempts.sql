-- Per-film, per-process checkpoints. A failed or empty result is still recorded
-- and is not retried by normal runs unless an operator explicitly resets it.
CREATE TABLE IF NOT EXISTS film_process_attempts (
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  process_key TEXT NOT NULL CHECK(length(trim(process_key)) BETWEEN 1 AND 80),
  status TEXT NOT NULL DEFAULT 'attempted'
    CHECK(status IN ('attempted','completed','not_found','no_source','failed','skipped','ambiguous')),
  last_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK(attempt_count >= 1),
  last_error TEXT,
  result_json TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (film_id, process_key)
);

CREATE INDEX IF NOT EXISTS idx_film_process_attempts_lookup
  ON film_process_attempts(process_key, status, last_attempt_at);
