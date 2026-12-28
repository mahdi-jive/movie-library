import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("unexpected asset exceptions return a controlled server error instead of an uncaught Worker exception", async () => {
  const request = new Request("https://movie-library.test/");
  const response = await worker.fetch(request, {
    ASSETS: {
      async fetch() { throw new Error("simulated asset exception"); }
    }
  });

  assert.equal(response.status, 500);
  assert.match(response.headers.get("content-type") || "", /application\/json/i);
  const body = await response.json();
  assert.equal(body.error, "خطای داخلی سرور رخ داد. جزئیات در گزارش خطا ثبت شد.");
});
