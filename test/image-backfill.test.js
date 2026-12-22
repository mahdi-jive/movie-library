import test from "node:test";
import assert from "node:assert/strict";
import { matchTmdbMovie } from "../src/services/image-backfill.js";

test("matches only an exact original title and release year", () => {
  const film = { title_original: "Mission: Impossible", release_year: 1996 };
  const results = [
    { id: 1, original_title: "Mission: Impossible", title: "Mission: Impossible", release_date: "1996-05-22" },
    { id: 2, original_title: "Mission: Impossible", title: "Mission: Impossible", release_date: "2023-07-08" }
  ];
  assert.equal(matchTmdbMovie(film, results).id, 1);
});

test("does not guess when no exact title/year match exists", () => {
  const film = { title_original: "The Rock", release_year: 1996 };
  assert.equal(matchTmdbMovie(film, [
    { id: 1, original_title: "The Rock", release_date: "2016-01-01" },
    { id: 2, original_title: "Rock", release_date: "1996-01-01" }
  ]), null);
});

test("rejects ambiguous exact matches", () => {
  const film = { title_original: "Fargo", release_year: 1996 };
  const results = [1, 2].map(id => ({
    id, original_title: "Fargo", title: "Fargo", release_date: "1996-01-01"
  }));
  assert.equal(matchTmdbMovie(film, results), null);
});
