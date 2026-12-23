CREATE TABLE IF NOT EXISTS user_collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 100),
  description TEXT CHECK(description IS NULL OR length(description)<=1000),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_user_collections_owner_updated
ON user_collections(user_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS ix_user_collections_public_updated
ON user_collections(is_public,updated_at DESC);
CREATE TABLE IF NOT EXISTS user_collection_films (
  collection_id INTEGER NOT NULL REFERENCES user_collections(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order>=0),
  added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(collection_id,film_id)
);
CREATE INDEX IF NOT EXISTS ix_user_collection_films_order
ON user_collection_films(collection_id,sort_order,added_at);
