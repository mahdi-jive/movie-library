import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/routes/api.js";

test("watchlist endpoint requires authentication", async () => {
  const request = new Request("https://movie-library.test/api/watchlist/12");
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 401);
});
