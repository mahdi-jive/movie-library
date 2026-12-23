import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/routes/api.js";

test("mood discovery rejects unknown mood keys", async () => {
  const request = new Request("https://movie-library.test/api/v1/discovery/moods?mood=unknown");
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "حال‌وهوای انتخاب‌شده معتبر نیست." });
});

test("mood discovery randomizes films within the same genre-match priority", async () => {
  let query = "";
  const db = {
    prepare(sql) {
      query = sql;
      return {
        bind() {
          return { all: async () => ({ results: [] }) };
        }
      };
    }
  };
  const request = new Request("https://movie-library.test/api/v1/discovery/moods?mood=mind");
  const response = await api(request, { DB: db }, new URL(request.url));
  assert.equal(response.status, 200);
  assert.match(query, /ORDER BY mood_match_count DESC,RANDOM\(\)/);
  assert.deepEqual((await response.json()).items, []);
});
