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

test("IMDb rating accepts any numeric precision from 1 to 10, including below the editorial threshold", () => {
  for (const value of ["1", "6.8", "7.55", "9.875", "10"]) assert.equal(validImdbRating(value), true);
  for (const value of ["0.9", "10.1", "abc", ""]) assert.equal(validImdbRating(value), false);
});

test("release year allows historical and upcoming years without editorial current-year limits", () => {
  for (const value of ["1895", "1990", "2020", "2027", "2100"]) assert.equal(validReleaseYear(value), true);
  for (const value of ["1894", "2101", "02020", "20a0", "2020.0", ""]) assert.equal(validReleaseYear(value), false);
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

test("film field validation keeps editorial IMDb thresholds out of data validation", () => {
  assert.equal(validateFilmFields({ ...validFilm, imdb_rating: 6.4 }), null);
  assert.equal(validateFilmFields({ ...validFilm, imdb_rating: 7.55 }), null);
  assert.match(validateFilmFields({ ...validFilm, imdb_rating: 10.1 }), /IMDb/);
  assert.match(validateFilmFields({ ...validFilm, is_animation: true }), /انیمیشنی/);
});

test("film field validation allows upcoming release years", () => {
  assert.equal(validateFilmFields({ ...validFilm, release_year: new Date().getUTCFullYear() + 1 }), null);
});

test("uniqueNames trims values and removes case-insensitive duplicates", () => {
  assert.deepEqual(uniqueNames([" Action ", "action", "Drama", "Cast Member 3", "Cast Member 4", "Cast Member 5", "", null, "Drama"]), ["Action", "Drama", "Cast Member 3", "Cast Member 4", "Cast Member 5"]);
});
