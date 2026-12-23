import test from "node:test";
import assert from "node:assert/strict";
import { mapTmdbMovieToFilmDraft } from "../src/services/tmdb-mapper.js";

test("TMDB movie mapping keeps TMDB votes separate from IMDb rating", () => {
  const draft = mapTmdbMovieToFilmDraft({
    id: 42, title: "عنوان فارسی", original_title: "Original Title",
    release_date: "2001-04-20", vote_average: 7.8, vote_count: 1200,
    runtime: 123, overview: "خلاصه", original_language: "en",
    production_countries: [{ name: "United States of America" }],
    genres: [{ name: "درام" }, { name: "معمایی" }],
    external_ids: { imdb_id: "tt1234567" },
    credits: { crew: [{ job: "Director", name: "Director Name" }], cast: [{ name: "Actor One" }, { name: "Actor Two" }, { name: "Actor Three" }, { name: "Actor Four" }] }
  });
  assert.equal(draft.title_fa, "عنوان فارسی");
  assert.equal(draft.title_original, "Original Title");
  assert.equal(draft.release_year, 2001);
  assert.equal(draft.imdb_rating, null);
  assert.equal(draft.tmdb_vote_average, 7.8);
  assert.equal(draft.tmdb_vote_count, 1200);
  assert.equal(draft.imdb_url, "https://www.imdb.com/title/tt1234567/");
  assert.equal(draft.director, "Director Name");
  assert.deepEqual(draft.actors, ["Actor One", "Actor Two", "Actor Three"]);
  assert.equal(draft.dubbed_fa, "unknown");
});
