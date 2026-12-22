import {
  resolveNamedId, normalizeLinks, replaceFilmLinks, normalizeAwards,
  replaceFilmAwards, validText, validReleaseYear, validImdbRating, uniqueNames
} from "../domain/film.js";

const fields = {
  title_fa: { type: "string", maxLength: 200 },
  title_original: { type: "string", maxLength: 200 },
  release_year: { type: "integer", minimum: 1895, maximum: 2100 },
  imdb_rating: { type: "number", minimum: 1, maximum: 10 },
  imdb_url: { type: ["string", "null"], maxLength: 300 },
  director: { type: ["string", "null"], maxLength: 160 },
  country: { type: ["string", "null"], maxLength: 100 },
  runtime_minutes: { type: ["integer", "null"], minimum: 1, maximum: 600 },
  dubbed_fa: { type: "string", enum: ["yes", "no", "unknown"] },
  synopsis: { type: ["string", "null"], maxLength: 5000 },
  genres: { type: "array", items: { type: "string", maxLength: 80 } },
  primary_genre: { type: "string", maxLength: 80 },
  actors: { type: "array", items: { type: "string", maxLength: 120 } },
  links: { type: "array", items: { type: "object" } },
  awards: { type: "array", items: { type: "object" } },
  tmdb_id: { type: ["integer", "null"], minimum: 1 },
  tmdb_vote_average: { type: ["number", "null"], minimum: 0, maximum: 10 },
  tmdb_vote_count: { type: ["integer", "null"], minimum: 0 }
};

const CONTENT_TOOL_DEFINITIONS = [
  { name: "get_content_overview", description: "Get library totals, year coverage and content completeness counters before planning catalog work.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_library_films", description: "List catalog records with pagination and filters. Use missing_field to find records needing editorial completion.", inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 200 }, year: { type: "integer", minimum: 1895, maximum: 2100 }, year_from: { type: "integer", minimum: 1895, maximum: 2100 }, year_to: { type: "integer", minimum: 1895, maximum: 2100 }, missing_field: { type: "string", enum: ["title_fa", "synopsis", "director", "country", "imdb_url", "genres", "actors", "dubbed_fa", "tmdb_id"] }, page: { type: "integer", minimum: 1, maximum: 10000 }, page_size: { type: "integer", minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: "get_library_film", description: "Get the complete editable record for one library film, including genres, actors, links, awards and image metadata.", inputSchema: { type: "object", properties: { film_id: { type: "integer", minimum: 1 } }, required: ["film_id"], additionalProperties: false } },
  { name: "find_library_duplicates", description: "Find possible duplicates by title, TMDB ID or IMDb URL before creating a film.", inputSchema: { type: "object", properties: { title: { type: "string", maxLength: 200 }, release_year: { type: "integer", minimum: 1895, maximum: 2100 }, tmdb_id: { type: "integer", minimum: 1 }, imdb_url: { type: "string", maxLength: 300 } }, additionalProperties: false } },
  { name: "create_library_film", description: "Create a film record. Requires content.write. Editorial selection rules such as animation, country, romance genre, minimum IMDb score and cast size are not database restrictions. Check duplicates first.", inputSchema: { type: "object", properties: fields, required: ["title_fa", "title_original", "release_year", "imdb_rating", "genres"], additionalProperties: false } },
  { name: "update_library_film", description: "Partially update a film. Only supplied fields are changed; omitted scalar fields and related collections are preserved. Requires content.write.", inputSchema: { type: "object", properties: { film_id: { type: "integer", minimum: 1 }, ...fields }, required: ["film_id"], additionalProperties: false } },
  { name: "delete_library_film", description: "Permanently delete a film and its related records. Requires the separately granted content.delete scope.", inputSchema: { type: "object", properties: { film_id: { type: "integer", minimum: 1 }, confirm_title_original: { type: "string", minLength: 1, maxLength: 200 } }, required: ["film_id", "confirm_title_original"], additionalProperties: false } }
];

const text = (value, max, required = false) => validText(value, max, required);
const norm = value => String(value ?? "").trim().toLocaleLowerCase();

async function filmDetail(db, id) {
  const film = await db.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE f.id=?").bind(id).first();
  if (!film) return null;
  const [genres, actors, links, awards, images] = await Promise.all([
    db.prepare("SELECT g.name,fg.is_primary FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(id).all(),
    db.prepare("SELECT a.name,fa.position FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=? ORDER BY fa.position").bind(id).all(),
    db.prepare("SELECT id,title,quality,url,audio_type,sort_order FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(id).all(),
    db.prepare("SELECT aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=? ORDER BY fa.award_year DESC,aw.name,ac.name").bind(id).all(),
    db.prepare("SELECT id,'/media/'||object_key AS url,alt_text,is_primary,sort_order FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id").bind(id).all()
  ]);
  return { ...film, genres: genres.results.map(x=>x.name), primary_genre: genres.results.find(x=>x.is_primary)?.name ?? genres.results[0]?.name ?? null, actors: actors.results.map(x=>x.name), links: links.results, awards: awards.results, images: images.results };
}

async function contentOverview(db) {
  const [totals, missing, years, duplicates] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS films,MIN(release_year) AS first_year,MAX(release_year) AS latest_year,ROUND(AVG(imdb_rating),2) AS average_imdb_rating FROM films").first(),
    db.prepare("SELECT SUM(CASE WHEN COALESCE(title_fa,'')='' THEN 1 ELSE 0 END) AS missing_title_fa,SUM(CASE WHEN COALESCE(synopsis,'')='' THEN 1 ELSE 0 END) AS missing_synopsis,SUM(CASE WHEN director_id IS NULL THEN 1 ELSE 0 END) AS missing_director,SUM(CASE WHEN COALESCE(country,'')='' THEN 1 ELSE 0 END) AS missing_country,SUM(CASE WHEN COALESCE(imdb_url,'')='' THEN 1 ELSE 0 END) AS missing_imdb_url,SUM(CASE WHEN COALESCE(dubbed_fa,'unknown')='unknown' THEN 1 ELSE 0 END) AS unknown_dub_status,SUM(CASE WHEN tmdb_id IS NULL THEN 1 ELSE 0 END) AS missing_tmdb_id FROM films").first(),
    db.prepare("SELECT release_year,COUNT(*) AS count FROM films GROUP BY release_year ORDER BY release_year DESC").all(),
    db.prepare("SELECT COUNT(*) AS groups FROM (SELECT lower(trim(title_original)),release_year FROM films GROUP BY lower(trim(title_original)),release_year HAVING COUNT(*)>1)").first()
  ]);
  return { ...totals, completeness: missing, years: years.results, possible_duplicate_groups: Number(duplicates?.groups||0) };
}

async function listFilms(db, args) {
  const page = Number.isInteger(args.page) ? args.page : 1;
  const pageSize = Number.isInteger(args.page_size) ? args.page_size : 25;
  const q = String(args.query||"").trim().slice(0,200);
  const conditions = [], binds = [];
  if (q) { conditions.push("(f.title_fa LIKE ? OR f.title_original LIKE ? OR COALESCE(d.name,'') LIKE ? OR EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE ?) OR EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name LIKE ?) OR COALESCE(f.imdb_url,'') LIKE ?)"); const like="%"+q+"%"; binds.push(like,like,like,like,like,like); }
  if (args.year) { conditions.push("f.release_year=?"); binds.push(args.year); }
  if (args.year_from) { conditions.push("f.release_year>=?"); binds.push(args.year_from); }
  if (args.year_to) { conditions.push("f.release_year<=?"); binds.push(args.year_to); }
  const missingMap = { title_fa:"COALESCE(f.title_fa,'')=''", synopsis:"COALESCE(f.synopsis,'')=''", director:"f.director_id IS NULL", country:"COALESCE(f.country,'')=''", imdb_url:"COALESCE(f.imdb_url,'')=''", genres:"NOT EXISTS(SELECT 1 FROM film_genres x WHERE x.film_id=f.id)", actors:"NOT EXISTS(SELECT 1 FROM film_actors x WHERE x.film_id=f.id)", dubbed_fa:"COALESCE(f.dubbed_fa,'unknown')='unknown'", tmdb_id:"f.tmdb_id IS NULL" };
  if (args.missing_field) conditions.push(missingMap[args.missing_field]);
  const where = conditions.length ? " WHERE "+conditions.join(" AND ") : "";
  const count = await db.prepare("SELECT COUNT(*) AS total FROM films f LEFT JOIN directors d ON d.id=f.director_id"+where).bind(...binds).first();
  const rows = await db.prepare("SELECT f.id,f.title_fa,f.title_original,f.release_year,f.imdb_rating,f.imdb_url,f.country,f.dubbed_fa,f.synopsis,d.name AS director,f.tmdb_id FROM films f LEFT JOIN directors d ON d.id=f.director_id"+where+" ORDER BY f.release_year DESC,f.id DESC LIMIT ? OFFSET ?").bind(...binds,pageSize,(page-1)*pageSize).all();
  return { page, page_size:pageSize, total:Number(count?.total||0), total_pages:Math.max(1,Math.ceil(Number(count?.total||0)/pageSize)), results:rows.results };
}

async function findDuplicates(db, args) {
  const conditions=[],binds=[];
  if (args.tmdb_id) { conditions.push("f.tmdb_id=?"); binds.push(args.tmdb_id); }
  if (args.imdb_url) { conditions.push("f.imdb_url=?"); binds.push(args.imdb_url); }
  if (args.title) {
    if (args.release_year) { conditions.push("(lower(trim(f.title_original))=lower(trim(?)) AND f.release_year=?)"); binds.push(args.title,args.release_year); }
    else { conditions.push("(lower(f.title_original) LIKE '%'||lower(?)||'%' OR lower(f.title_fa) LIKE '%'||lower(?)||'%')"); binds.push(args.title,args.title); }
  }
  if (!conditions.length) throw new Error("حداقل یکی از title، tmdb_id یا imdb_url را ارسال کنید.");
  const rows=await db.prepare("SELECT f.id,f.title_fa,f.title_original,f.release_year,f.imdb_rating,f.tmdb_id,f.imdb_url,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+conditions.join(" OR ")+" ORDER BY f.release_year DESC LIMIT 50").bind(...binds).all();
  return { count:rows.results.length, matches:rows.results };
}

function validatePayload(args, isCreate) {
  if (isCreate && (!text(args.title_fa,200,true)||!text(args.title_original,200,true))) return "عنوان فارسی و اصلی الزامی است.";
  if (args.title_fa!==undefined&&!text(args.title_fa,200,true)) return "عنوان فارسی معتبر نیست.";
  if (args.title_original!==undefined&&!text(args.title_original,200,true)) return "عنوان اصلی معتبر نیست.";
  if (args.release_year!==undefined&&!validReleaseYear(args.release_year)) return "سال انتشار معتبر نیست.";
  if (args.imdb_rating!==undefined&&!validImdbRating(args.imdb_rating)) return "امتیاز IMDb باید بین ۱ تا ۱۰ باشد.";
  if (args.director!==undefined&&args.director!==null&&!text(args.director,160)) return "نام کارگردان معتبر نیست.";
  if (args.country!==undefined&&args.country!==null&&!text(args.country,100)) return "کشور معتبر نیست.";
  if (args.synopsis!==undefined&&args.synopsis!==null&&!text(args.synopsis,5000)) return "خلاصه داستان معتبر نیست.";
  if (args.imdb_url!==undefined&&args.imdb_url!==null) {
    if (!text(args.imdb_url,300)) return "نشانی IMDb معتبر نیست.";
    try { const u=new URL(args.imdb_url); if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) return "نشانی IMDb معتبر نیست."; } catch { return "نشانی IMDb معتبر نیست."; }
  }
  if (args.dubbed_fa!==undefined&&!["yes","no","unknown"].includes(args.dubbed_fa)) return "وضعیت دوبله معتبر نیست.";
  if (args.runtime_minutes!==undefined&&args.runtime_minutes!==null&&(!Number.isInteger(args.runtime_minutes)||args.runtime_minutes<1||args.runtime_minutes>600)) return "مدت فیلم معتبر نیست.";
  if (args.genres!==undefined&&(!Array.isArray(args.genres)||!args.genres.every(x=>text(x,80,true)))) return "ژانرها معتبر نیستند.";
  if (args.primary_genre!==undefined&&(!text(args.primary_genre,80,true)||args.genres===undefined)) return "برای تغییر ژانر اصلی باید آرایه genres را نیز ارسال کنید.";
  if (args.actors!==undefined&&(!Array.isArray(args.actors)||!args.actors.every(x=>text(x,120,true)))) return "بازیگران معتبر نیستند.";
  if (args.genres!==undefined && args.genres.length===0) return "برای ثبت فیلم حداقل یک ژانر لازم است.";
  if (args.links!==undefined&&normalizeLinks(args.links)===null) return "لینک‌ها معتبر نیستند.";
  if (args.awards!==undefined&&normalizeAwards(args.awards)===null) return "جوایز معتبر نیستند.";
  if (args.tmdb_id!==undefined&&args.tmdb_id!==null&&(!Number.isSafeInteger(args.tmdb_id)||args.tmdb_id<=0)) return "شناسه TMDB معتبر نیست.";
  if (args.tmdb_vote_average!==undefined&&args.tmdb_vote_average!==null&&(!Number.isFinite(args.tmdb_vote_average)||args.tmdb_vote_average<0||args.tmdb_vote_average>10)) return "امتیاز TMDB معتبر نیست.";
  if (args.tmdb_vote_count!==undefined&&args.tmdb_vote_count!==null&&(!Number.isSafeInteger(args.tmdb_vote_count)||args.tmdb_vote_count<0)) return "تعداد رأی TMDB معتبر نیست.";
  return null;
}

async function saveFilm(db, args, actorId, isCreate) {
  const error=validatePayload(args,isCreate);
  if(error) throw new Error(error);
  if (args.tmdb_id) {
    const duplicate=await db.prepare("SELECT id,title_original,release_year FROM films WHERE tmdb_id=?").bind(args.tmdb_id).first();
    if(duplicate && (!args.film_id || duplicate.id!==args.film_id)) return { conflict:true, reason:"tmdb_id_already_exists", existing:duplicate };
  }
  if(isCreate) {
    const duplicate=await db.prepare("SELECT id,title_original,release_year FROM films WHERE lower(trim(title_original))=lower(trim(?)) AND release_year=?").bind(args.title_original,args.release_year).first();
    if(duplicate) return { conflict:true, reason:"title_year_already_exists", existing:duplicate };
    const directorId=args.director?await resolveNamedId(db,"directors",args.director):null;
    const insert=await db.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation,tmdb_id,tmdb_vote_average,tmdb_vote_count) VALUES(?,?,?,?,?,?,?,?,?,?,0,?,?,?)")
      .bind(args.title_fa.trim(),args.title_original.trim(),args.release_year,args.imdb_rating,args.imdb_url||null,directorId,args.country||null,args.runtime_minutes||null,args.dubbed_fa||"unknown",args.synopsis||null,args.tmdb_id??null,args.tmdb_vote_average??null,args.tmdb_vote_count??null).run();
    const id=insert.meta.last_row_id;
    if(args.genres!==undefined) await replaceGenres(db,id,args.genres,args.primary_genre);
    if(args.actors!==undefined) await replaceActors(db,id,args.actors);
    if(args.links!==undefined) await replaceFilmLinks(db,id,normalizeLinks(args.links));
    if(args.awards!==undefined) await replaceFilmAwards(db,id,normalizeAwards(args.awards));
    await db.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"mcp_create:by:"+actorId).run();
    return { created:true, film:await filmDetail(db,id) };
  }
  const id=args.film_id, existing=await db.prepare("SELECT id FROM films WHERE id=?").bind(id).first();
  if(!existing) throw new Error("فیلم پیدا نشد.");
  const scalarColumns={title_fa:"title_fa",title_original:"title_original",release_year:"release_year",imdb_rating:"imdb_rating",imdb_url:"imdb_url",country:"country",runtime_minutes:"runtime_minutes",dubbed_fa:"dubbed_fa",synopsis:"synopsis",tmdb_id:"tmdb_id",tmdb_vote_average:"tmdb_vote_average",tmdb_vote_count:"tmdb_vote_count"};
  const updates=[],values=[];
  for(const [key,column] of Object.entries(scalarColumns)) if(Object.hasOwn(args,key)){updates.push(column+"=?");values.push(args[key]??null);}
  if(Object.hasOwn(args,"director")) { const directorId=args.director?await resolveNamedId(db,"directors",args.director):null; updates.push("director_id=?"); values.push(directorId); }
  if(updates.length) { values.push(id); await db.prepare("UPDATE films SET "+updates.join(",")+",updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(...values).run(); }
  if(Object.hasOwn(args,"genres")) await replaceGenres(db,id,args.genres,args.primary_genre);
  if(Object.hasOwn(args,"actors")) await replaceActors(db,id,args.actors);
  if(Object.hasOwn(args,"links")) await replaceFilmLinks(db,id,normalizeLinks(args.links));
  if(Object.hasOwn(args,"awards")) await replaceFilmAwards(db,id,normalizeAwards(args.awards));
  await db.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"mcp_update:by:"+actorId).run();
  return { updated:true, film:await filmDetail(db,id) };
}

async function replaceGenres(db,id,names,primary) {
  const values=uniqueNames(names);
  const selected=String(primary||values[0]||"").trim();
  if(values.length && !values.some(x=>norm(x)===norm(selected))) throw new Error("primary_genre باید یکی از ژانرهای ارسال‌شده باشد.");
  await db.prepare("DELETE FROM film_genres WHERE film_id=?").bind(id).run();
  for(const name of values) {
    const entityId=await resolveNamedId(db,"genres",name);
    await db.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,entityId,norm(name)===norm(selected)?1:0).run();
  }
}
async function replaceActors(db,id,names) {
  await db.prepare("DELETE FROM film_actors WHERE film_id=?").bind(id).run();
  const values=uniqueNames(names);
  for(let i=0;i<values.length;i++) {
    const entityId=await resolveNamedId(db,"actors",values[i]);
    await db.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,entityId,i+1).run();
  }
}

async function callContentTool(name,args,env,scopes) {
  if(name==="get_content_overview"||name==="list_library_films"||name==="get_library_film"||name==="find_library_duplicates") {
    if(!scopes.includes("library.read")) throw new Error("این توکن مجوز library.read ندارد.");
    if(name==="get_content_overview") return contentOverview(env.DB);
    if(name==="list_library_films") return listFilms(env.DB,args);
    if(name==="get_library_film") { const film=await filmDetail(env.DB,args.film_id); if(!film) throw new Error("فیلم پیدا نشد."); return film; }
    return findDuplicates(env.DB,args);
  }
  if(name==="delete_library_film") {
    if(!scopes.includes("content.delete")) throw new Error("این توکن مجوز content.delete ندارد.");
    const film=await env.DB.prepare("SELECT id,title_original FROM films WHERE id=?").bind(args.film_id).first();
    if(!film) throw new Error("فیلم پیدا نشد.");
    if(norm(film.title_original)!==norm(args.confirm_title_original)) throw new Error("عنوان تأییدشده با عنوان اصلی فیلم مطابقت ندارد؛ حذف انجام نشد.");
    await env.DB.batch([
      env.DB.prepare("DELETE FROM film_genres WHERE film_id=?").bind(args.film_id),
      env.DB.prepare("DELETE FROM film_actors WHERE film_id=?").bind(args.film_id),
      env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(args.film_id,"mcp_delete:by:integration"),
      env.DB.prepare("DELETE FROM films WHERE id=?").bind(args.film_id)
    ]);
    return { deleted:true, film_id:args.film_id };
  }
  if(name==="create_library_film"||name==="update_library_film") {
    if(!scopes.includes("content.write")) throw new Error("این توکن مجوز content.write ندارد.");
    return saveFilm(env.DB,args,"mcp",name==="create_library_film");
  }
  throw new Error("ابزار محتوایی شناخته‌شده نیست.");
}


export { CONTENT_TOOL_DEFINITIONS, callContentTool };
