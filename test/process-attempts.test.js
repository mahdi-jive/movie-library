import test from "node:test";
import assert from "node:assert/strict";
import {
  beginProcessAttempt,
  finishProcessAttempt,
  normalizeProcessStatus
} from "../src/services/process-attempts.js";

class FakeD1 {
  constructor() { this.rows = new Map(); }
  prepare(sql) {
    const rows = this.rows;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async run() {
        if (sql.includes("INSERT INTO film_process_attempts")) {
          const [filmId, processKey] = values;
          const key = filmId + ":" + processKey;
          if (rows.has(key)) return { meta: { changes: 0 } };
          rows.set(key, { film_id: filmId, process_key: processKey, status: "attempted" });
          return { meta: { changes: 1 } };
        }
        if (sql.includes("UPDATE film_process_attempts")) {
          const [status, error, resultJson, filmId, processKey] = values;
          const key = filmId + ":" + processKey;
          const row = rows.get(key);
          if (row) Object.assign(row, { status, last_error: error, result_json: resultJson });
          return { meta: { changes: row ? 1 : 0 } };
        }
        throw new Error("Unexpected SQL");
      }
    };
  }
}

test("a film/process pair can be claimed only once", async () => {
  const db = new FakeD1();
  assert.equal(await beginProcessAttempt(db, 12, "image_backfill"), true);
  assert.equal(await beginProcessAttempt(db, 12, "image_backfill"), false);
  assert.equal(await beginProcessAttempt(db, 12, "content_review"), true);
  assert.equal(await beginProcessAttempt(db, 13, "image_backfill"), true);
});

test("failed attempts remain recorded and are not retried automatically", async () => {
  const db = new FakeD1();
  assert.equal(await beginProcessAttempt(db, 7, "content_review"), true);
  await finishProcessAttempt(db, 7, "content_review", "failed", {
    error: "temporary failure",
    result: { phase: "fingerprint" }
  });
  assert.equal(db.rows.get("7:content_review").status, "failed");
  assert.equal(db.rows.get("7:content_review").last_error, "temporary failure");
  assert.equal(JSON.parse(db.rows.get("7:content_review").result_json).phase, "fingerprint");
  assert.equal(await beginProcessAttempt(db, 7, "content_review"), false);
});

test("process keys and statuses are validated", async () => {
  const db = new FakeD1();
  await assert.rejects(() => beginProcessAttempt(db, 0, "image_backfill"), TypeError);
  await assert.rejects(() => beginProcessAttempt(db, 1, "invalid key"), TypeError);
  assert.equal(normalizeProcessStatus("completed"), "completed");
  assert.equal(normalizeProcessStatus("unexpected"), "failed");
});
