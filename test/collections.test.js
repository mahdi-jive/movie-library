import test from "node:test";
import assert from "node:assert/strict";
import { collectionRoutes } from "../src/services/collections.js";

test("private collections list requires authentication", async () => {
  const request = new Request("https://movie-library.test/api/collections");
  const response = await collectionRoutes(request, {}, new URL(request.url), null);
  assert.equal(response.status, 401);
});

test("public collection lookup only queries published collections", async () => {
  let query = "";
  const db = { prepare(sql) { query = sql; return { bind(...args) { this.args=args; return this; }, async first() { return null; } }; } };
  const request = new Request("https://movie-library.test/api/public/collections/0123456789abcdef01234567");
  const response = await collectionRoutes(request, { DB: db }, new URL(request.url), null);
  assert.equal(response.status, 404);
  assert.match(query, /is_public=1/);
});
