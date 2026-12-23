CREATE TABLE user_watchlist_new (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','watched','never')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,film_id)
);

INSERT INTO user_watchlist_new(user_id,film_id,status,created_at,updated_at)
SELECT user_id,film_id,
       CASE WHEN status='watching' THEN 'planned' ELSE status END,
       created_at,updated_at
FROM user_watchlist;

INSERT INTO user_watchlist_new(user_id,film_id,status,created_at,updated_at)
SELECT user_id,film_id,'never',created_at,updated_at
FROM user_film_recommendation_states
WHERE state='never'
ON CONFLICT(user_id,film_id) DO UPDATE SET status='never',updated_at=excluded.updated_at;

DROP TABLE user_watchlist;
ALTER TABLE user_watchlist_new RENAME TO user_watchlist;

CREATE INDEX ix_user_watchlist_user_status_updated
ON user_watchlist(user_id,status,updated_at DESC);
