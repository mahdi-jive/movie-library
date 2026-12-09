import { json, norm } from "../lib/http.js";
import {
  resolveNamedId, normalizeLinks, replaceFilmLinks, normalizeAwards,
  replaceFilmAwards, validateFilmFields, uniqueNames
} from "../domain/film.js";

export async function bulkImport(request, env, url) {
  if (!env.BULK_IMPORT_KEY || url.searchParams.get("key") !== env.BULK_IMPORT_KEY) {
    return json({ error: "Not found" }, 404);
  }

  const raw = url.searchParams.get("data");
  if (raw && raw.length <= 7000) {
    let patch;
    try { patch = JSON.parse(raw); } catch { patch = null; }
    if (patch?.update_synopsis === true) {
      const title = String(patch.title_original || "").trim();
      const year = Number(patch.release_year);
      const synopsis = String(patch.synopsis || "").trim();
      if (!title || !Number.isInteger(year) || year < 1895 || year > new Date().getUTCFullYear() || !synopsis || synopsis.length > 5000) {
        return json({ error: "اطلاعات خلاصه داستان نامعتبر است." }, 400);
      }
      const existing = await env.DB.prepare(
        "SELECT id FROM films WHERE lower(title_original)=lower(?) AND release_year=? LIMIT 1"
      ).bind(title, year).first();
      if (!existing) return json({ error: "فیلم برای به‌روزرسانی پیدا نشد." }, 404);
      await env.DB.prepare("UPDATE films SET synopsis=? WHERE id=?").bind(synopsis, existing.id).run();
      return json({ ok: true, updated: true, id: existing.id });
    }
  }
  if (!raw || raw.length > 7000) return json({ error: "داده ارسال نشده یا بیش از حد بزرگ است." }, 400);

  let b;
  try { b = JSON.parse(raw); } catch { return json({ error: "JSON نامعتبر است." }, 400); }
  if (!b || !Array.isArray(b.genres) || !b.genres.length ||
      !b.genres.every(x => typeof x === "string" && x.trim()) ||
      (b.actors !== undefined && (!Array.isArray(b.actors) || !b.actors.every(x => typeof x === "string" && x.trim())))) {
    return json({ error: "ژانرها و بازیگران نامعتبر هستند." }, 400);
  }

  const genres = uniqueNames(b.genres);
  const actors = uniqueNames(b.actors);
  const primary = String(b.primary_genre || genres[0] || "").trim();
  const links = normalizeLinks(b.links);
  const awards = normalizeAwards(b.awards);
  const fieldError = validateFilmFields(b);
  if (fieldError) return json({ error: fieldError }, 400);
  if (norm(genres[0]) !== norm(primary) || ["romance", "romantic", "عاشقانه"].includes(norm(primary))) {
    return json({ error: "ژانر اصلی نامعتبر است." }, 400);
  }
  if (links === null || awards === null) return json({ error: "اطلاعات تکمیلی نامعتبر است." }, 400);
  if (b.imdb_url) {
    try {
      const u = new URL(b.imdb_url);
      if (u.protocol !== "https:" || u.hostname !== "www.imdb.com" || !/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) throw new Error();
    } catch { return json({ error: "لینک IMDb نامعتبر است." }, 400); }
  }

  const duplicate = await env.DB.prepare(
    "SELECT id FROM films WHERE lower(title_original)=lower(?) AND release_year=? LIMIT 1"
  ).bind(b.title_original.trim(), Number(b.release_year)).first();
  if (duplicate) return json({ ok: true, skipped: true, id: duplicate.id, reason: "duplicate" });

  try {
    const director = String(b.director || "").trim();
    const directorId = director ? await resolveNamedId(env.DB, "directors", director) : null;
    const ins = await env.DB.prepare(
      "INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation) VALUES(?,?,?,?,?,?,?,?,?,?,0)"
    ).bind(
      b.title_fa.trim(), b.title_original.trim(), Number(b.release_year), Number(b.imdb_rating),
      b.imdb_url || null, directorId, b.country || null, b.runtime_minutes || null,
      ["yes", "no", "unknown"].includes(b.dubbed_fa) ? b.dubbed_fa : "unknown", b.synopsis || null
    ).run();
    const id = ins.meta.last_row_id;
    for (const genre of genres) {
      const entityId = await resolveNamedId(env.DB, "genres", genre);
      await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)")
        .bind(id, entityId, norm(genre) === norm(primary) ? 1 : 0).run();
    }
    for (let i = 0; i < actors.length; i++) {
      const entityId = await resolveNamedId(env.DB, "actors", actors[i]);
      await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)")
        .bind(id, entityId, i + 1).run();
    }
    await replaceFilmLinks(env.DB, id, links);
    await replaceFilmAwards(env.DB, id, awards);
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id, "bulk_import").run();
    return json({ ok: true, id }, 201);
  } catch (error) {
    return json({ error: String(error).includes("UNIQUE") ? "duplicate" : "ثبت انجام نشد." }, 400);
  }
}
