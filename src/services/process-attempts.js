const PROCESS_KEY_PATTERN = /^[a-z0-9][a-z0-9_.-]{0,79}$/;
const VALID_STATUSES = new Set(["attempted", "completed", "not_found", "no_source", "failed", "skipped", "ambiguous"]);

export function normalizeProcessStatus(status) {
  return VALID_STATUSES.has(status) ? status : "failed";
}

export async function beginProcessAttempt(db, filmId, processKey) {
  const id = Number(filmId);
  const key = String(processKey || "").trim();
  if (!Number.isSafeInteger(id) || id <= 0 || !PROCESS_KEY_PATTERN.test(key)) {
    throw new TypeError("Invalid film process attempt identity.");
  }
  const result = await db.prepare(`
    INSERT INTO film_process_attempts(film_id,process_key,status,last_attempt_at,attempt_count,updated_at)
    VALUES(?,?,'attempted',CURRENT_TIMESTAMP,1,CURRENT_TIMESTAMP)
    ON CONFLICT(film_id,process_key) DO NOTHING
  `).bind(id, key).run();
  return Number(result?.meta?.changes || 0) === 1;
}

export async function finishProcessAttempt(db, filmId, processKey, status, options = {}) {
  const id = Number(filmId);
  const key = String(processKey || "").trim();
  const normalizedStatus = normalizeProcessStatus(status);
  const error = options.error ? String(options.error).slice(0, 500) : null;
  let resultJson = null;
  if (options.result !== undefined) {
    try {
      resultJson = JSON.stringify(options.result).slice(0, 2000);
    } catch {
      resultJson = JSON.stringify({ result: "unserializable" });
    }
  }
  await db.prepare(`
    UPDATE film_process_attempts
    SET status=?,last_error=?,result_json=?,updated_at=CURRENT_TIMESTAMP
    WHERE film_id=? AND process_key=?
  `).bind(normalizedStatus, error, resultJson, id, key).run();
}
