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

CREATE TRIGGER IF NOT EXISTS trg_content_review_films_update
AFTER UPDATE ON films
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_content_review_genres_insert
AFTER INSERT ON film_genres
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_genres_update
AFTER UPDATE ON film_genres
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_genres_delete
AFTER DELETE ON film_genres
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=OLD.film_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_content_review_actors_insert
AFTER INSERT ON film_actors
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_actors_update
AFTER UPDATE ON film_actors
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_actors_delete
AFTER DELETE ON film_actors
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=OLD.film_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_content_review_images_insert
AFTER INSERT ON film_images
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_images_update
AFTER UPDATE ON film_images
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=NEW.film_id;
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_images_delete
AFTER DELETE ON film_images
BEGIN
  UPDATE content_review_state SET schema_version=0 WHERE film_id=OLD.film_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_content_review_directors_update
AFTER UPDATE ON directors
BEGIN
  UPDATE content_review_state SET schema_version=0
  WHERE film_id IN (SELECT id FROM films WHERE director_id=NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_genre_names_update
AFTER UPDATE ON genres
BEGIN
  UPDATE content_review_state SET schema_version=0
  WHERE film_id IN (SELECT film_id FROM film_genres WHERE genre_id=NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS trg_content_review_actor_names_update
AFTER UPDATE ON actors
BEGIN
  UPDATE content_review_state SET schema_version=0
  WHERE film_id IN (SELECT film_id FROM film_actors WHERE actor_id=NEW.id);
END;
