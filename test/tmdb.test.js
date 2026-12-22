import test from "node:test";
import assert from "node:assert/strict";
import { tmdbRequest } from "../src/services/tmdb.js";

test("TMDB client reports missing credentials without making a request", async () => {
  const result = await tmdbRequest({}, "/search/movie", { query: "Alien" });
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
});

test("TMDB client authenticates with the read access token", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestHeaders;
  globalThis.fetch = async (url, init) => {
    requestUrl = new URL(url);
    requestHeaders = new Headers(init.headers);
    return new Response(JSON.stringify({ results: [] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const result = await tmdbRequest({ TMDB_ACCESS_TOKEN: "test-access-token" }, "/search/movie", { query: "Alien" });
    assert.equal(result.ok, true);
    assert.equal(requestUrl.pathname, "/3/search/movie");
    assert.equal(requestUrl.searchParams.get("query"), "Alien");
    assert.equal(requestHeaders.get("authorization"), "Bearer test-access-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("TMDB client supports a v3 API key without treating it as a bearer token", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestHeaders;
  globalThis.fetch = async (url, init) => {
    requestUrl = new URL(url);
    requestHeaders = new Headers(init.headers);
    return new Response(JSON.stringify({ results: [] }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const result = await tmdbRequest({ TMDB_API_KEY: "test-v3-key" }, "/search/movie", { query: "Alien" });
    assert.equal(result.ok, true);
    assert.equal(requestUrl.searchParams.get("api_key"), "test-v3-key");
    assert.equal(requestHeaders.has("authorization"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
