import test from "node:test";
import assert from "node:assert/strict";
import { asIds, validateImportFilm, createXlsx } from "../src/routes/admin-tools.js";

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

test("bulk import rejects invalid required fields but allows editorially excluded film types", () => {
  assert.match(validateImportFilm({ ...film, title_original: "" }), /عنوان/);
  assert.equal(validateImportFilm({ ...film, genres: ["عاشقانه"] }), null);
  assert.equal(validateImportFilm({ ...film, is_animation: true }), null);
});

test("bulk import validates optional links and awards", () => {
  assert.match(validateImportFilm({ ...film, links: [{ title: "bad", quality: "1080p", url: "javascript:alert(1)", audio_type: "original" }] }), /لینک‌ها/);
  assert.match(validateImportFilm({ ...film, awards: [{ name: "Award", year: "not-year", category: "Best Film" }] }), /جوایز/);
});

test("bulk actions normalize and cap ids", () => {
  assert.deepEqual(asIds([1, "2", 2, -1, 0, "x", 3.2]), [1, 2]);
  assert.equal(asIds(Array.from({ length: 130 }, (_, i) => i + 1)).length, 100);
});

import { adminTools } from "../src/routes/admin-tools.js";

test("admin endpoints reject anonymous requests", async () => {
  const request = new Request("https://movie-library.test/api/admin/quality");
  const response = await adminTools(request, {}, new URL(request.url), null);
  assert.equal(response.status, 403);
});

test("bulk import preview rejects unauthorized requests before database access", async () => {
  const request = new Request("https://movie-library.test/api/admin/films/preview-import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ films: [] }) });
  const response = await adminTools(request, {}, new URL(request.url), { permissions: [] });
  assert.equal(response.status, 403);
});

test("bulk import preview validates batch size before database access", async () => {
  const request = new Request("https://movie-library.test/api/admin/films/preview-import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ films: [] }) });
  const response = await adminTools(request, {}, new URL(request.url), { id: 1, permissions: ["films.create"] });
  assert.equal(response.status, 400);
});

test("unknown admin endpoints fall through without claiming success", async () => {
  const request = new Request("https://movie-library.test/api/admin/not-implemented");
  const response = await adminTools(request, {}, new URL(request.url), { id: 1, permissions: ["films.create"] });
  assert.equal(response, null);
});

test("XLSX export creates a valid ZIP-based workbook package", () => {
  const bytes = createXlsx([{ id: 7, title_fa: "فیلم", title_original: "Sample", release_year: 2020, imdb_rating: 8.25, genres: ["Drama"] }]);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const packageText = new TextDecoder().decode(bytes);
  assert.match(packageText, /xl\/workbook\.xml/);
  assert.match(packageText, /xl\/worksheets\/sheet1\.xml/);
  assert.match(packageText, /Sample/);
});
