-- Track recommendation impressions per member so recently shown films are not repeated.
CREATE TABLE user_film_recommendation_history (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  last_shown_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  shown_count INTEGER NOT NULL DEFAULT 1 CHECK(shown_count >= 1),
  PRIMARY KEY(user_id,film_id)
);

CREATE INDEX ix_user_film_recommendation_history_user_shown
ON user_film_recommendation_history(user_id,last_shown_at);
