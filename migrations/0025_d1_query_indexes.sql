-- Supporting indexes for the most common public filters and manual maintenance queues.
CREATE INDEX IF NOT EXISTS ix_film_genres_genre_film
  ON film_genres(genre_id, film_id);

CREATE INDEX IF NOT EXISTS ix_film_actors_actor_film
  ON film_actors(actor_id, film_id);

CREATE INDEX IF NOT EXISTS ix_film_image_backfill_pending_updated
  ON film_image_backfill(status, updated_at, film_id);

CREATE INDEX IF NOT EXISTS ix_films_release_year_id
  ON films(release_year DESC, id DESC);
