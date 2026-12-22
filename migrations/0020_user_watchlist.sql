CREATE TABLE IF NOT EXISTS user_watchlist (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','watching','watched')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,film_id)
);
CREATE INDEX IF NOT EXISTS ix_user_watchlist_user_status_updated
ON user_watchlist(user_id,status,updated_at DESC);
