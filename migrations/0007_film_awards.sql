-- A normalized award catalogue plus film-specific award records.
CREATE TABLE awards (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL
);
CREATE UNIQUE INDEX ux_awards_name_normalized ON awards(lower(trim(name)));

CREATE TABLE film_awards (
 film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
 award_id INTEGER NOT NULL REFERENCES awards(id),
 award_year INTEGER NOT NULL CHECK(award_year BETWEEN 1800 AND 2100),
 category TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(film_id,award_id,award_year,category)
);
CREATE INDEX ix_film_awards_film_id ON film_awards(film_id,award_year DESC,award_id);
