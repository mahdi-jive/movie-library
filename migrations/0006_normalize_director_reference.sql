-- Director names are now normalized exclusively through films.director_id.
ALTER TABLE films DROP COLUMN director;
CREATE INDEX ix_films_director_id ON films(director_id);