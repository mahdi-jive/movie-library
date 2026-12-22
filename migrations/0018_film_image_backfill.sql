CREATE TABLE IF NOT EXISTS film_image_backfill (
  film_id INTEGER PRIMARY KEY REFERENCES films(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','done','not_found','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO film_image_backfill(film_id,status)
SELECT f.id,'pending'
FROM films f
WHERE NOT EXISTS (SELECT 1 FROM film_images i WHERE i.film_id=f.id);
