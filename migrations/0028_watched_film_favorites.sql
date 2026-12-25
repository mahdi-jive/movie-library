ALTER TABLE user_watchlist
ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0 CHECK(is_favorite IN (0,1));

CREATE INDEX IF NOT EXISTS ix_user_watchlist_favorite
ON user_watchlist(user_id,is_favorite,status);
