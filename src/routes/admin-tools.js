import { json, norm } from "../lib/http.js";
import { getSetting, getSettings, saveSettings } from "../services/settings.js";
import { tmdbRequest } from "../services/tmdb.js";
import { mapTmdbMovieToFilmDraft } from "../services/tmdb-mapper.js";
import { runContentReview, getContentReviewStatus } from "../services/content-review.js";
import { runFilmImageBackfill, getFilmImageBackfillStatus } from "../services/image-backfill.js";
import {
  validText, validateFilmFields, uniqueNames, normalizeLinks, normalizeAwards
} from "../domain/film.js";

const entityTables = {
  genres: { table: "genres", relation: "film_genres", key: "genre_id" },
  actors: { table: "actors", relation: "film_actors", key: "actor_id" },
  directors: { table: "directors", relation: "films", key: "director_id" },
  awards: { table: "awards", relation: "award_categories", key: "award_id" },
  award_categories: { table: "award_categories", relation: "film_awards", key: "award_category_id" },
  countries: { table: "countries", relation: "films", key: "country_id" }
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


function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipStore(entries) {
  const encoder = new TextEncoder(), localParts = [], centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name), data = encoder.encode(entry.data), crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, 0, true); lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
    local.set(name, 30); local.set(data, 30 + name.length); localParts.push(local);

    const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
    central.set(name, 46); centralParts.push(central); offset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
  const all = [...localParts, ...centralParts, end], total = all.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total); let cursor = 0;
  for (const part of all) { output.set(part, cursor); cursor += part.length; }
  return output;
}

function createXlsx(items) {
  const columns = [
    ["id","شناسه",true],["title_fa","عنوان فارسی"],["title_original","عنوان اصلی"],
    ["release_year","سال انتشار",true],["imdb_rating","امتیاز IMDb",true],["director","کارگردان"],
    ["country","کشور"],["runtime_minutes","مدت (دقیقه)",true],["dubbed_fa","وضعیت دوبله"],
    ["synopsis","خلاصه داستان"],["imdb_url","IMDb"],["genres","ژانرها"],["actors","بازیگران"],
    ["links","لینک‌ها"],["awards","جوایز"],["images","تصاویر"]
  ];
  const escapeXml = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  const cell = (value, ref, numeric=false) => {
    if (numeric && value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value))) return '<c r="' + ref + '"><v>' + Number(value) + '</v></c>';
    const text = Array.isArray(value) ? JSON.stringify(value) : String(value ?? "");
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + escapeXml(text) + '</t></is></c>';
  };
  const columnName = number => { let name=""; while(number>0){const rem=(number-1)%26;name=String.fromCharCode(65+rem)+name;number=Math.floor((number-1)/26)} return name; };
  const rows = [columns.map(x=>x[1]), ...items.map(item=>columns.map(x=>item[x[0]]))];
  const sheetRows = rows.map((row,rowIndex)=>'<row r="' + (rowIndex+1) + '">' + row.map((value,colIndex)=>cell(value,columnName(colIndex+1)+(rowIndex+1),rowIndex>0&&!!columns[colIndex][2])).join("") + '</row>').join("");
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><sheetData>' + sheetRows + '</sheetData></worksheet>';
  return zipStore([
    {name:"[Content_Types].xml",data:'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'},
    {name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
    {name:"xl/workbook.xml",data:'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Films" sheetId="1" r:id="rId1"/></sheets></workbook>'},
    {name:"xl/_rels/workbook.xml.rels",data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'},
    {name:"xl/worksheets/sheet1.xml",data:sheet}
  ]);
}

async function adminTools(request, env, url, user) {
  const path = url.pathname;
  const has = permission => !!user && user.permissions?.includes(permission);
  if (!path.startsWith("/api/admin/")) return null;

  if (path === "/api/admin/settings" && request.method === "GET") {
    if (!has("users.roles.manage")) return json({ error: "مجوز مدیریت تنظیمات را ندارید." }, 403);
    try {
      return json({ settings: await getSettings(env) }, 200, { "cache-control": "no-store" });
    } catch (error) {
      return json({ error: error.message || "دریافت تنظیمات ناموفق بود." }, 503);
    }
  }

  if (path === "/api/admin/settings" && request.method === "PUT") {
    if (!has("users.roles.manage")) return json({ error: "مجوز مدیریت تنظیمات را ندارید." }, 403);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "ساختار تنظیمات معتبر نیست." }, 400);
    try {
      const settings = await saveSettings(env, body.values || {}, Array.isArray(body.resetKeys) ? body.resetKeys : []);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("app_settings_updated:by:" + user.id).run();
      return json({ ok: true, settings }, 200, { "cache-control": "no-store" });
    } catch (error) {
      return json({ error: error.message || "ذخیره تنظیمات ناموفق بود." }, 400);
    }
  }

  if (path === "/api/admin/content-automation" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const [review, images] = await Promise.all([getContentReviewStatus(env), getFilmImageBackfillStatus(env)]);
    return json({ ...review, images }, 200, { "cache-control": "no-store" });
  }

  if (path === "/api/admin/content-automation/run" && request.method === "POST") {
    if (!has("films.update")) return json({ error: "مجوز اجرای فرایندهای محتوا را ندارید." }, 403);
    const body = await request.json().catch(() => ({}));
    const requestedBatch = Number(body?.batchSize) || 5;
    const batchSize = Math.max(1, Math.min(10, Math.floor(requestedBatch)));

    // Run maintenance sequentially to avoid simultaneous D1 load and external API bursts.
    const images = await runFilmImageBackfill(env, batchSize);
    const review = await runContentReview(env, batchSize);

    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)")
      .bind("content_automation_manual_run:" + batchSize + ":by:" + user.id).run();
    const [status, imageStatus] = await Promise.all([getContentReviewStatus(env), getFilmImageBackfillStatus(env)]);
    return json({ ok: true, batch_size: batchSize, images, review, status, imageStatus });
  }

  if (path.startsWith("/api/admin/tmdb/")) {
    if (!has("films.create") && !has("films.update")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    if (path === "/api/admin/tmdb/status" && request.method === "GET") {
      const saved = await getSetting(env, "TMDB_API_READ_ACCESS_TOKEN");
      return json({ configured: !!String(saved || env.TMDB_API_KEY || "").trim() }, 200, { "cache-control": "no-store" });
    }
    if (path === "/api/admin/tmdb/settings" && request.method === "POST") {
      if (!has("films.update")) return json({ error: "مجوز تغییر تنظیمات را ندارید." }, 403);
      const body = await request.json().catch(() => null);
      const token = typeof body?.accessToken === "string" ? body.accessToken.trim() : "";
      if (token.length > 4096) return json({ error: "توکن واردشده معتبر نیست." }, 400);
      if (token && !/^[A-Za-z0-9._-]{40,4096}$/.test(token)) return json({ error: "ساختار توکن TMDB معتبر نیست." }, 400);
      try {
        const settings = token
          ? await saveSettings(env, { TMDB_API_READ_ACCESS_TOKEN: token })
          : await saveSettings(env, {}, ["TMDB_API_READ_ACCESS_TOKEN"]);
        return json({ ok: true, configured: !!(token || env.TMDB_API_READ_ACCESS_TOKEN), settings }, 200, { "cache-control": "no-store" });
      } catch (error) {
        return json({ error: error.message || "ذخیره توکن TMDB ناموفق بود." }, 400);
      }
    }
    const imdbMatch = path.match(/^\/api\/admin\/tmdb\/find\/(tt[0-9]{5,12})$/);
    if (imdbMatch && request.method === "GET") {
      const result = await tmdbRequest(env, "/find/" + imdbMatch[1], { external_source: "imdb_id", language: "fa-IR" });
      if (!result.ok) return json({ error: result.error }, result.status);
      const movie = result.data.movie_results?.[0] || null;
      const existing = movie ? await env.DB.prepare("SELECT id,title_fa,title_original,release_year FROM films WHERE tmdb_id=? OR imdb_url LIKE ? LIMIT 1").bind(movie.id, "%/" + imdbMatch[1] + "%").first() : null;
      return json({ imdb_id: imdbMatch[1], movie, library_film_id: existing?.id || null, library_film: existing || null });
    }
    if (path === "/api/admin/tmdb/genres" && request.method === "GET") {
      const result = await tmdbRequest(env, "/genre/movie/list", { language: url.searchParams.get("language") || "fa-IR" });
      if (!result.ok) return json({ error: result.error }, result.status);
      return json({ genres: result.data.genres || [] });
    }
    const draftMatch = path.match(/^\/api\/admin\/tmdb\/movie\/(\d+)\/draft$/);
    if (draftMatch && request.method === "GET") {
      const id = Number(draftMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) return json({ error: "شناسه TMDB معتبر نیست." }, 400);
      const result = await tmdbRequest(env, "/movie/" + id, { language: "fa-IR", append_to_response: "credits,external_ids,release_dates,translations,images", include_image_language: "fa,null,en" });
      if (!result.ok) return json({ error: result.error }, result.status);
      const existing = await env.DB.prepare("SELECT id,title_fa,title_original,release_year FROM films WHERE tmdb_id=? LIMIT 1").bind(id).first();
      return json({ draft: mapTmdbMovieToFilmDraft(result.data), source: result.data, library_film_id: existing?.id || null, library_film: existing || null });
    }
    if (path === "/api/admin/tmdb/search" && request.method === "GET") {
      const query = (url.searchParams.get("query") || "").trim().slice(0, 120);
      const year = (url.searchParams.get("year") || "").trim();
      const page = Math.max(1, Math.min(500, Number(url.searchParams.get("page")) || 1));
      if (query.length < 2) return json({ error: "عبارت جستجو باید حداقل دو نویسه باشد." }, 400);
      if (year && !/^\d{4}$/.test(year)) return json({ error: "سال باید چهار رقم باشد." }, 400);
      const result = await tmdbRequest(env, "/search/movie", { query, year, page, language: "fa-IR", include_adult: "false" });
      if (!result.ok) return json({ error: result.error }, result.status);
      return json({ page: result.data.page, results: result.data.results || [], total_results: result.data.total_results || 0, total_pages: result.data.total_pages || 0 });
    }
    if (path === "/api/admin/tmdb/discover" && request.method === "GET") {
      const year = (url.searchParams.get("year") || "").trim();
      const genre = (url.searchParams.get("genre") || "").trim().slice(0, 80);
      const sortOptions = ["popularity.desc","vote_average.desc","primary_release_date.desc","revenue.desc"];
      const sort = url.searchParams.get("sort") || "popularity.desc";
      const page = Math.max(1, Math.min(20, Number(url.searchParams.get("page")) || 1));
      const minRating = url.searchParams.get("minRating") || "";
      const minVotes = url.searchParams.get("minVotes") || "";
      if (year && !/^\d{4}$/.test(year)) return json({ error: "سال باید چهار رقم باشد." }, 400);
      if (!sortOptions.includes(sort)) return json({ error: "مرتب‌سازی معتبر نیست." }, 400);
      if (minRating && (!Number.isFinite(Number(minRating)) || Number(minRating) < 0 || Number(minRating) > 10)) return json({ error: "حداقل امتیاز TMDB معتبر نیست." }, 400);
      if (minVotes && (!/^\d+$/.test(minVotes) || Number(minVotes) > 10000000)) return json({ error: "حداقل تعداد رأی معتبر نیست." }, 400);
      const releaseDateGte = (url.searchParams.get("releaseDateGte") || "").trim();
      const releaseDateLte = (url.searchParams.get("releaseDateLte") || "").trim();
      if ((releaseDateGte && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateGte)) || (releaseDateLte && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateLte))) return json({ error: "بازه تاریخ انتشار معتبر نیست." }, 400);
      const result = await tmdbRequest(env, "/discover/movie", { language: url.searchParams.get("language") || "fa-IR", include_adult: "false", include_video: "false", sort_by: sort, primary_release_year: year, "primary_release_date.gte": releaseDateGte, "primary_release_date.lte": releaseDateLte, with_genres: genre, "vote_average.gte": minRating, "vote_count.gte": minVotes, page });
      if (!result.ok) return json({ error: result.error }, result.status);
      return json({ page: result.data.page, results: result.data.results || [], total_results: result.data.total_results || 0, total_pages: result.data.total_pages || 0 });
    }
    const movieMatch = path.match(/^\/api\/admin\/tmdb\/movie\/(\d+)$/);
    if (movieMatch && request.method === "GET") {
      const id = Number(movieMatch[1]);
      if (!Number.isSafeInteger(id) || id <= 0) return json({ error: "شناسه TMDB معتبر نیست." }, 400);
      const result = await tmdbRequest(env, "/movie/" + id, { language: "fa-IR", append_to_response: "credits,external_ids,release_dates,translations,images", include_image_language: "fa,null,en" });
      if (!result.ok) return json({ error: result.error }, result.status);
      const existing = await env.DB.prepare("SELECT id,title_fa,title_original,release_year FROM films WHERE tmdb_id=? LIMIT 1").bind(id).first();
      return json({ ...result.data, library_film_id: existing?.id || null, library_film: existing || null });
    }
    return json({ error: "مسیر TMDB پیدا نشد." }, 404);
  }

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
    const requestedFormat = url.searchParams.get("format");
    const format = requestedFormat === "csv" ? "csv" : requestedFormat === "xlsx" ? "xlsx" : "json";
    const data = await exportFilms(env.DB, format);
    if (format === "csv") return new Response("\uFEFF" + data, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="movie-library.csv"', "cache-control": "no-store" } });
    if (format === "xlsx") return new Response(createXlsx(data), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": 'attachment; filename="movie-library.xlsx"', "cache-control": "no-store" } });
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
      statements.push(env.DB.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation,tmdb_id,tmdb_vote_average,tmdb_vote_count) VALUES(?,?,?,?,?,(SELECT id FROM directors WHERE lower(trim(name))=lower(trim(?)) LIMIT 1),?,?,?,?,0,?,?,?)")
        .bind(film.title_fa.trim(), film.title_original.trim(), Number(film.release_year), Number(film.imdb_rating), film.imdb_url || null, director || null, film.country || null, film.runtime_minutes || null, ["yes","no","unknown"].includes(film.dubbed_fa) ? film.dubbed_fa : "unknown", film.synopsis || null, Number.isSafeInteger(Number(film.tmdb_id)) && Number(film.tmdb_id) > 0 ? Number(film.tmdb_id) : null, film.tmdb_vote_average !== null && film.tmdb_vote_average !== undefined && Number.isFinite(Number(film.tmdb_vote_average)) ? Number(film.tmdb_vote_average) : null, film.tmdb_vote_count !== null && film.tmdb_vote_count !== undefined && Number.isSafeInteger(Number(film.tmdb_vote_count)) && Number(film.tmdb_vote_count) >= 0 ? Number(film.tmdb_vote_count) : null));
       statements.push(env.DB.prepare("INSERT OR IGNORE INTO film_image_backfill(film_id,status) SELECT id,'pending' FROM films WHERE title_original=? AND release_year=?").bind(film.title_original, Number(film.release_year)));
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
    const statements = [];
    for (const id of found) {
      statements.push(env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id, "bulk_delete:by:" + user.id));
      statements.push(env.DB.prepare("DELETE FROM films WHERE id=?").bind(id));
    }
    await env.DB.batch(statements);
    return json({ deleted: found.length, missing: ids.filter(id => !found.includes(id)), imageCleanupFailures: 0 });
  }

  if (path === "/api/admin/entities" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const type = url.searchParams.get("type"), config = entityTables[type];
    if (!config) return json({ error: "نوع داده معتبر نیست." }, 400);
    const query = type === "genres" ? "SELECT e.id,e.name,COUNT(r.film_id) AS usage_count FROM genres e LEFT JOIN film_genres r ON r.genre_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "actors" ? "SELECT e.id,e.name,COUNT(r.film_id) AS usage_count FROM actors e LEFT JOIN film_actors r ON r.actor_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "directors" ? "SELECT e.id,e.name,COUNT(f.id) AS usage_count FROM directors e LEFT JOIN films f ON f.director_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "awards" ? "SELECT e.id,e.name,COUNT(r.award_id) AS usage_count FROM awards e LEFT JOIN award_categories r ON r.award_id=e.id GROUP BY e.id ORDER BY e.name"
      : type === "countries" ? "SELECT e.id,e.name,COUNT(f.id) AS usage_count FROM countries e LEFT JOIN films f ON f.country_id=e.id GROUP BY e.id ORDER BY e.name"
      : "SELECT e.id,e.name,a.name AS award_name,COUNT(r.film_id) AS usage_count FROM award_categories e JOIN awards a ON a.id=e.award_id LEFT JOIN film_awards r ON r.award_category_id=e.id GROUP BY e.id ORDER BY a.name,e.name";
    const { results = [] } = await env.DB.prepare(query).all();
    if (type === "actors" || type === "directors") for (const item of results) { const a=await env.DB.prepare("SELECT alias FROM entity_aliases WHERE entity_type=? AND entity_id=? ORDER BY alias").bind(type,item.id).all(); item.aliases=a.results.map(x=>x.alias); }
    if (type === "countries") for (const item of results) { const a=await env.DB.prepare("SELECT alias FROM country_aliases WHERE country_id=? ORDER BY alias").bind(item.id).all(); item.aliases=a.results.map(x=>x.alias); }
    return json(results);
  }

  const mergePath = path.match(/^\/api\/admin\/entities\/(actors|directors|countries)\/(\d+)\/merge$/);
  if (mergePath && request.method === "POST") {
    if (!has("films.update")) return json({ error: "مجوز مدیریت اطلاعات پایه را ندارید." }, 403);
    const [, type, rawId] = mergePath, sourceId = Number(rawId);
    const body = await request.json().catch(() => null), targetId = Number(body?.targetId);
    if (!Number.isSafeInteger(targetId) || targetId <= 0 || targetId === sourceId) return json({ error: "شناسه مقصد معتبر نیست." }, 400);
    const table = type === "countries" ? "countries" : type;
    const [source,target] = await Promise.all([
      env.DB.prepare("SELECT id,name FROM " + table + " WHERE id=?").bind(sourceId).first(),
      env.DB.prepare("SELECT id,name FROM " + table + " WHERE id=?").bind(targetId).first()
    ]);
    if (!source || !target) return json({ error: "رکورد مبدأ یا مقصد پیدا نشد." }, 404);
    try {
      if (type === "actors") await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO film_actors(film_id,actor_id,position) SELECT film_id,?,position FROM film_actors WHERE actor_id=?").bind(targetId,sourceId),
        env.DB.prepare("DELETE FROM film_actors WHERE actor_id=?").bind(sourceId),
        env.DB.prepare("INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias) VALUES('actors',?,?)").bind(targetId,source.name),
        env.DB.prepare("INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias) SELECT entity_type,?,alias FROM entity_aliases WHERE entity_type='actors' AND entity_id=?").bind(targetId,sourceId),
        env.DB.prepare("DELETE FROM entity_aliases WHERE entity_type='actors' AND entity_id=?").bind(sourceId),
        env.DB.prepare("DELETE FROM actors WHERE id=?").bind(sourceId)
      ]);
      else if (type === "directors") await env.DB.batch([
        env.DB.prepare("UPDATE films SET director_id=? WHERE director_id=?").bind(targetId,sourceId),
        env.DB.prepare("INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias) VALUES('directors',?,?)").bind(targetId,source.name),
        env.DB.prepare("INSERT OR IGNORE INTO entity_aliases(entity_type,entity_id,alias) SELECT entity_type,?,alias FROM entity_aliases WHERE entity_type='directors' AND entity_id=?").bind(targetId,sourceId),
        env.DB.prepare("DELETE FROM entity_aliases WHERE entity_type='directors' AND entity_id=?").bind(sourceId),
        env.DB.prepare("DELETE FROM directors WHERE id=?").bind(sourceId)
      ]);
      else await env.DB.batch([
        env.DB.prepare("UPDATE films SET country_id=?,country=? WHERE country_id=?").bind(targetId,target.name,sourceId),
        env.DB.prepare("INSERT OR IGNORE INTO country_aliases(country_id,alias) VALUES(?,?)").bind(targetId,source.name),
        env.DB.prepare("INSERT OR IGNORE INTO country_aliases(country_id,alias) SELECT ?,alias FROM country_aliases WHERE country_id=?").bind(targetId,sourceId),
        env.DB.prepare("DELETE FROM countries WHERE id=?").bind(sourceId)
      ]);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("base_entity_merged:"+type+":"+sourceId+"->"+targetId+":by:"+user.id).run();
      return json({ ok:true, sourceId, targetId, canonicalName:target.name });
    } catch { return json({ error:"ادغام انجام نشد؛ نام مستعار تکراری یا وابستگی ناسازگار وجود دارد." },409); }
  }

  const entityPath = path.match(/^\/api\/admin\/entities\/(genres|actors|directors|awards|award_categories|countries)\/(\d+)$/);
  if (entityPath && ["PATCH","DELETE"].includes(request.method)) {
    if (!has("films.update")) return json({ error: "مجوز مدیریت اطلاعات پایه را ندارید." }, 403);
    const [, type, rawId] = entityPath, config = entityTables[type], id = Number(rawId);
    const existing = await env.DB.prepare("SELECT id,name FROM " + config.table + " WHERE id=?").bind(id).first();
    if (!existing) return json({ error: "رکورد پیدا نشد." }, 404);
    if (request.method === "PATCH") {
      const body = await request.json().catch(() => null), name = String(body?.name || "").trim();
      if (!validText(name, type === "actors" ? 120 : 160, true)) return json({ error: "نام معتبر نیست." }, 400);
      if ((type === "actors" || type === "directors" || type === "countries") && body?.aliases !== undefined && (!Array.isArray(body.aliases) || body.aliases.some(x => !validText(x,160,true)))) return json({ error: "فهرست نام‌های جایگزین معتبر نیست." }, 400);
      try {
        await env.DB.prepare("UPDATE " + config.table + " SET name=? WHERE id=?").bind(name, id).run();
        if (type === "countries") await env.DB.prepare("UPDATE films SET country=? WHERE country_id=?").bind(name,id).run();
        if (type === "actors" || type === "directors") {
          if (body.aliases !== undefined) {
            await env.DB.prepare("DELETE FROM entity_aliases WHERE entity_type=? AND entity_id=?").bind(type,id).run();
            for (const alias of [...new Set(body.aliases.map(x => String(x).trim()).filter(x => x && x.toLocaleLowerCase() !== name.toLocaleLowerCase()))])
              await env.DB.prepare("INSERT INTO entity_aliases(entity_type,entity_id,alias) VALUES(?,?,?)").bind(type,id,alias).run();
          }
        } else if (type === "countries" && body.aliases !== undefined) {
          await env.DB.prepare("DELETE FROM country_aliases WHERE country_id=?").bind(id).run();
          for (const alias of [...new Set(body.aliases.map(x => String(x).trim()).filter(x => x && x.toLocaleLowerCase() !== name.toLocaleLowerCase()))])
            await env.DB.prepare("INSERT INTO country_aliases(country_id,alias) VALUES(?,?)").bind(id,alias).run();
        }
        return json({ ok: true });
      } catch { return json({ error: "نام تکراری است یا تغییر انجام نشد." }, 409); }
    }
    const usage = await env.DB.prepare("SELECT COUNT(*) AS n FROM " + config.relation + " WHERE " + config.key + "=?").bind(id).first();
    if (Number(usage?.n || 0) > 0) return json({ error: "این مورد در اطلاعات فیلم‌ها استفاده شده است؛ ابتدا وابستگی‌ها را اصلاح کنید.", usage: Number(usage.n) }, 409);
    if (type === "actors" || type === "directors") await env.DB.prepare("DELETE FROM entity_aliases WHERE entity_type=? AND entity_id=?").bind(type,id).run();
    await env.DB.prepare("DELETE FROM " + config.table + " WHERE id=?").bind(id).run();
    return json({ ok: true });
  }

  if (path === "/api/admin/images/audit" && request.method === "GET") {
    if (!has("films.create")) return json({ error: "دسترسی مدیریتی لازم است." }, 403);
    const { results = [] } = await env.DB.prepare("SELECT fi.id,fi.film_id,fi.object_key,f.title_fa,EXISTS(SELECT 1 FROM film_image_blobs b WHERE b.object_key=fi.object_key) AS image_exists FROM film_images fi JOIN films f ON f.id=fi.film_id ORDER BY fi.id DESC LIMIT 150").all();
    const checked = results.map(row => ({ id: row.id, film_id: row.film_id, title_fa: row.title_fa, url: "/media/" + row.object_key, exists: !!row.image_exists }));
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

export { adminTools, validateImportFilm, exportFilms, asIds, createXlsx };
