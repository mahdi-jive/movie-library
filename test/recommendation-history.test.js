import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseRecommendation,
  readRecommendationHistory,
  recordRecommendation,
  RECOMMENDATION_COOLDOWN_MS
} from "../public/assets/js/recommendation-history.js";

const films = [{ id: 1 }, { id: 2 }, { id: 3 }];
const now = 2_000_000_000_000;

test("recommendation selection excludes films shown during the last seven days", () => {
  const history = [
    { id: 1, shownAt: now - 1_000 },
    { id: 2, shownAt: now - RECOMMENDATION_COOLDOWN_MS + 1_000 }
  ];
  assert.equal(chooseRecommendation(films, history, now, () => 0).id, 3);
});

test("recommendation selection returns the oldest shown film after exhausting fresh films", () => {
  const history = [
    { id: 1, shownAt: now - 10_000 },
    { id: 2, shownAt: now - 20_000 },
    { id: 3, shownAt: now - 30_000 }
  ];
  assert.equal(chooseRecommendation(films, history, now, () => 0).id, 3);
});

test("recording a recommendation restarts its seven-day cooldown", () => {
  const history = [{ id: 1, shownAt: now - 100 }, { id: 2, shownAt: now - 200 }];
  assert.deepEqual(recordRecommendation(history, 1, now), [
    { id: 2, shownAt: now - 200 },
    { id: 1, shownAt: now }
  ]);
});

test("invalid or unavailable local history safely falls back to an empty list", () => {
  assert.deepEqual(readRecommendationHistory({ getItem: () => "not-json" }, "key"), []);
  assert.deepEqual(readRecommendationHistory({ getItem: () => "[]" }, "key"), []);
});
