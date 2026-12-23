function mapTmdbMovieToFilmDraft(movie) {
  const credits = movie?.credits || {};
  const director = (credits.crew || []).find(person => person.job === "Director");
  const releaseDate = String(movie?.release_date || "");
  const imdbId = movie?.external_ids?.imdb_id || null;
  const productionCountries = (movie?.production_countries || []).map(country => country.name).filter(Boolean);
  return {
    title_fa: movie?.title || movie?.original_title || "",
    title_original: movie?.original_title || movie?.title || "",
    release_year: /^\d{4}/.test(releaseDate) ? Number(releaseDate.slice(0, 4)) : null,
    imdb_rating: null,
    imdb_url: imdbId ? "https://www.imdb.com/title/" + imdbId + "/" : null,
    director: director?.name || "",
    country: productionCountries.join("، "),
    runtime_minutes: Number.isInteger(movie?.runtime) && movie.runtime > 0 ? movie.runtime : null,
    dubbed_fa: "unknown",
    synopsis: movie?.overview || "",
    genres: (movie?.genres || []).map(genre => genre.name).filter(Boolean),
    actors: (credits.cast || []).slice(0, 3).map(person => person.name).filter(Boolean),
    tmdb_id: Number.isSafeInteger(movie?.id) ? movie.id : null,
    tmdb_vote_average: Number.isFinite(movie?.vote_average) ? movie.vote_average : null,
    tmdb_vote_count: Number.isSafeInteger(movie?.vote_count) ? movie.vote_count : null,
    poster_path: movie?.poster_path || null,
    backdrop_path: movie?.backdrop_path || null,
    original_language: movie?.original_language || null,
    requires_imdb_rating: true
  };
}
export { mapTmdbMovieToFilmDraft };
