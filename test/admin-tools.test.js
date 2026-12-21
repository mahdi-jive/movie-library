import test from "node:test";
import assert from "node:assert/strict";
import { asIds, validateImportFilm } from "../src/routes/admin-tools.js";

const film = {
  title_fa: "فیلم آزمایشی",
  title_original: "Sample Movie",
  release_year: 2020,
  imdb_rating: 6.8,
  director: "Test Director",
  country: "United States",
  synopsis: "A sample synopsis.",
  dubbed_fa: "unknown",
  genres: ["Drama"],
  actors: ["Actor One", "Actor Two"]
};

test("bulk import accepts editorially low IMDb scores and flexible cast size", () => {
  assert.equal(validateImportFilm(film), null);
  assert.equal(validateImportFilm({ ...film, imdb_rating: 7.555, actors: ["A","B","C","D","E"] }), null);
});

test("bulk import rejects invalid required fields and primary romance genre", () => {
  assert.match(validateImportFilm({ ...film, title_original: "" }), /عنوان/);
  assert.match(validateImportFilm({ ...film, genres: ["عاشقانه"] }), /عاشقانه/);
  assert.match(validateImportFilm({ ...film, is_animation: true }), /انیمیشنی/);
});

test("bulk import validates optional links and awards", () => {
  assert.match(validateImportFilm({ ...film, links: [{ title: "bad", quality: "1080p", url: "javascript:alert(1)", audio_type: "original" }] }), /لینک‌ها/);
  assert.match(validateImportFilm({ ...film, awards: [{ name: "Award", year: "not-year", category: "Best Film" }] }), /جوایز/);
});

test("bulk actions normalize and cap ids", () => {
  assert.deepEqual(asIds([1, "2", 2, -1, 0, "x", 3.2]), [1, 2]);
  assert.equal(asIds(Array.from({ length: 130 }, (_, i) => i + 1)).length, 100);
});
