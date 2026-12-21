import test from "node:test";
import assert from "node:assert/strict";
import {
  validImdbRating,
  validReleaseYear,
  validText,
  validateFilmFields,
  uniqueNames
} from "../src/domain/film.js";

const validFilm = {
  title_fa: "تست فیلم",
  title_original: "Test Film",
  release_year: 2020,
  imdb_rating: 7.5,
  director: "Test Director",
  country: "United States",
  synopsis: "A non-spoiler test synopsis.",
  dubbed_fa: "unknown",
  runtime_minutes: 100,
  is_animation: false
};

test("IMDb rating accepts one decimal from 1.0 to 10.0", () => {
  for (const value of ["1.0", "7.5", "10.0"]) assert.equal(validImdbRating(value), true);
  for (const value of ["0.9", "7", "7.55", "10.1", "abc"]) assert.equal(validImdbRating(value), false);
});

test("release year rejects malformed, historical-out-of-range and future years", () => {
  assert.equal(validReleaseYear("1895"), true);
  assert.equal(validReleaseYear(String(new Date().getUTCFullYear())), true);
  assert.equal(validReleaseYear(String(new Date().getUTCFullYear() + 1)), false);
  for (const value of ["1894", "02020", "20a0", "2020.0", ""]) assert.equal(validReleaseYear(value), false);
});

test("text validation rejects control characters and required blanks", () => {
  assert.equal(validText("valid", 10, true), true);
  assert.equal(validText("   ", 10, true), false);
  assert.equal(validText("bad\u0000text", 20), false);
  assert.equal(validText("too long", 3), false);
});

test("film field validation accepts a valid non-animated film", () => {
  assert.equal(validateFilmFields(validFilm), null);
});

test("film field validation rejects animation and invalid rating", () => {
  assert.match(validateFilmFields({ ...validFilm, is_animation: true }), /انیمیشنی/);
  assert.match(validateFilmFields({ ...validFilm, imdb_rating: 7.55 }), /IMDb/);
});

test("film field validation rejects future release years", () => {
  assert.match(validateFilmFields({ ...validFilm, release_year: new Date().getUTCFullYear() + 1 }), /سال انتشار/);
});

test("uniqueNames trims values and removes case-insensitive duplicates", () => {
  assert.deepEqual(uniqueNames([" Action ", "action", "Drama", "", null, "Drama"]), ["Action", "Drama"]);
});
