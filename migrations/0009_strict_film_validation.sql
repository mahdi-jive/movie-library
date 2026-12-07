-- Expand IMDb rating storage to 1.0..10.0 and enforce valid years at database level.
-- The existing library currently contains no film records; this rebuild also strengthens field constraints.
CREATE TABLE films_new (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title_fa TEXT NOT NULL CHECK(length(trim(title_fa)) BETWEEN 1 AND 200),
 title_original TEXT NOT NULL CHECK(length(trim(title_original)) BETWEEN 1 AND 200),
 release_year INTEGER NOT NULL CHECK(release_year BETWEEN 1895 AND 2100),
 imdb_rating REAL NOT NULL CHECK(imdb_rating BETWEEN 1 AND 10),
 imdb_url TEXT CHECK(imdb_url IS NULL OR length(imdb_url)<=300),
 director_id INTEGER REFERENCES directors(id),
 country TEXT CHECK(country IS NULL OR length(country)<=100),
 runtime_minutes INTEGER CHECK(runtime_minutes IS NULL OR runtime_minutes BETWEEN 1 AND 600),
 dubbed_fa TEXT NOT NULL DEFAULT 'unknown' CHECK(dubbed_fa IN ('yes','no','unknown')),
 synopsis TEXT CHECK(synopsis IS NULL OR length(synopsis)<=5000),
 is_animation INTEGER NOT NULL DEFAULT 0 CHECK(is_animation=0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(title_original,release_year)
);
INSERT INTO films_new(id,title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation,created_at,updated_at)
 SELECT id,title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation,created_at,updated_at FROM films;
DROP TABLE films;
ALTER TABLE films_new RENAME TO films;
CREATE INDEX ix_films_director_id ON films(director_id);

CREATE TRIGGER validate_film_rating_insert BEFORE INSERT ON films
WHEN NEW.imdb_rating<1 OR NEW.imdb_rating>10 OR abs(NEW.imdb_rating*10-round(NEW.imdb_rating*10))>0.000001
BEGIN SELECT RAISE(ABORT,'IMDb rating must be between 1.0 and 10.0 with one decimal place'); END;
CREATE TRIGGER validate_film_rating_update BEFORE UPDATE OF imdb_rating ON films
WHEN NEW.imdb_rating<1 OR NEW.imdb_rating>10 OR abs(NEW.imdb_rating*10-round(NEW.imdb_rating*10))>0.000001
BEGIN SELECT RAISE(ABORT,'IMDb rating must be between 1.0 and 10.0 with one decimal place'); END;
CREATE TRIGGER validate_film_year_insert BEFORE INSERT ON films
WHEN NEW.release_year<1895 OR NEW.release_year>CAST(strftime('%Y','now') AS INTEGER) OR NEW.release_year<>CAST(NEW.release_year AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Release year must be four digits and not in the future'); END;
CREATE TRIGGER validate_film_year_update BEFORE UPDATE OF release_year ON films
WHEN NEW.release_year<1895 OR NEW.release_year>CAST(strftime('%Y','now') AS INTEGER) OR NEW.release_year<>CAST(NEW.release_year AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Release year must be four digits and not in the future'); END;

CREATE TRIGGER validate_film_link_insert BEFORE INSERT ON film_links
WHEN length(trim(NEW.title)) NOT BETWEEN 1 AND 120 OR length(trim(NEW.quality)) NOT BETWEEN 1 AND 40 OR length(NEW.url)>2048 OR (substr(lower(NEW.url),1,7)<>'http://' AND substr(lower(NEW.url),1,8)<>'https://')
BEGIN SELECT RAISE(ABORT,'Invalid film link fields'); END;
CREATE TRIGGER validate_film_link_update BEFORE UPDATE OF title,quality,url,audio_type ON film_links
WHEN length(trim(NEW.title)) NOT BETWEEN 1 AND 120 OR length(trim(NEW.quality)) NOT BETWEEN 1 AND 40 OR length(NEW.url)>2048 OR (substr(lower(NEW.url),1,7)<>'http://' AND substr(lower(NEW.url),1,8)<>'https://') OR NEW.audio_type NOT IN ('original','dubbed')
BEGIN SELECT RAISE(ABORT,'Invalid film link fields'); END;
CREATE TRIGGER validate_film_award_year_insert BEFORE INSERT ON film_awards
WHEN NEW.award_year<1800 OR NEW.award_year>CAST(strftime('%Y','now') AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Award year cannot be in the future'); END;
CREATE TRIGGER validate_film_award_year_update BEFORE UPDATE OF award_year ON film_awards
WHEN NEW.award_year<1800 OR NEW.award_year>CAST(strftime('%Y','now') AS INTEGER)
BEGIN SELECT RAISE(ABORT,'Award year cannot be in the future'); END;
