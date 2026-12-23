import test from "node:test";
import assert from "node:assert/strict";
import { collectionRoutes } from "../src/services/collections.js";

function database(firstResult) {
  return {
    prepare(sql) {
      return {
        sql,
        args: [],
        bind(...args) { this.args = args; return this; },
        async first() { return typeof firstResult === "function" ? firstResult(this.sql, this.args) : firstResult; },
        async all() { return { results: [] }; }
      };
    }
  };
}

test("private collections list requires authentication", async () => {
  const request = new Request("https://movie-library.test/api/collections");
  const response = await collectionRoutes(request, {}, new URL(request.url), null);
  assert.equal(response.status, 401);
});

test("public collection lookup only returns published collections", async () => {
  let query = "";
  const db = { prepare(sql) { query = sql; return { bind() { return this; }, async first() { return null; } }; } };
  const request = new Request("https://movie-library.test/api/public/collections/0123456789abcdef01234567");
  const response = await collectionRoutes(request, { DB: db }, new URL(request.url), null);
  assert.equal(response.status, 404);
  assert.match(query, /is_public=1/);
});

test("private collection IDs are concealed from anonymous visitors", async () => {
  const privateCollection = { id: 42, user_id: 7, is_public: 0 };
  const db = database(sql => sql.includes("FROM user_collections WHERE id=?") ? privateCollection : null);
  const request = new Request("https://movie-library.test/api/collections/42");
  const response = await collectionRoutes(request, { DB: db }, new URL(request.url), null);
  assert.equal(response.status, 404);
});

test("a missing collection and a private collection return the same status", async () => {
  const privateDb = database({ id: 42, user_id: 7, is_public: 0 });
  const missingDb = database(null);
  const privateRequest = new Request("https://movie-library.test/api/collections/42");
  const missingRequest = new Request("https://movie-library.test/api/collections/404");
  const privateResponse = await collectionRoutes(privateRequest, { DB: privateDb }, new URL(privateRequest.url), null);
  const missingResponse = await collectionRoutes(missingRequest, { DB: missingDb }, new URL(missingRequest.url), null);
  assert.equal(privateResponse.status, missingResponse.status);
  assert.equal(privateResponse.status, 404);
});
