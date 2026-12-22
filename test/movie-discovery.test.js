import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/routes/api.js";

test("similar films endpoint rejects an invalid film id", async () => {
  const request = new Request("https://movie-library.test/api/v1/films/0/similar");
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "شناسه فیلم معتبر نیست." });
});
