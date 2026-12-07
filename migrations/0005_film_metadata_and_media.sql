-- Normalize film metadata, remove artificial cast limits, and add links/images.
CREATE TABLE directors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);
CREATE UNIQUE INDEX ux_directors_name_normalized ON directors(lower(trim(name)));
INSERT OR IGNORE INTO directors(name) SELECT trim(director) FROM films WHERE director IS NOT NULL AND trim(director)<>'';
ALTER TABLE films ADD COLUMN director_id INTEGER REFERENCES directors(id);
UPDATE films SET director_id=(SELECT id FROM directors WHERE lower(trim(name))=lower(trim(films.director)) ORDER BY id LIMIT 1) WHERE director IS NOT NULL AND trim(director)<>'';

DROP TABLE film_genres;
CREATE TABLE film_genres (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 genre_id INTEGER NOT NULL REFERENCES genres(id),
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 PRIMARY KEY(film_id,genre_id)
);
CREATE UNIQUE INDEX ux_film_primary_genre ON film_genres(film_id) WHERE is_primary=1;
CREATE UNIQUE INDEX ux_genres_name_normalized ON genres(lower(trim(name)));

DROP TABLE film_actors;
CREATE TABLE film_actors (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 actor_id INTEGER NOT NULL REFERENCES actors(id),
 position INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(film_id,actor_id)
);
CREATE INDEX ix_film_actors_order ON film_actors(film_id,position);
CREATE UNIQUE INDEX ux_actors_name_normalized ON actors(lower(trim(name)));

CREATE TABLE film_links (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 title TEXT NOT NULL,
 quality TEXT NOT NULL,
 url TEXT NOT NULL,
 audio_type TEXT NOT NULL CHECK(audio_type IN ('original','dubbed')),
 sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_film_links_film_id ON film_links(film_id,sort_order,id);

CREATE TABLE film_images (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 object_key TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 8388608),
 alt_text TEXT,
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_film_images_film_id ON film_images(film_id,sort_order,id);
CREATE UNIQUE INDEX ux_film_primary_image ON film_images(film_id) WHERE is_primary=1;

CREATE TRIGGER validate_film_rating_insert BEFORE INSERT ON films
WHEN NEW.imdb_rating<7 OR NEW.imdb_rating>10 OR abs(NEW.imdb_rating*10-round(NEW.imdb_rating*10))>0.000001
BEGIN SELECT RAISE(ABORT,'IMDb rating must be between 7.0 and 10.0 with one decimal place'); END;
CREATE TRIGGER validate_film_rating_update BEFORE UPDATE OF imdb_rating ON films
WHEN NEW.imdb_rating<7 OR NEW.imdb_rating>10 OR abs(NEW.imdb_rating*10-round(NEW.imdb_rating*10))>0.000001
BEGIN SELECT RAISE(ABORT,'IMDb rating must be between 7.0 and 10.0 with one decimal place'); END;
