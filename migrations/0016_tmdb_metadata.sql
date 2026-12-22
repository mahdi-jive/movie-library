-- Keep TMDB identifiers and ratings separate from IMDb and editorial fields.
ALTER TABLE films ADD COLUMN tmdb_id INTEGER;
ALTER TABLE films ADD COLUMN tmdb_vote_average REAL CHECK(tmdb_vote_average IS NULL OR tmdb_vote_average BETWEEN 0 AND 10);
ALTER TABLE films ADD COLUMN tmdb_vote_count INTEGER CHECK(tmdb_vote_count IS NULL OR tmdb_vote_count >= 0);
CREATE UNIQUE INDEX ux_films_tmdb_id ON films(tmdb_id) WHERE tmdb_id IS NOT NULL;
