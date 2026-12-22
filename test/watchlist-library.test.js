import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/routes/api.js";

test("personal watchlist collection requires authentication", async () => {
  const request = new Request("https://movie-library.test/api/watchlist");
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 401);
});
