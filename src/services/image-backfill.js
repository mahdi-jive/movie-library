import { tmdbRequest } from "./tmdb.js";
import { beginProcessAttempt, finishProcessAttempt } from "./process-attempts.js";

const DEFAULT_BATCH_SIZE = 5;
const MAX_BATCH_SIZE = 10;
const MAX_CONCURRENCY = 2;
const MAX_IMAGE_BYTES = 1_800_000;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function normalizeTitle(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function matchTmdbMovie(film, results = []) {
  const title = normalizeTitle(film.title_original);
  const candidates = results.filter(movie => {
    const year = String(movie.release_date || "").slice(0, 4);
    return year === String(film.release_year) &&
      (normalizeTitle(movie.original_title) === title || normalizeTitle(movie.title) === title);
  });
  return candidates.length === 1 ? candidates[0] : null;
}

async function downloadImage(path, width) {
  if (typeof path !== "string" || !/^\/[A-Za-z0-9_./-]+$/.test(path) || path.includes("..")) return null;
  try {
    const response = await fetch("https://image.tmdb.org/t/p/" + width + path, {
      headers: { accept: "image/jpeg,image/png,image/webp" },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return null;
    const mimeType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(mimeType)) return null;
    const data = new Uint8Array(await response.arrayBuffer());
    if (!data.length || data.length > MAX_IMAGE_BYTES) return null;
    return { data, mimeType };
  } catch {
    return null;
  }
}

async function mapWithConcurrency(items, concurrency, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await callback(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function recordDeferred(db, filmId, reason) {
  await db.prepare("UPDATE film_image_backfill SET last_error=?,updated_at=CURRENT_TIMESTAMP WHERE film_id=? AND status='pending'")
    .bind(String(reason || "دریافت تصویر موقتاً به تعویق افتاد.").slice(0, 300), filmId).run();
}
async function setQueueStatus(db, filmId, status, error = null) {
  await db.prepare("UPDATE film_image_backfill SET status=?,attempts=attempts+1,last_error=?,updated_at=CURRENT_TIMESTAMP WHERE film_id=?")
    .bind(status, error ? String(error).slice(0, 300) : null, filmId).run();
}

async function processFilm(env, film) {
  const db = env.DB;
  const search = await tmdbRequest(env, "/search/movie", {
    query: film.title_original,
    year: film.release_year,
    language: "en-US",
    include_adult: "false",
    page: 1
  });
  if (!search.ok) {
    if ([429, 502, 503].includes(search.status)) {
      await recordDeferred(db, film.id, search.error);
      return "deferred";
    }
    await setQueueStatus(db, film.id, "failed", search.error);
    return "failed";
  }

  const match = matchTmdbMovie(film, search.data.results || []);
  if (!match) {
    await setQueueStatus(db, film.id, "not_found", "تطبیق یکتای عنوان اصلی و سال در TMDB پیدا نشد.");
    return "not_found";
  }

  const [externalIds, poster, backdrop] = await Promise.all([
    tmdbRequest(env, "/movie/" + match.id + "/external_ids"),
    downloadImage(match.poster_path, "w500"),
    downloadImage(match.backdrop_path, "w780")
  ]);
  if ([429, 502, 503].includes(externalIds.status)) {
    await recordDeferred(db, film.id, externalIds.error);
    return "deferred";
  }

  const imdbId = externalIds.ok && /^tt\d+$/.test(externalIds.data?.imdb_id || "")
    ? externalIds.data.imdb_id
    : null;
  const statements = [
    db.prepare("UPDATE films SET tmdb_id=?,tmdb_vote_average=?,tmdb_vote_count=?,imdb_url=CASE WHEN COALESCE(imdb_url,'')='' AND ? IS NOT NULL THEN ? ELSE imdb_url END,updated_at=CURRENT_TIMESTAMP WHERE id=? AND (tmdb_id IS NULL OR tmdb_id=?)")
      .bind(match.id, Number.isFinite(match.vote_average) ? match.vote_average : null, Number.isSafeInteger(match.vote_count) ? match.vote_count : null, imdbId, imdbId ? "https://www.imdb.com/title/" + imdbId + "/" : null, film.id, match.id)
  ];

  const addImage = (kind, image, primary, sortOrder) => {
    if (!image) return;
    const objectKey = "tmdb-film-" + film.id + "-" + kind;
    statements.push(
      db.prepare("INSERT OR IGNORE INTO film_images(film_id,object_key,mime_type,size_bytes,alt_text,is_primary,sort_order) VALUES(?,?,?,?,?,?,?)")
        .bind(film.id, objectKey, image.mimeType, image.data.byteLength, film.title_original + (kind === "poster" ? " poster" : " backdrop"), primary ? 1 : 0, sortOrder),
      db.prepare("INSERT OR IGNORE INTO film_image_blobs(object_key,data) VALUES(?,?)").bind(objectKey, image.data)
    );
  };
  addImage("poster", poster, true, 0);
  addImage("backdrop", backdrop, !poster, 1);
  const imageExpected = Boolean(match.poster_path || match.backdrop_path);
  const imageFailed = Boolean((match.poster_path && !poster) || (match.backdrop_path && !backdrop));
  const nextStatus = !imageExpected ? "failed" : imageFailed ? (film.attempts < 2 ? "pending" : "failed") : "done";
  const queueError = !imageExpected ? "رکورد TMDB تصویر پوستر یا بک‌دراپ ندارد." : imageFailed ? "دریافت یک یا چند تصویر از TMDB ناموفق بود." : null;
  statements.push(db.prepare("UPDATE film_image_backfill SET status=?,attempts=attempts+1,last_error=?,updated_at=CURRENT_TIMESTAMP WHERE film_id=?").bind(nextStatus, queueError, film.id));

  try {
    await db.batch(statements);
    return nextStatus === "pending" ? "deferred" : nextStatus;
  } catch (error) {
    await setQueueStatus(db, film.id, "failed", error?.message || "ذخیره اطلاعات یا تصویر ناموفق بود.");
    return "failed";
  }
}

async function processTrackedFilm(env, film) {
  const claimed = await beginProcessAttempt(env.DB, film.id, "image_backfill");
  if (!claimed) return "skipped";
  try {
    const outcome = await processFilm(env, film);
    const status = outcome === "done" ? "completed"
      : outcome === "not_found" ? "not_found"
      : outcome === "failed" ? "failed"
      : "attempted";
    await finishProcessAttempt(env.DB, film.id, "image_backfill", status, {
      error: outcome === "failed" || outcome === "deferred" ? "Image backfill outcome: " + outcome : null,
      result: { outcome }
    });
    return outcome;
  } catch (error) {
    const message = error?.message || "Unexpected image backfill failure.";
    await finishProcessAttempt(env.DB, film.id, "image_backfill", "failed", { error: message });
    await setQueueStatus(env.DB, film.id, "failed", message);
    return "failed";
  }
}

export async function runFilmImageBackfill(env, requestedLimit = DEFAULT_BATCH_SIZE) {
  if (!env?.DB) return { processed: 0, reason: "database_unavailable" };
  const limit = Math.max(1, Math.min(MAX_BATCH_SIZE, Number(requestedLimit) || DEFAULT_BATCH_SIZE));
  const { results = [] } = await env.DB.prepare(
    "SELECT f.id,f.title_original,f.release_year,q.attempts FROM film_image_backfill q JOIN films f ON f.id=q.film_id WHERE q.status='pending' AND (q.last_error IS NULL OR q.updated_at<datetime('now','-5 minutes')) AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=f.id AND a.process_key='image_backfill') ORDER BY f.release_year DESC,f.id DESC LIMIT ?"
  ).bind(limit).all();
  if (!results.length) return { processed: 0, remaining: 0 };

  const outcomes = await mapWithConcurrency(results, MAX_CONCURRENCY, film => processTrackedFilm(env, film));
  const remaining = await env.DB.prepare("SELECT COUNT(*) AS count FROM film_image_backfill q WHERE q.status='pending' AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=q.film_id AND a.process_key='image_backfill')").first();
  return {
    processed: outcomes.filter(x => x !== "skipped").length,
    skipped: outcomes.filter(x => x === "skipped").length,
    completed: outcomes.filter(x => x === "done").length,
    not_found: outcomes.filter(x => x === "not_found").length,
    failed: outcomes.filter(x => x === "failed").length,
    deferred: outcomes.filter(x => x === "deferred").length,
    remaining: Number(remaining?.count || 0)
  };
}

export async function getFilmImageBackfillStatus(env) {
  if (!env?.DB) return { total: 0, done: 0, pending: 0, not_found: 0, failed: 0, missing_images: 0 };
  const [total, queue, missing, recentErrors, attempts] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS count FROM films").first(),
    env.DB.prepare("SELECT status,COUNT(*) AS count FROM film_image_backfill GROUP BY status").all(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM films f WHERE NOT EXISTS (SELECT 1 FROM film_images i WHERE i.film_id=f.id)").first(),
    env.DB.prepare("SELECT f.title_original,q.last_error,q.updated_at FROM film_image_backfill q JOIN films f ON f.id=q.film_id WHERE q.last_error IS NOT NULL ORDER BY q.updated_at DESC LIMIT 5").all(),
    env.DB.prepare("SELECT status,COUNT(*) AS count FROM film_process_attempts WHERE process_key='image_backfill' GROUP BY status").all()
  ]);
  const counts = Object.fromEntries((queue.results || []).map(row => [row.status, Number(row.count || 0)]));
  const attemptCounts = Object.fromEntries((attempts.results || []).map(row => [row.status, Number(row.count || 0)]));
  const pending = await env.DB.prepare("SELECT COUNT(*) AS count FROM film_image_backfill q WHERE q.status='pending' AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=q.film_id AND a.process_key='image_backfill')").first();
  return {
    total: Number(total?.count || 0),
    done: counts.done || 0,
    pending: Number(pending?.count || 0),
    attempted: attemptCounts.attempted || 0,
    failed_attempts: attemptCounts.failed || 0,
    not_found: counts.not_found || 0,
    failed: counts.failed || 0,
    missing_images: Number(missing?.count || 0),
    not_queued: Math.max(0, Number(missing?.count || 0) - (counts.pending || 0) - (counts.failed || 0) - (counts.not_found || 0)),
    recent_errors: (recentErrors.results || []).map(row => ({ title: row.title_original, message: row.last_error, updated_at: row.updated_at }))
  };
}
