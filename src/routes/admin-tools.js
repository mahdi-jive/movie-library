import { json, norm } from "../lib/http.js";
import {
  validText, validateFilmFields, uniqueNames, normalizeLinks, normalizeAwards
} from "../domain/film.js";

const entityTables = {
  genres: { table: "genres", relation: "film_genres", key: "genre_id" },
  actors: { table: "actors", relation: "film_actors", key: "actor_id" },
  directors: { table: "directors", relation: "films", key: "director_id" },
  awards: { table: "awards", relation: "award_categories", key: "award_id" },
  award_categories: { table: "award_categories", relation: "film_awards", key: "award_category_id" }
};

const asIds = value => Array.isArray(value)
  ? [...new Set(value.map(Number).filter(x => Number.isSafeInteger(x) && x > 0))].slice(0, 100)
  : [];
const csvCell = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';

function validateImportFilm(film) {
  if (!film || typeof film !== "object" || Array.isArray(film)) return "ساختار فیلم معتبر نیست.";
  const error = validateFilmFields({ ...film, is_animation: false });
  if (error) return error;
  if (!Array.isArray(film.genres) || !film.genres.length || !film.genres.every(x => validText(x, 80, true))) return "حداقل یک ژانر معتبر لازم است.";
  if (film.actors !== undefined && (!Array.isArray(film.actors) || !film.actors.every(x => validText(x, 120, true)))) return "فهرست بازیگران معتبر نیست.";
  if (["romance", "romantic", "عاشقانه"].includes(norm(film.genres[0]))) return "ژانر اصلی عاشقانه قابل ثبت نیست.";
  if (film.is_animation === true || film.is_animation === 1) return "فیلم انیمیشنی قابل ثبت نیست.";
  if (film.links !== undefined && normalizeLinks(film.links) === null) return "فهرست لینک‌ها معتبر نیست.";
  if (film.awards !== undefined && normalizeAwards(film.awards) === null) return "فهرست جوایز معتبر نیست.";
  if (film.imdb_url) {
    try {
      const u = new URL(film.imdb_url);
      if (u.protocol !== "https:" || u.hostname !== "www.imdb.com" || !/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) return "لینک IMDb معتبر نیست.";
    } catch { return "لینک IMDb معتبر نیست."; }
  }
  return null;
}

async function duplicateFilm(db, film) {
  return db.prepare("SELECT id,title_fa,title_original,release_year FROM films WHERE lower(trim(title_original))=lower(trim(?)) AND release_year=? LIMIT 1")
    .bind(String(film.title_original || ""), Number(film.release_year)).first();
}

async function exportFilms(db, format) {
  const { results = [] } = await db.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id ORDER BY f.release_year DESC,f.id").all();
  const ids = results.map(x => x.id);
  if (!ids.length) return format === "csv" ? "id,title_fa,title_original,release_year,imdb_rating,director,country,dubbed_fa,synopsis,genres,actors\n" : [];
  const marks = ids.map(() => "?").join(",");
  const [genres, actors, links, awards, images] = await Promise.all([
    db.prepare("SELECT fg.film_id,g.name,fg.is_primary FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id IN (" + marks + ") ORDER BY fg.is_primary DESC,g.name").bind(...ids).all(),
    db.prepare("SELECT fa.film_id,a.name FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id IN (" + marks + ") ORDER BY fa.position").bind(...ids).all(),
    db.prepare("SELECT film_id,title,quality,url,audio_type FROM film_links WHERE film_id IN (" + marks + ") ORDER BY sort_order,id").bind(...ids).all(),
    db.prepare("SELECT fa.film_id,aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id IN (" + marks + ") ORDER BY fa.award_year DESC").bind(...ids).all(),
    db.prepare("SELECT film_id,'/media/'||object_key AS url,alt_text,is_primary,sort_order FROM film_images WHERE film_id IN (" + marks + ") ORDER BY is_primary DESC,sort_order,id").bind(...ids).all()
  ]);
  const group = rows => {
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.film_id)) map.set(row.film_id, []);
      const { film_id, ...item } = row;
      map.get(film_id).push(item);
    }
    return map;
  };
  const gm = group(genres.results), am = group(actors.results), lm = group(links.results), awm = group(awards.results), im = group(images.results);
  const items = results.map(f => ({
    ...f,
    genres: (gm.get(f.id) || []).map(x => x.name),
    primary_genre: (gm.get(f.id) || []).find(x => x.is_primary)?.name || (gm.get(f.id) || [])[0]?.name || "",
    actors: (am.get(f.id) || []).map(x => x.name),
    links: lm.get(f.id) || [],
    awards: awm.get(f.id) || [],
    images: im.get(f.id) || []
  }));
  if (format !== "csv") return items;
  const columns = ["id","title_fa","title_original","release_year","imdb_rating","director","country","runtime_minutes","dubbed_fa","synopsis","imdb_url","genres","actors","links","awards","images"];
  return [columns.join(","), ...items.map(item => columns.map(key => csvCell(Array.isArray(item[key]) ? JSON.stringify(item[key]) : item[key])).join(","))].join("\r\n");
}

async function adminTools(request, env, url, user) {
  const path = url.pathname;
  const has = permission => !!user && user.permissions?.includes(permission);
  if (!path.startsWith("/api/admin/")) return null;

  if (path === "/api/admin/quality" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const [total, missingDirector, missingGenre, missingActor, missingImage, missingSynopsis, missingCountry, duplicateTitles, recentErrors] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS n FROM films").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films WHERE director_id IS NULL").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films f WHERE NOT EXISTS(SELECT 1 FROM film_genres fg WHERE fg.film_id=f.id)").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films f WHERE NOT EXISTS(SELECT 1 FROM film_actors fa WHERE fa.film_id=f.id)").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films f WHERE NOT EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id)").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films WHERE synopsis IS NULL OR trim(synopsis)=''").first(),
      env.DB.prepare("SELECT COUNT(*) AS n FROM films WHERE country IS NULL OR trim(country)=''").first(),
      env.DB.prepare("SELECT lower(trim(title_original)) AS title,release_year,COUNT(*) AS total,GROUP_CONCAT(id) AS ids FROM films GROUP BY lower(trim(title_original)),release_year HAVING COUNT(*)>1 ORDER BY total DESC LIMIT 100").all(),
      env.DB.prepare("SELECT id,action,occurred_at FROM audit_log WHERE action LIKE 'error:%' ORDER BY id DESC LIMIT 30").all()
    ]);
    return json({
      total: Number(total?.n || 0),
      missing: { director: Number(missingDirector?.n || 0), genre: Number(missingGenre?.n || 0), actor: Number(missingActor?.n || 0), image: Number(missingImage?.n || 0), synopsis: Number(missingSynopsis?.n || 0), country: Number(missingCountry?.n || 0) },
      duplicateTitles: duplicateTitles.results,
      recentErrors: recentErrors.results
    });
  }

  if (path === "/api/admin/errors" && request.method === "GET") {
    if (!has("audit.read")) return json({ error: "مجوز مشاهده سوابق لازم است." }, 403);
    const { results = [] } = await env.DB.prepare("SELECT id,action,occurred_at FROM audit_log WHERE action LIKE 'error:%' ORDER BY id DESC LIMIT 100").all();
    return json(results);
  }

  if (path === "/api/admin/export" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
    const data = await exportFilms(env.DB, format);
    if (format === "csv") return new Response("\uFEFF" + data, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="movie-library.csv"', "cache-control": "no-store" } });
    return new Response(JSON.stringify(data), { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="movie-library.json"', "cache-control": "no-store" } });
  }

  if (path === "/api/admin/films/preview-import" && request.method === "POST") {
    if (!has("films.create")) return json({ error: "مجوز ثبت فیلم را ندارید." }, 403);
    const body = await request.json().catch(() => null);
    if (!Array.isArray(body?.films) || body.films.length < 1 || body.films.length > 100) return json({ error: "در هر مرحله بین ۱ تا ۱۰۰ فیلم ارسال کنید." }, 400);
    const seen = new Set(), rows = [];
    for (let i = 0; i < body.films.length; i++) {
      const film = body.films[i], errors = [];
      const validation = validateImportFilm(film);
      if (validation) errors.push(validation);
      const key = norm(film?.title_original) + "|" + Number(film?.release_year);
      if (seen.has(key)) errors.push("این فیلم در فایل ورودی تکراری است.");
      seen.add(key);
      const duplicate = validation ? null : await duplicateFilm(env.DB, film);
      rows.push({ index: i, title: String(film?.title_original || ""), release_year: film?.release_year, status: errors.length ? "invalid" : duplicate ? "duplicate" : "new", duplicate_id: duplicate?.id || null, errors });
    }
    return json({ total: rows.length, newCount: rows.filter(x => x.status === "new").length, duplicateCount: rows.filter(x => x.status === "duplicate").length, invalidCount: rows.filter(x => x.status === "invalid").length, rows });
  }

  if (path === "/api/admin/films/import" && request.method === "POST") {
    if (!has("films.create")) return json({ error: "مجوز ثبت فیلم را ندارید." }, 403);
    const body = await request.json().catch(() => null);
    if (!Array.isArray(body?.films) || body.films.length < 1 || body.films.length > 25) return json({ error: "در هر مرحله بین ۱ تا ۲۵ فیلم ارسال کنید." }, 400);
    const results = [];
    for (const film of body.films) {
      const validation = validateImportFilm(film);
      if (validation) { results.push({ title: film?.title_original || "", status: "invalid", error: validation }); continue; }
      if (await duplicateFilm(env.DB, film)) { results.push({ title: film.title_original, status: "duplicate", error: "این فیلم قبلاً ثبت شده است." }); continue; }
      const genres = uniqueNames(film.genres), actors = uniqueNames(film.actors || []), links = normalizeLinks(film.links), awards = normalizeAwards(film.awards);
      const director = String(film.director || "").trim();
      const statements = [];
      if (director) statements.push(env.DB.prepare("INSERT OR IGNORE INTO directors(name) VALUES(?)").bind(director));
      for (const name of genres) statements.push(env.DB.prepare("INSERT OR IGNORE INTO genres(name) VALUES(?)").bind(name));
      for (const name of actors) statements.push(env.DB.prepare("INSERT OR IGNORE INTO actors(name) VALUES(?)").bind(name));
      statements.push(env.DB.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation) VALUES(?,?,?,?,?,(SELECT id FROM directors WHERE lower(trim(name))=lower(trim(?)) LIMIT 1),?,?,?,?,0)")
        .bind(film.title_fa.trim(), film.title_original.trim(), Number(film.release_year), Number(film.imdb_rating), film.imdb_url || null, director || null, film.country || null, film.runtime_minutes || null, ["yes","no","unknown"].includes(film.dubbed_fa) ? film.dubbed_fa : "unknown", film.synopsis || null));
      const filmIdQuery = "SELECT id FROM films WHERE title_original=? AND release_year=?";
      for (let i = 0; i < genres.length; i++) statements.push(env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) SELECT (" + filmIdQuery + "),(SELECT id FROM genres WHERE lower(trim(name))=lower(trim(?)) LIMIT 1),?").bind(film.title_original, Number(film.release_year), genres[i], i === 0 ? 1 : 0));
      for (let i = 0; i < actors.length; i++) statements.push(env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) SELECT (" + filmIdQuery + "),(SELECT id FROM actors WHERE lower(trim(name))=lower(trim(?)) LIMIT 1),?").bind(film.title_original, Number(film.release_year), actors[i], i + 1));
      for (let i = 0; i < links.length; i++) {
        const link = links[i];
        statements.push(env.DB.prepare("INSERT INTO film_links(film_id,title,quality,url,audio_type,sort_order) SELECT (" + filmIdQuery + "),?,?,?,?,?").bind(film.title_original, Number(film.release_year), link.title, link.quality, link.url, link.audio_type, i));
      }
      for (const award of awards) {
        statements.push(env.DB.prepare("INSERT OR IGNORE INTO awards(name) VALUES(?)").bind(award.name));
        statements.push(env.DB.prepare("INSERT OR IGNORE INTO award_categories(award_id,name) SELECT id,? FROM awards WHERE lower(trim(name))=lower(trim(?)) LIMIT 1").bind(award.category, award.name));
        statements.push(env.DB.prepare("INSERT OR IGNORE INTO film_awards(film_id,award_category_id,award_year) SELECT (" + filmIdQuery + "),(SELECT ac.id FROM award_categories ac JOIN awards aw ON aw.id=ac.award_id WHERE lower(trim(aw.name))=lower(trim(?)) AND lower(trim(ac.name))=lower(trim(?)) LIMIT 1),?").bind(film.title_original, Number(film.release_year), award.name, award.category, award.year));
      }
      statements.push(env.DB.prepare("INSERT INTO audit_log(film_id,action) SELECT id,'bulk_import' FROM films WHERE title_original=? AND release_year=?").bind(film.title_original, Number(film.release_year)));
      try {
        await env.DB.batch(statements);
        results.push({ title: film.title_original, status: "created" });
      } catch {
        results.push({ title: film.title_original, status: "error", error: "ثبت این فیلم انجام نشد." });
      }
    }
    return json({ total: results.length, created: results.filter(x => x.status === "created").length, results });
  }

  if (path === "/api/admin/films/bulk" && request.method === "PATCH") {
    if (!has("films.update")) return json({ error: "مجوز ویرایش فیلم را ندارید." }, 403);
    const body = await request.json().catch(() => null), ids = asIds(body?.ids), changes = body?.changes;
    if (!ids.length || !changes || typeof changes !== "object" || Array.isArray(changes)) return json({ error: "شناسه‌ها و فیلدهای تغییر معتبر نیستند." }, 400);
    const allowed = ["country","dubbed_fa","release_year","imdb_rating","runtime_minutes","synopsis"];
    const keys = Object.keys(changes).filter(k => allowed.includes(k));
    if (!keys.length) return json({ error: "هیچ فیلد قابل ویرایشی ارسال نشده است." }, 400);
    const values = {};
    for (const key of keys) {
      const value = changes[key];
      if (key === "country" && (typeof value !== "string" || value.length > 100)) return json({ error: "کشور معتبر نیست." }, 400);
      if (key === "synopsis" && (typeof value !== "string" || value.length > 5000)) return json({ error: "خلاصه داستان معتبر نیست." }, 400);
      if (key === "dubbed_fa" && !["yes","no","unknown"].includes(value)) return json({ error: "وضعیت دوبله معتبر نیست." }, 400);
      if (key === "release_year" && (!Number.isInteger(Number(value)) || Number(value) < 1895 || Number(value) > 2100)) return json({ error: "سال انتشار معتبر نیست." }, 400);
      if (key === "imdb_rating" && (!Number.isFinite(Number(value)) || Number(value) < 1 || Number(value) > 10)) return json({ error: "امتیاز IMDb معتبر نیست." }, 400);
      if (key === "runtime_minutes" && value !== null && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 600)) return json({ error: "مدت فیلم معتبر نیست." }, 400);
      values[key] = value;
    }
    const placeholders = ids.map(() => "?").join(",");
    const existing = await env.DB.prepare("SELECT id FROM films WHERE id IN (" + placeholders + ")").bind(...ids).all();
    const found = existing.results.map(x => x.id), missing = ids.filter(x => !found.includes(x));
    if (!found.length) return json({ error: "هیچ فیلمی با شناسه‌های ارسالی پیدا نشد." }, 404);
    const sets = keys.map(k => k + "=?").join(",");
    const statements = [env.DB.prepare("UPDATE films SET " + sets + ",updated_at=CURRENT_TIMESTAMP WHERE id IN (" + found.map(() => "?").join(",") + ")").bind(...keys.map(k => values[k]), ...found)];
    for (const id of found) statements.push(env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id, "bulk_update:by:" + user.id));
    await env.DB.batch(statements);
    return json({ updated: found.length, missing });
  }

  if (path === "/api/admin/films/bulk" && request.method === "DELETE") {
    if (!has("films.delete")) return json({ error: "مجوز حذف فیلم را ندارید." }, 403);
    const body = await request.json().catch(() => null), ids = asIds(body?.ids);
    if (!ids.length) return json({ error: "حداقل یک شناسه معتبر لازم است." }, 400);
    const marks = ids.map(() => "?").join(",");
    const rows = await env.DB.prepare("SELECT id FROM films WHERE id IN (" + marks + ")").bind(...ids).all();
    const found = rows.results.map(x => x.id);
    if (!found.length) return json({ deleted: 0, missing: ids });
    const imageKeys = env.IMAGES
      ? await env.DB.prepare("SELECT object_key FROM film_images WHERE film_id IN (" + found.map(() => "?").join(",") + ")").bind(...found).all()
      : { results: [] };
    const statements = [];
    for (const id of found) {
      statements.push(env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id, "bulk_delete:by:" + user.id));
      statements.push(env.DB.prepare("DELETE FROM films WHERE id=?").bind(id));
    }
    await env.DB.batch(statements);
    let imageCleanupFailures = 0;
    if (env.IMAGES) {
      for (const image of imageKeys.results) {
        try { await env.IMAGES.delete(image.object_key); }
        catch { imageCleanupFailures++; }
      }
    }
    return json({ deleted: found.length, missing: ids.filter(id => !found.includes(id)), imageCleanupFailures });
  }

  if (path === "/api/admin/entities" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const type = url.searchParams.get("type"), config = entityTables[type];
    if (!config) return json({ error: "نوع داده معتبر نیست." }, 400);
    const query = type === "genres" ? "SELECT e.id,e.name,COUNT(r.film_id) AS usage_count FROM genres e LEFT JOIN film_genres r ON r.genre_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "actors" ? "SELECT e.id,e.name,COUNT(r.film_id) AS usage_count FROM actors e LEFT JOIN film_actors r ON r.actor_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "directors" ? "SELECT e.id,e.name,COUNT(f.id) AS usage_count FROM directors e LEFT JOIN films f ON f.director_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "awards" ? "SELECT e.id,e.name,COUNT(r.award_id) AS usage_count FROM awards e LEFT JOIN award_categories r ON r.award_id=e.id GROUP BY e.id ORDER BY e.name"
      : "SELECT e.id,e.name,a.name AS award_name,COUNT(r.film_id) AS usage_count FROM award_categories e JOIN awards a ON a.id=e.award_id LEFT JOIN film_awards r ON r.award_category_id=e.id GROUP BY e.id ORDER BY a.name,e.name";
    const { results = [] } = await env.DB.prepare(query).all();
    return json(results);
  }

  const entityPath = path.match(/^\/api\/admin\/entities\/(genres|actors|directors|awards|award_categories)\/(\d+)$/);
  if (entityPath && ["PATCH","DELETE"].includes(request.method)) {
    if (!has("films.update")) return json({ error: "مجوز مدیریت اطلاعات پایه را ندارید." }, 403);
    const [, type, rawId] = entityPath, config = entityTables[type], id = Number(rawId);
    const existing = await env.DB.prepare("SELECT id,name FROM " + config.table + " WHERE id=?").bind(id).first();
    if (!existing) return json({ error: "رکورد پیدا نشد." }, 404);
    if (request.method === "PATCH") {
      const body = await request.json().catch(() => null), name = String(body?.name || "").trim();
      if (!validText(name, type === "actors" ? 120 : 160, true)) return json({ error: "نام معتبر نیست." }, 400);
      try {
        await env.DB.prepare("UPDATE " + config.table + " SET name=? WHERE id=?").bind(name, id).run();
        return json({ ok: true });
      } catch { return json({ error: "نام تکراری است یا تغییر انجام نشد." }, 409); }
    }
    const usage = await env.DB.prepare("SELECT COUNT(*) AS n FROM " + config.relation + " WHERE " + config.key + "=?").bind(id).first();
    if (Number(usage?.n || 0) > 0) return json({ error: "این مورد در اطلاعات فیلم‌ها استفاده شده است؛ ابتدا وابستگی‌ها را اصلاح کنید.", usage: Number(usage.n) }, 409);
    await env.DB.prepare("DELETE FROM " + config.table + " WHERE id=?").bind(id).run();
    return json({ ok: true });
  }

  if (path === "/api/admin/images/audit" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    if (!env.IMAGES) return json({ error: "فضای ذخیره‌سازی تصاویر فعال نیست." }, 503);
    const { results = [] } = await env.DB.prepare("SELECT fi.id,fi.film_id,fi.object_key,f.title_fa FROM film_images fi JOIN films f ON f.id=fi.film_id ORDER BY fi.id DESC LIMIT 150").all();
    const checked = [];
    for (const row of results) {
      const object = await env.IMAGES.head(row.object_key);
      checked.push({ id: row.id, film_id: row.film_id, title_fa: row.title_fa, url: "/media/" + row.object_key, exists: !!object });
    }
    return json({ checked: checked.length, missing: checked.filter(x => !x.exists), healthy: checked.filter(x => x.exists).length });
  }

  if (path === "/api/admin/links/check" && request.method === "POST") {
    if (!has("films.update")) return json({ error: "مجوز بررسی لینک‌ها را ندارید." }, 403);
    const body = await request.json().catch(() => null), ids = asIds(body?.ids);
    const where = ids.length ? "WHERE film_id IN (" + ids.map(() => "?").join(",") + ")" : "";
    const { results = [] } = await env.DB.prepare("SELECT id,film_id,title,url FROM film_links " + where + " ORDER BY id DESC LIMIT 30").bind(...ids).all();
    const checked = [];
    for (const row of results) {
      let status = "error", httpStatus = null;
      try {
        const target = new URL(row.url);
        const host = target.hostname.toLowerCase();
        if (!["http:","https:"].includes(target.protocol) || !host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) throw new Error("blocked");
        const response = await fetch(target.href, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(7000) });
        httpStatus = response.status;
        status = response.status >= 200 && response.status < 400 ? "ok" : "broken";
      } catch { status = "unreachable"; }
      checked.push({ id: row.id, film_id: row.film_id, title: row.title, url: row.url, status, http_status: httpStatus });
    }
    return json({ checked: checked.length, results: checked });
  }

  return null;
}

export { adminTools, validateImportFilm, exportFilms, asIds };
