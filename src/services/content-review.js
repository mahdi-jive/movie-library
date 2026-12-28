import { beginProcessAttempt, finishProcessAttempt } from "./process-attempts.js";

const REVIEW_SCHEMA_VERSION = 1;
const DEFAULT_BATCH_SIZE = 25;

async function fingerprint(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function issuesFor(film) {
  const issues = [];
  if (!film.title_fa?.trim()) issues.push("title_fa");
  if (!film.title_original?.trim()) issues.push("title_original");
  if (!film.director?.trim()) issues.push("director");
  if (!film.country?.trim()) issues.push("country");
  if (!film.synopsis?.trim()) issues.push("synopsis");
  if (!film.has_genre) issues.push("genres");
  if (!film.has_actor) issues.push("actors");
  if (!film.has_image) issues.push("images");
  if (!film.tmdb_id) issues.push("tmdb_id");
  return issues;
}

export async function runContentReview(env, requestedLimit = DEFAULT_BATCH_SIZE) {
  if (!env?.DB) return { processed: 0, reason: "database_unavailable" };
  const limit = Math.max(1, Math.min(100, Number(requestedLimit) || DEFAULT_BATCH_SIZE));
  const { results = [] } = await env.DB.prepare(`
    SELECT f.id,f.title_fa,f.title_original,f.release_year,f.imdb_rating,f.director_id,
      d.name AS director,f.country,f.runtime_minutes,f.dubbed_fa,f.synopsis,
      f.tmdb_id,
      EXISTS(SELECT 1 FROM film_genres fg WHERE fg.film_id=f.id) AS has_genre,
      EXISTS(SELECT 1 FROM film_actors fa WHERE fa.film_id=f.id) AS has_actor,
      EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id) AS has_image,
      (SELECT GROUP_CONCAT(g.name,'|') FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id) AS genres,
      (SELECT GROUP_CONCAT(a.name,'|') FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id) AS actors
    FROM films f
    LEFT JOIN directors d ON d.id=f.director_id
    LEFT JOIN content_review_state s ON s.film_id=f.id
    WHERE (s.film_id IS NULL OR s.schema_version<>? OR s.content_hash IS NULL)
      AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=f.id AND a.process_key='content_review')
    ORDER BY f.id
    LIMIT ?
  `).bind(REVIEW_SCHEMA_VERSION, limit).all();

  let reviewed = 0, needsAttention = 0;
  let skipped = 0;
  for (const film of results) {
    const claimed = await beginProcessAttempt(env.DB, film.id, "content_review");
    if (!claimed) { skipped++; continue; }
    try {
      const content = {
        title_fa: film.title_fa, title_original: film.title_original,
        release_year: film.release_year, imdb_rating: film.imdb_rating,
        director: film.director, country: film.country,
        runtime_minutes: film.runtime_minutes, dubbed_fa: film.dubbed_fa,
        synopsis: film.synopsis, tmdb_id: film.tmdb_id,
        genres: film.genres || "", actors: film.actors || "",
        has_genre: !!film.has_genre, has_actor: !!film.has_actor, has_image: !!film.has_image
      };
      const hash = await fingerprint(content);
      const issues = issuesFor(film);
      const status = issues.length ? "needs_attention" : "reviewed";
      await env.DB.prepare("INSERT INTO content_review_state(film_id,schema_version,content_hash,status,issues_json,checked_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(film_id) DO UPDATE SET schema_version=excluded.schema_version,content_hash=excluded.content_hash,status=excluded.status,issues_json=excluded.issues_json,checked_at=CURRENT_TIMESTAMP").bind(film.id, REVIEW_SCHEMA_VERSION, hash, status, JSON.stringify(issues)).run();
      await finishProcessAttempt(env.DB, film.id, "content_review", "completed", { result: { review_status: status, issues } });
      reviewed++;
      if (issues.length) needsAttention++;
    } catch (error) {
      await finishProcessAttempt(env.DB, film.id, "content_review", "failed", { error: error?.message || "Unexpected content review failure." });
    }
  }

  const remaining = await env.DB.prepare(`
    SELECT COUNT(*) AS count FROM films f
    LEFT JOIN content_review_state s ON s.film_id=f.id
    WHERE (s.film_id IS NULL OR s.schema_version<>? OR s.content_hash IS NULL)
      AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=f.id AND a.process_key='content_review')
  `).bind(REVIEW_SCHEMA_VERSION).first();

  return { processed: reviewed, skipped, needs_attention: needsAttention, remaining: Number(remaining?.count || 0), schema_version: REVIEW_SCHEMA_VERSION };
}

export async function getContentReviewStatus(env) {
  const [total, reviewed, needsAttention, pending, failedAttempts, list] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS count FROM films").first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM content_review_state WHERE status='reviewed' AND schema_version=?").bind(REVIEW_SCHEMA_VERSION).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM content_review_state WHERE status='needs_attention' AND schema_version=?").bind(REVIEW_SCHEMA_VERSION).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM films f LEFT JOIN content_review_state s ON s.film_id=f.id WHERE (s.film_id IS NULL OR s.schema_version<>? OR s.content_hash IS NULL) AND NOT EXISTS (SELECT 1 FROM film_process_attempts a WHERE a.film_id=f.id AND a.process_key='content_review')").bind(REVIEW_SCHEMA_VERSION).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM film_process_attempts WHERE process_key='content_review' AND status='failed'").first(),
    env.DB.prepare(`
      SELECT f.id,f.title_fa,f.title_original,f.release_year,s.status,s.issues_json,s.checked_at
      FROM content_review_state s JOIN films f ON f.id=s.film_id
      WHERE s.schema_version=? AND s.status='needs_attention'
      ORDER BY s.checked_at DESC,f.release_year DESC,f.id DESC LIMIT 50
    `).bind(REVIEW_SCHEMA_VERSION).all()
  ]);
  return {
    schema_version: REVIEW_SCHEMA_VERSION,
    total: Number(total?.count || 0),
    reviewed: Number(reviewed?.count || 0),
    needs_attention: Number(needsAttention?.count || 0),
    pending: Number(pending?.count || 0),
    failed_attempts: Number(failedAttempts?.count || 0),
    items: (list.results || []).map(row => ({ ...row, issues: JSON.parse(row.issues_json || "[]") }))
  };
}
