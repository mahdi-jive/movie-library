import { OPENAPI } from "../openapi.js";
import { adminTools } from "./admin-tools.js";
import { json, norm } from "../lib/http.js";
import { resolveNamedId, normalizeLinks, replaceFilmLinks, normalizeAwards, resolveAwardCategory, replaceFilmAwards, validImdbRating, validReleaseYear, validText, validYearValue, validateFilmFields, uniqueNames } from "../domain/film.js";
import { hash, currentUser, authenticatedUser, can, cookieValue, randomToken, authFailure } from "../services/auth.js";
import { fetchRemoteImage } from "../lib/remote-image.js";
import { collectionRoutes } from "../services/collections.js";

async function hydrateFilmList(db, films, includeLinks=false) {
  if (!films.length) return [];
  const placeholders=films.map(()=>"?").join(",");
  const ids=films.map(f=>f.id);
  const [genreRows,actorRows,imageRows,linkRows]=await Promise.all([
    db.prepare("SELECT fg.film_id,g.name,fg.is_primary FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id IN ("+placeholders+") ORDER BY fg.is_primary DESC,g.name").bind(...ids).all(),
    db.prepare("SELECT fa.film_id,a.name,fa.position FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id IN ("+placeholders+") ORDER BY fa.position").bind(...ids).all(),
    db.prepare("SELECT film_id,'/media/v2/'||object_key AS url FROM film_images WHERE film_id IN ("+placeholders+") ORDER BY is_primary DESC,sort_order,id").bind(...ids).all(),
    includeLinks ? db.prepare("SELECT film_id,id,title,quality,url,audio_type FROM film_links WHERE film_id IN ("+placeholders+") ORDER BY film_id,sort_order,id").bind(...ids).all() : Promise.resolve({results:[]})
  ]);
  const genres=new Map(),actors=new Map(),images=new Map(),links=new Map();
  for(const row of genreRows.results){if(!genres.has(row.film_id))genres.set(row.film_id,[]);genres.get(row.film_id).push(row.name);}
  for(const row of actorRows.results){if(!actors.has(row.film_id))actors.set(row.film_id,[]);actors.get(row.film_id).push(row.name);}
  for(const row of imageRows.results)if(!images.has(row.film_id))images.set(row.film_id,row.url);
  for(const row of linkRows.results){if(!links.has(row.film_id))links.set(row.film_id,[]);const {film_id,...link}=row;links.get(film_id).push(link);}
  return films.map(f=>({...f,genres:genres.get(f.id)||[],actors:actors.get(f.id)||[],primary_image_url:images.get(f.id)||null,...(includeLinks?{links:links.get(f.id)||[]}: {})}));

}

async function invalidatePublicFilmFilters(origin) {
  try {
    if (typeof caches !== "undefined" && caches.default) {
      const key = new Request(new URL("/__internal/cache/public-film-filters-v1", origin), { method: "GET" });
      await caches.default.delete(key);
    }
  } catch {}
}

async function getPublicFilmFilters(db, origin) {
  let cache;
  let cacheKey;
  try {
    if (typeof caches !== "undefined" && caches.default) {
      cache = caches.default;
      cacheKey = new Request(new URL("/__internal/cache/public-film-filters-v1", origin), { method: "GET" });
      const cached = await cache.match(cacheKey);
      if (cached) return await cached.json();
    }
  } catch {}

  const [years, genres] = await Promise.all([
    db.prepare("SELECT DISTINCT release_year FROM films ORDER BY release_year DESC").all(),
    db.prepare("SELECT DISTINCT name FROM genres ORDER BY name").all()
  ]);
  const filters = {
    years: (years.results || []).map(row => row.release_year),
    genres: (genres.results || []).map(row => row.name)
  };

  if (cache && cacheKey) {
    try {
      await cache.put(cacheKey, new Response(JSON.stringify(filters), {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=21600" }
      }));
    } catch {}
  }
  return filters;
}

// Direct download links are rendered by the client from authenticated film details.
async function api(request, env, url) {
  const bearerHeader=request.headers.get("Authorization")||"";
  const usesBearer=/^Bearer\s+mlv1_[A-Za-z0-9_-]+$/i.test(bearerHeader);
  if (["POST","PUT","PATCH","DELETE"].includes(request.method) && !usesBearer && request.headers.get("Origin") !== new URL(request.url).origin) return json({error:"درخواست نامعتبر است."},403);
  if(request.method==="GET" && url.pathname==="/openapi.json") return json(OPENAPI);
  if(request.method==="GET" && url.pathname==="/api/v1/films") {
    const adminMode=url.searchParams.get("admin")==="1";
    const compactMode=!adminMode && url.searchParams.get("compact")==="1";
    if(adminMode && !can(await authenticatedUser(request,env),"films.create")) return json({error:"دسترسی مدیریتی لازم است."},403);
    const page=Math.max(1,Math.min(100000,Number(url.searchParams.get("page"))||1));
    const pageSize=Math.max(1,Math.min(100,Number(url.searchParams.get("pageSize"))||20));
    const q=(url.searchParams.get("q")||"").trim().slice(0,200);
    const year=Number(url.searchParams.get("year"))||null;
    const yearFromRaw=url.searchParams.get("yearFrom")||"",yearToRaw=url.searchParams.get("yearTo")||"",runtimeMinRaw=url.searchParams.get("runtimeMin")||"",runtimeMaxRaw=url.searchParams.get("runtimeMax")||"";
    const adv={titleFa:(url.searchParams.get("titleFa")||"").trim().slice(0,200),imdbUrl:(url.searchParams.get("imdbUrl")||"").trim().slice(0,300),runtimeMin:runtimeMinRaw===""?null:Number(runtimeMinRaw),runtimeMax:runtimeMaxRaw===""?null:Number(runtimeMaxRaw),titleOriginal:(url.searchParams.get("titleOriginal")||"").trim().slice(0,200),director:(url.searchParams.get("director")||"").trim().slice(0,160),actor:(url.searchParams.get("actor")||"").trim().slice(0,160),country:(url.searchParams.get("country")||"").trim().slice(0,100),synopsis:(url.searchParams.get("synopsis")||"").trim().slice(0,200),award:(url.searchParams.get("award")||"").trim().slice(0,160),link:(url.searchParams.get("link")||"").trim().slice(0,200),yearFrom:yearFromRaw===""?null:Number(yearFromRaw),yearTo:yearToRaw===""?null:Number(yearToRaw),ratingMin:url.searchParams.get("ratingMin")||"",ratingMax:url.searchParams.get("ratingMax")||""};
    if((yearFromRaw&&!validReleaseYear(yearFromRaw))||(yearToRaw&&!validReleaseYear(yearToRaw))||(adv.ratingMin&&!validImdbRating(adv.ratingMin))||(adv.ratingMax&&!validImdbRating(adv.ratingMax))||(runtimeMinRaw&&(!/^\d+$/.test(runtimeMinRaw)||!Number.isInteger(adv.runtimeMin)||adv.runtimeMin<1||adv.runtimeMin>600))||(runtimeMaxRaw&&(!/^\d+$/.test(runtimeMaxRaw)||!Number.isInteger(adv.runtimeMax)||adv.runtimeMax<1||adv.runtimeMax>600)))return json({error:"فیلتر سال، مدت یا امتیاز معتبر نیست."},400);
    if(adv.yearFrom&&adv.yearTo&&adv.yearFrom>adv.yearTo)return json({error:"سال شروع نمی‌تواند از سال پایان بزرگ‌تر باشد."},400);
    if(adv.ratingMin&&adv.ratingMax&&Number(adv.ratingMin)>Number(adv.ratingMax))return json({error:"حداقل امتیاز نمی‌تواند از حداکثر بیشتر باشد."},400);if(adv.runtimeMin&&adv.runtimeMax&&adv.runtimeMin>adv.runtimeMax)return json({error:"حداقل مدت نمی‌تواند از حداکثر بیشتر باشد."},400);
    const genre=(url.searchParams.get("genre")||"").trim().slice(0,80);
    const dubbed=url.searchParams.get("dubbed")||"";
    const sortMap={release_year_desc:"f.release_year DESC,f.id DESC",release_year_asc:"f.release_year ASC,f.id DESC",imdb_rating_desc:"f.imdb_rating DESC,f.release_year DESC",imdb_rating_asc:"f.imdb_rating ASC,f.release_year DESC",title_asc:"f.title_original COLLATE NOCASE ASC",title_desc:"f.title_original COLLATE NOCASE DESC"};
    const order=sortMap[url.searchParams.get("sort")]||sortMap.release_year_desc;
    const globalSearch=["f.title_fa","f.title_original","COALESCE(d.name,'')","COALESCE(f.country,'')","COALESCE(f.synopsis,'')","COALESCE(f.imdb_url,'')","CAST(f.release_year AS TEXT)","CAST(f.imdb_rating AS TEXT)","COALESCE(f.dubbed_fa,'')","CAST(COALESCE(f.runtime_minutes,'') AS TEXT)","EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%' OR CAST(fa.award_year AS TEXT) LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id AND COALESCE(fi.alt_text,'') LIKE '%'||?||'%')"];
    const where=["(?='' OR ("+globalSearch.map(x=>x.startsWith('EXISTS')?x:"("+x+" LIKE '%'||?||'%')").join(" OR ")+"))","(? IS NULL OR f.release_year=?)","(?='' OR EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name=?))","(?='' OR f.dubbed_fa=?)","(?='' OR f.title_fa LIKE '%'||?||'%')","(?='' OR f.title_original LIKE '%'||?||'%')","(?='' OR COALESCE(d.name,'') LIKE '%'||?||'%')","(?='' OR EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%'))","(?='' OR COALESCE(f.country,'') LIKE '%'||?||'%')","(?='' OR COALESCE(f.synopsis,'') LIKE '%'||?||'%')","(?='' OR EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%')))","(?='' OR EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%')))","(?='' OR COALESCE(f.imdb_url,'') LIKE '%'||?||'%')","(? IS NULL OR f.runtime_minutes>=?)","(? IS NULL OR f.runtime_minutes<=?)","(? IS NULL OR f.release_year>=?)","(? IS NULL OR f.release_year<=?)","(?='' OR f.imdb_rating>=?)","(?='' OR f.imdb_rating<=?)"].join(" AND ");
    const globalArgs=[q,...Array(10).fill(q),q,q,...Array(4).fill(q),...Array(3).fill(q),q];
    const args=[...globalArgs,year,year,genre,genre,dubbed,dubbed,adv.titleFa,adv.titleFa,adv.titleOriginal,adv.titleOriginal,adv.director,adv.director,adv.actor,adv.actor,adv.country,adv.country,adv.synopsis,adv.synopsis,adv.award,adv.award,adv.award,adv.link,adv.link,adv.link,adv.link,adv.link,adv.imdbUrl,adv.imdbUrl,adv.runtimeMin,adv.runtimeMin,adv.runtimeMax,adv.runtimeMax,adv.yearFrom,adv.yearFrom,adv.yearTo,adv.yearTo,adv.ratingMin,adv.ratingMin,adv.ratingMax,adv.ratingMax];
    const listQuery=env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where+" ORDER BY "+order+" LIMIT ? OFFSET ?").bind(...args,pageSize,(page-1)*pageSize).all();
    if(compactMode){
      const {results=[]}=await listQuery;
      return json({items:await hydrateFilmList(env.DB,results)});
    }
    const [count, listResult]=await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where).bind(...args).first(),
      listQuery
    ]);
    const items=await hydrateFilmList(env.DB,listResult.results||[]);
    const filters=await getPublicFilmFilters(env.DB,url.origin);
    const total=Number(count?.total||0);
    return json({items,total,page,totalPages:Math.max(1,Math.ceil(total/pageSize)),pageSize,filters});
  }
  if (request.method==="GET" && url.pathname==="/api/films") {
    const adminMode=url.searchParams.get("admin")==="1";
    if(adminMode && !can(await authenticatedUser(request,env),"films.create")) return json({error:"دسترسی مدیریتی لازم است."},403);
    if(adminMode) {
      const page=Math.max(1,Math.min(100000,Number(url.searchParams.get("page"))||1));
      const pageSize=Math.max(1,Math.min(100,Number(url.searchParams.get("pageSize"))||20));
      const q=(url.searchParams.get("q")||"").trim().slice(0,200);
      const year=Number(url.searchParams.get("year"))||null;
      const genre=(url.searchParams.get("genre")||"").trim().slice(0,80);
      const dubbed=url.searchParams.get("dubbed")||"";
      const sortMap={release_year_desc:"f.release_year DESC,f.id DESC",release_year_asc:"f.release_year ASC,f.id DESC",imdb_rating_desc:"f.imdb_rating DESC,f.release_year DESC",imdb_rating_asc:"f.imdb_rating ASC,f.release_year DESC",title_asc:"f.title_original COLLATE NOCASE ASC",title_desc:"f.title_original COLLATE NOCASE DESC"};
      const order=sortMap[url.searchParams.get("sort")]||sortMap.release_year_desc;
      const globalFields=["f.title_fa","f.title_original","COALESCE(d.name,'')","COALESCE(f.country,'')","COALESCE(f.synopsis,'')","COALESCE(f.imdb_url,'')","CAST(f.release_year AS TEXT)","CAST(f.imdb_rating AS TEXT)","COALESCE(f.dubbed_fa,'')","CAST(COALESCE(f.runtime_minutes,'') AS TEXT)","EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%' OR CAST(fa.award_year AS TEXT) LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id AND COALESCE(fi.alt_text,'') LIKE '%'||?||'%')"];
      const where=["(?='' OR ("+globalFields.map(x=>x.startsWith('EXISTS')?x:"("+x+" LIKE '%'||?||'%')").join(" OR ")+"))","(? IS NULL OR f.release_year=?)","(?='' OR EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name=?))","(?='' OR f.dubbed_fa=?)"].join(" AND ");
      const globalArgs=[q,...Array(10).fill(q),q,q,...Array(4).fill(q),...Array(3).fill(q),q];
      const args=[...globalArgs,year,year,genre,genre,dubbed,dubbed];
      const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where).bind(...args).first();
      const {results=[]}=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where+" ORDER BY "+order+" LIMIT ? OFFSET ?").bind(...args,pageSize,(page-1)*pageSize).all();
      const items=await hydrateFilmList(env.DB,results);
      const filters=await getPublicFilmFilters(env.DB,url.origin);
      const stats=await env.DB.prepare("SELECT ROUND(AVG(imdb_rating),1) AS averageRating,MAX(release_year) AS latestYear FROM films").first();
      const total=Number(count?.total||0);
      return json({items,total,page,totalPages:Math.max(1,Math.ceil(total/pageSize)),pageSize,averageRating:stats?.averageRating,latestYear:stats?.latestYear,filters});
    }
    const {results=[]}=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id ORDER BY f.release_year DESC, f.imdb_rating DESC").all();
    const viewer=await authenticatedUser(request,env);
    const out=await hydrateFilmList(env.DB,results,Boolean(viewer));
    return json(out);
  }

  const filmStreamPath=url.pathname.match(/^\/api\/v1\/films\/(\d+)\/stream\/(\d+)$/);
  if(filmStreamPath && ["GET","HEAD"].includes(request.method)){
    const streamError=(message,status=502)=>new Response("<!doctype html><html lang=\"fa\" dir=\"rtl\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>خطا در دریافت فیلم</title><body style=\"font-family:system-ui;max-width:640px;margin:12vh auto;padding:24px;line-height:2\"><h2>دریافت فایل انجام نشد</h2><p>"+message+"</p><p>به صفحه فیلم برگردید و دوباره تلاش کنید.</p></body></html>",{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
    const viewer=await authenticatedUser(request,env);
    if(!viewer)return streamError("برای دریافت یا تماشای فیلم ابتدا وارد حساب کاربری شوید.",401);
    const filmId=Number(filmStreamPath[1]),linkId=Number(filmStreamPath[2]);
    if(!Number.isSafeInteger(filmId)||!Number.isSafeInteger(linkId))return streamError("شناسه لینک معتبر نیست.",400);
    const link=await env.DB.prepare("SELECT url,title FROM film_links WHERE id=? AND film_id=?").bind(linkId,filmId).first();
    if(!link)return streamError("این لینک در کتابخانه ثبت نشده یا حذف شده است.",404);
    const isSafeTarget=value=>{
      const host=value.hostname.toLowerCase();
      return ["http:","https:"].includes(value.protocol)&&!value.username&&!value.password&&!!host&&
        !["localhost","::1"].includes(host)&&!host.endsWith(".local")&&!host.endsWith(".localhost")&&
        !/^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
    };
    let target;
    try{target=new URL(link.url);if(!isSafeTarget(target))throw new Error("invalid");}
    catch{return streamError("نشانی منبع فایل معتبر نیست.",400);}
    const upstreamHeaders=new Headers();
    const range=request.headers.get("Range");
    if(range&&/^bytes=\d*-\d*$/.test(range))upstreamHeaders.set("Range",range);
    let upstream=null;
    try{
      for(let hop=0;hop<=4;hop++){
        upstream=await fetch(target.toString(),{method:request.method,headers:upstreamHeaders,redirect:"manual"});
        if(![301,302,303,307,308].includes(upstream.status))break;
        const location=upstream.headers.get("location");
        if(!location||hop===4)return streamError("سرور میزبان فایل بیش از حد مجاز تغییر مسیر داده است.",502);
        const next=new URL(location,target);
        if(!isSafeTarget(next))return streamError("سرور میزبان به نشانی نامعتبر هدایت می‌کند.",502);
        target=next;
      }
    }catch{return streamError("ارتباط با سرور میزبان فایل برقرار نشد؛ ممکن است سرور در دسترس نباشد یا اتصال را مسدود کرده باشد.",502);}
    if(!upstream||![200,206,416].includes(upstream.status)){
      const code=upstream?.status||0;
      return streamError(code?("سرور میزبان فایل درخواست را نپذیرفت (HTTP "+code+")."):"سرور میزبان فایل پاسخ معتبری نداد.",502);
    }
    const responseHeaders=new Headers();
    for(const name of ["content-type","content-length","content-range","accept-ranges","etag","last-modified"]){
      const value=upstream.headers.get(name);
      if(value)responseHeaders.set(name,value);
    }
    if(!responseHeaders.has("content-type")){
      const ext=target.pathname.split(".").pop().toLowerCase();
      responseHeaders.set("content-type",({mp4:"video/mp4",webm:"video/webm",mkv:"video/x-matroska",mov:"video/quicktime",m4v:"video/mp4"}[ext]||"application/octet-stream"));
    }
    // Member downloads stay on this HTTPS proxy; inline mode is reserved for the video player.
    const disposition=url.searchParams.get("download")==="1"?"attachment":"inline";
    responseHeaders.set("content-disposition",disposition+"; filename*=UTF-8''"+encodeURIComponent(target.pathname.split("/").pop()||"movie"));
    responseHeaders.set("cache-control","private, no-store");
    responseHeaders.set("x-content-type-options","nosniff");
    return new Response(request.method==="HEAD"?null:upstream.body,{status:upstream.status,headers:responseHeaders});
  }
  const filmById=url.pathname.match(/^\/api\/(?:v1\/)?films\/(\d+)$/);
  if(filmById && request.method==="GET"){
    const id=Number(filmById[1]), f=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE f.id=?").bind(id).first();
    if(!f)return json({error:"فیلم پیدا نشد."},404);
    const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(id).all();
    const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(id).all();
    const viewer=await authenticatedUser(request,env);
    const links=viewer?await env.DB.prepare("SELECT id,title,quality,url,audio_type,sort_order FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(id).all():{results:[]};
    const images=await env.DB.prepare("SELECT id,object_key,mime_type,size_bytes,alt_text,is_primary,sort_order FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id").bind(id).all();
    const awards=await env.DB.prepare("SELECT aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=? ORDER BY fa.award_year DESC,aw.name,ac.name").bind(id).all();
    const ratingStats=await env.DB.prepare("SELECT ROUND(AVG(rating),1) AS average,COUNT(*) AS count FROM film_ratings WHERE film_id=?").bind(id).first();
    const myRating=viewer?await env.DB.prepare("SELECT rating FROM film_ratings WHERE film_id=? AND user_id=?").bind(id,viewer.id).first():null;
    const comments=await env.DB.prepare("SELECT c.id,c.body,c.created_at,u.display_name FROM film_comments c JOIN users u ON u.id=c.user_id WHERE c.film_id=? AND c.status='approved' ORDER BY c.created_at DESC,c.id DESC LIMIT 100").bind(id).all();
    return json({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name),links:links.results,awards:awards.results,images:images.results.map(x=>({...x,url:"/media/v2/"+x.object_key})),userRating:{average:ratingStats?.average||null,count:Number(ratingStats?.count||0),mine:myRating?.rating||null},comments:comments.results});
  }
  if (url.pathname==="/api/logout" && request.method==="POST") {
    const token=cookieValue(request,"ml_session");
    if(token) await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(await hash(token)).run();
    return new Response("{}",{headers:{...cors,"set-cookie":"ml_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"}});
  }
  const sessionUser=await currentUser(request,env);
  const user=bearerHeader?await authenticatedUser(request,env):sessionUser;
  const collectionResponse=await collectionRoutes(request,env,url,user);
  if(collectionResponse)return collectionResponse;
  const adminResponse = await adminTools(request,env,url,user);
  if(adminResponse) return adminResponse;

  if(url.pathname==="/api/watchlist" && request.method==="GET"){
    if(!user)return json({error:"برای مشاهده فهرست شخصی وارد حساب کاربری شوید."},401);
    const rows=await env.DB.prepare(`
      SELECT f.*,d.name AS director,w.status AS watchlist_status,w.is_favorite AS watchlist_favorite,w.created_at AS added_at,w.updated_at AS status_updated_at
      FROM user_watchlist w JOIN films f ON f.id=w.film_id
      LEFT JOIN directors d ON d.id=f.director_id
      WHERE w.user_id=?
      ORDER BY w.updated_at DESC,w.film_id DESC
      LIMIT 200
    `).bind(user.id).all();
    return json({items:await hydrateFilmList(env.DB,rows.results||[])});
  }
  const watchlistPath=url.pathname.match(/^\/api\/watchlist\/(\d+)$/);
  if(watchlistPath && ["GET","PUT","DELETE"].includes(request.method)){
    if(!user)return json({error:"برای مدیریت فهرست شخصی وارد حساب کاربری شوید."},401);
    const filmId=Number(watchlistPath[1]);
    if(!Number.isSafeInteger(filmId)||filmId<1)return json({error:"شناسه فیلم معتبر نیست."},400);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="GET"){
      const saved=await env.DB.prepare("SELECT status,is_favorite,created_at,updated_at FROM user_watchlist WHERE user_id=? AND film_id=?").bind(user.id,filmId).first();
      return json({saved:!!saved,status:saved?.status||null,is_favorite:!!saved?.is_favorite,added_at:saved?.created_at||null,updated_at:saved?.updated_at||null});
    }
    if(request.method==="DELETE"){
      await env.DB.batch([
        env.DB.prepare("DELETE FROM user_watchlist WHERE user_id=? AND film_id=?").bind(user.id,filmId),
        env.DB.prepare("DELETE FROM user_film_recommendation_states WHERE user_id=? AND film_id=?").bind(user.id,filmId)
      ]);
      return json({ok:true,saved:false});
    }
    const body=await request.json().catch(()=>null);
    const status=body?.status;
    const favorite=body?.is_favorite;
    if(status!==undefined && !["planned","watched","never"].includes(status))return json({error:"وضعیت فیلم معتبر نیست."},400);
    if(favorite!==undefined && typeof favorite!=="boolean")return json({error:"وضعیت علاقه‌مندی معتبر نیست."},400);
    if(favorite===true && status!=="watched"){
      const current=await env.DB.prepare("SELECT status FROM user_watchlist WHERE user_id=? AND film_id=?").bind(user.id,filmId).first();
      if((status||current?.status)!=="watched")return json({error:"فقط فیلم‌های تماشا‌شده را می‌توان مورد علاقه قرار داد."},400);
    }
    if(status!==undefined){
      await env.DB.prepare(`
        INSERT INTO user_watchlist(user_id,film_id,status,is_favorite) VALUES(?,?,?,?)
        ON CONFLICT(user_id,film_id) DO UPDATE SET
          status=excluded.status,
          is_favorite=CASE WHEN excluded.status='watched' THEN user_watchlist.is_favorite ELSE 0 END,
          updated_at=CURRENT_TIMESTAMP
      `).bind(user.id,filmId,status,0).run();
    }
    if(favorite!==undefined){
      await env.DB.prepare("UPDATE user_watchlist SET is_favorite=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND film_id=? AND status='watched'").bind(favorite?1:0,user.id,filmId).run();
      const saved=await env.DB.prepare("SELECT status,is_favorite FROM user_watchlist WHERE user_id=? AND film_id=?").bind(user.id,filmId).first();
      if(!saved || saved.status!=="watched")return json({error:"ابتدا وضعیت فیلم را «تماشا کرده‌ام» انتخاب کن."},400);
    }
    if(status===undefined && favorite===undefined)return json({error:"هیچ تغییری ارسال نشده است."},400);
    if(status==="never"){
      await env.DB.prepare("INSERT INTO user_film_recommendation_states(user_id,film_id,state) VALUES(?,?,'never') ON CONFLICT(user_id,film_id) DO UPDATE SET state='never',updated_at=CURRENT_TIMESTAMP").bind(user.id,filmId).run();
    }else if(status!==undefined){
      await env.DB.prepare("DELETE FROM user_film_recommendation_states WHERE user_id=? AND film_id=? AND state IN ('seen','never')").bind(user.id,filmId).run();
    }
    const current=await env.DB.prepare("SELECT status,is_favorite FROM user_watchlist WHERE user_id=? AND film_id=?").bind(user.id,filmId).first();
    return json({ok:true,saved:true,status:current?.status||status,is_favorite:!!current?.is_favorite});
  }
  if(url.pathname==="/api/v1/discovery/moods" && request.method==="GET"){
    const mood=url.searchParams.get("mood")||"mind";
    const moods={
      adrenaline:{label:"هیجان و آدرنالین",patterns:["action","thriller","crime","adventure","اکشن","هیجان","جنایی","ماجراجویی"]},
      mystery:{label:"رازآلود و معمایی",patterns:["mystery","thriller","crime","معمایی","رازآلود","جنایی","دلهره"]},
      mind:{label:"ذهنی و پیچیده",patterns:["science fiction","sci-fi","mystery","drama","علمی تخیلی","علمی‌تخیلی","معمایی","درام"]},
      dark:{label:"تاریک و دلهره‌آور",patterns:["horror","thriller","crime","ترسناک","دلهره","جنایی","وحشت"]},
      inspiring:{label:"الهام‌بخش",patterns:["biography","sport","drama","history","زندگی نامه","زندگی‌نامه","ورزشی","درام","تاریخی"]},
      adventure:{label:"ماجراجویی و خیال",patterns:["adventure","fantasy","action","ماجراجویی","فانتزی","اکشن"]}
    };
    const selected=moods[mood];
    if(!selected)return json({error:"حال‌وهوای انتخاب‌شده معتبر نیست."},400);
    const patterns=selected.patterns.map(value=>"%"+value.toLowerCase()+"%");
    const matchPlaceholders=patterns.map(()=> "LOWER(g.name) LIKE ?").join(" OR ");
    const personalExclusion=user ? `AND NOT EXISTS (
      SELECT 1 FROM user_watchlist w
      WHERE w.user_id=? AND w.film_id=f.id AND LOWER(TRIM(COALESCE(w.status,''))) IN ('planned','watched','never','seen','viewed')
    ) AND NOT EXISTS (
      SELECT 1 FROM user_film_recommendation_states s
      WHERE s.user_id=? AND s.film_id=f.id AND LOWER(TRIM(COALESCE(s.state,''))) IN ('seen','watched','viewed','never')
    )` : "";
    const rows=await env.DB.prepare(`
      SELECT f.*,d.name AS director
      FROM films f
      LEFT JOIN directors d ON d.id=f.director_id
      WHERE EXISTS(
        SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id
        WHERE fg.film_id=f.id AND (${matchPlaceholders})
      )
      ${personalExclusion}
      ORDER BY RANDOM()
      LIMIT 12
    `).bind(...patterns,...(user?[user.id,user.id]:[])).all();
    return json({mood,label:selected.label,items:await hydrateFilmList(env.DB,rows.results||[])});
  }
  const similarFilmPath=url.pathname.match(/^\/api\/v1\/films\/(\d+)\/similar$/);
  if(similarFilmPath && request.method==="GET"){
    const filmId=Number(similarFilmPath[1]);
    if(!Number.isSafeInteger(filmId)||filmId<1)return json({error:"شناسه فیلم معتبر نیست."},400);
    const source=await env.DB.prepare("SELECT id,director_id FROM films WHERE id=?").bind(filmId).first();
    if(!source)return json({error:"فیلم پیدا نشد."},404);
    const personalExclusion=user ? `AND NOT EXISTS (
      SELECT 1 FROM user_watchlist w
      WHERE w.user_id=? AND w.film_id=f.id AND LOWER(TRIM(COALESCE(w.status,''))) IN ('planned','watched','never','seen','viewed')
    ) AND NOT EXISTS (
      SELECT 1 FROM user_film_recommendation_states s
      WHERE s.user_id=? AND s.film_id=f.id AND LOWER(TRIM(COALESCE(s.state,''))) IN ('seen','watched','viewed','never')
    )` : "";
    const rows=await env.DB.prepare(`
      SELECT f.*,d.name AS director,
        (CASE WHEN ? IS NOT NULL AND f.director_id=? THEN 4 ELSE 0 END
          + (SELECT COUNT(*) FROM film_genres target JOIN film_genres source_genre ON source_genre.genre_id=target.genre_id WHERE target.film_id=f.id AND source_genre.film_id=?)*3
          + (SELECT COUNT(*) FROM film_actors target JOIN film_actors source_actor ON source_actor.actor_id=target.actor_id WHERE target.film_id=f.id AND source_actor.film_id=?)*2
        ) AS similarity_score
      FROM films f
      LEFT JOIN directors d ON d.id=f.director_id
      WHERE f.id<>? AND (
        (? IS NOT NULL AND f.director_id=?)
        OR EXISTS(SELECT 1 FROM film_genres target JOIN film_genres source_genre ON source_genre.genre_id=target.genre_id WHERE target.film_id=f.id AND source_genre.film_id=?)
        OR EXISTS(SELECT 1 FROM film_actors target JOIN film_actors source_actor ON source_actor.actor_id=target.actor_id WHERE target.film_id=f.id AND source_actor.film_id=?)
      )
      ${personalExclusion}
      ORDER BY similarity_score DESC,f.imdb_rating DESC,f.release_year DESC,f.id DESC
      LIMIT 8
    `).bind(source.director_id,source.director_id,filmId,filmId,filmId,source.director_id,source.director_id,filmId,filmId,...(user?[user.id,user.id]:[])).all();
    return json({items:await hydrateFilmList(env.DB,rows.results||[]),source_film_id:filmId});
  }
  if(url.pathname==="/api/recommendations/next" && request.method==="GET"){
    if(!can(user,"recommendations.use"))return json({error:"برای دریافت پیشنهاد فیلم ابتدا وارد حساب کاربری شوید."},401);
    const excludeId=Math.max(0,Number(url.searchParams.get("exclude"))||0);
    const film=await env.DB.prepare(`
      WITH eligible_films AS (
        SELECT f.*,d.name AS director,h.last_shown_at
        FROM films f
        LEFT JOIN directors d ON d.id=f.director_id
        LEFT JOIN user_film_recommendation_history h ON h.user_id=? AND h.film_id=f.id
        WHERE NOT EXISTS (
          SELECT 1 FROM user_film_recommendation_states s
          WHERE s.user_id=? AND s.film_id=f.id
            AND (LOWER(TRIM(COALESCE(s.state,''))) IN ('seen','watched','viewed','never') OR (s.state='skipped' AND s.updated_at>=datetime('now','-30 days')))
        )
        AND NOT EXISTS (
          SELECT 1 FROM user_watchlist w
          WHERE w.user_id=? AND w.film_id=f.id AND LOWER(TRIM(COALESCE(w.status,''))) IN ('planned','watched','never','seen','viewed')
        )
        AND (?=0 OR f.id<>?)
      ),
      fresh_films AS (
        SELECT * FROM eligible_films
        WHERE last_shown_at IS NULL OR last_shown_at<datetime('now','-7 days')
      ),
      candidate_pool AS (
        SELECT fresh_films.*,0 AS fallback_mode FROM fresh_films
        UNION ALL
        SELECT eligible_films.*,1 AS fallback_mode
        FROM eligible_films
        WHERE NOT EXISTS (SELECT 1 FROM fresh_films)
      ),
      candidate_films AS (
        SELECT * FROM candidate_pool
        ORDER BY fallback_mode,
          CASE WHEN fallback_mode=1 THEN COALESCE(last_shown_at,'0001-01-01') END ASC,
          RANDOM()
        LIMIT 60
      ),
      scored_films AS (
        SELECT candidate_films.*,
          (
            SELECT COALESCE(SUM(
              ((CASE WHEN seed.director_id IS NOT NULL AND seed.director_id=candidate_films.director_id THEN 4 ELSE 0 END)
              + (SELECT COUNT(*) FROM film_genres candidate_genre
                 JOIN film_genres seed_genre ON seed_genre.genre_id=candidate_genre.genre_id
                 WHERE candidate_genre.film_id=candidate_films.id AND seed_genre.film_id=seed.id)*3
              + (SELECT COUNT(*) FROM film_actors candidate_actor
                 JOIN film_actors seed_actor ON seed_actor.actor_id=candidate_actor.actor_id
                 WHERE candidate_actor.film_id=candidate_films.id AND seed_actor.film_id=seed.id)*2)
              * CASE WHEN seed_watchlist.is_favorite=1 THEN 1.5 ELSE 1 END
            ),0)
            FROM films seed
            LEFT JOIN user_watchlist seed_watchlist
              ON seed_watchlist.user_id=? AND seed_watchlist.film_id=seed.id AND seed_watchlist.status='watched'
            WHERE seed.id IN (
              SELECT film_id FROM film_ratings WHERE user_id=? AND rating>=7
              UNION
              SELECT film_id FROM user_watchlist WHERE user_id=? AND status='watched'
            ) AND seed.id<>candidate_films.id
          ) AS taste_score
        FROM candidate_films
      )
      SELECT * FROM scored_films
      ORDER BY CASE WHEN fallback_mode=1 THEN COALESCE(last_shown_at,'0001-01-01') END ASC,
        taste_score DESC,
        CASE WHEN taste_score>0 THEN imdb_rating ELSE 0 END DESC,
        RANDOM()
      LIMIT 1
    `).bind(user.id,user.id,user.id,excludeId,excludeId,user.id,user.id,user.id).first();
    if(!film)return json({film:null,message:"فعلاً فیلم تازه‌ای برای پیشنهاد باقی نمانده است."});
    await env.DB.prepare(`
      INSERT INTO user_film_recommendation_history(user_id,film_id,last_shown_at,shown_count)
      VALUES(?,?,CURRENT_TIMESTAMP,1)
      ON CONFLICT(user_id,film_id) DO UPDATE SET
        last_shown_at=CURRENT_TIMESTAMP,
        shown_count=user_film_recommendation_history.shown_count+1
    `).bind(user.id,film.id).run();
    const [item]=await hydrateFilmList(env.DB,[film]);
    return json({film:item});
  }
  const recommendationState=url.pathname.match(/^\/api\/recommendations\/(\d+)\/state$/);
  if(recommendationState && request.method==="POST"){
    if(!can(user,"recommendations.use"))return json({error:"برای ثبت وضعیت پیشنهاد ابتدا وارد حساب کاربری شوید."},401);
    const filmId=Number(recommendationState[1]),body=await request.json().catch(()=>null),state=body?.state;
    if(!["seen","skipped","never"].includes(state))return json({error:"وضعیت انتخاب‌شده معتبر نیست."},400);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(state==="skipped")return json({ok:true,state,watchlist_status:null});
    const watchlistStatus=state==="seen"?"watched":"never";
    await env.DB.prepare(`
      INSERT INTO user_watchlist(user_id,film_id,status,is_favorite) VALUES(?,?,?,0)
      ON CONFLICT(user_id,film_id) DO UPDATE SET
        status=excluded.status,
        is_favorite=CASE WHEN excluded.status='watched' THEN user_watchlist.is_favorite ELSE 0 END,
        updated_at=CURRENT_TIMESTAMP
    `).bind(user.id,filmId,watchlistStatus).run();
    await env.DB.prepare("DELETE FROM user_film_recommendation_states WHERE user_id=? AND film_id=?").bind(user.id,filmId).run();
    await env.DB.prepare("INSERT INTO user_film_recommendation_states(user_id,film_id,state) VALUES(?,?,?)").bind(user.id,filmId,state).run();
    return json({ok:true,state,watchlist_status:watchlistStatus});
  }
  const filmFeedbackPath=url.pathname.match(/^\/api\/films\/(\d+)\/(rating|comments)$/);
  if(filmFeedbackPath && ["PUT","POST"].includes(request.method)){
    const filmId=Number(filmFeedbackPath[1]),kind=filmFeedbackPath[2];
    if(!user)return json({error:"برای ثبت امتیاز یا نظر ابتدا با GitHub وارد شوید."},401);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    const body=await request.json().catch(()=>null);
    if(!body)return json({error:"داده ارسالی معتبر نیست."},400);
    if(kind==="rating" && request.method==="PUT"){
      const rating=Number(body.rating);
      if(!Number.isInteger(rating)||rating<1||rating>10)return json({error:"امتیاز باید عدد صحیحی بین ۱ تا ۱۰ باشد."},400);
      await env.DB.prepare("INSERT INTO film_ratings(film_id,user_id,rating) VALUES(?,?,?) ON CONFLICT(film_id,user_id) DO UPDATE SET rating=excluded.rating,updated_at=CURRENT_TIMESTAMP").bind(filmId,user.id,rating).run();
      const stats=await env.DB.prepare("SELECT ROUND(AVG(rating),1) AS average,COUNT(*) AS count FROM film_ratings WHERE film_id=?").bind(filmId).first();
      return json({ok:true,average:stats?.average,count:Number(stats?.count||0),mine:rating});
    }
    if(kind==="comments" && request.method==="POST"){
      const comment=typeof body.body==="string"?body.body.trim():"";
      if(comment.length<3||comment.length>2000)return json({error:"متن نظر باید بین ۳ تا ۲۰۰۰ کاراکتر باشد."},400);
      const recent=await env.DB.prepare("SELECT id FROM film_comments WHERE user_id=? AND created_at>=datetime('now','-30 seconds') LIMIT 1").bind(user.id).first();
      if(recent)return json({error:"برای ثبت نظر بعدی کمی صبر کنید."},429);
      const saved=await env.DB.prepare("INSERT INTO film_comments(film_id,user_id,body,status) VALUES(?,?,?,'pending')").bind(filmId,user.id,comment).run();
      return json({ok:true,id:saved.meta.last_row_id,message:"نظر شما پس از بررسی مدیر نمایش داده می‌شود."},201);
    }
  }
  if(url.pathname==="/api/admin/comments" && request.method==="GET"){
    if(!can(user,"comments.manage"))return json({error:"مجوز مدیریت نظرات را ندارید."},403);
    const status=url.searchParams.get("status")||"pending";
    if(!["pending","approved","rejected","all"].includes(status))return json({error:"وضعیت نظر معتبر نیست."},400);
    const rows=await env.DB.prepare("SELECT c.id,c.film_id,c.body,c.status,c.created_at,u.display_name,f.title_fa,f.title_original FROM film_comments c JOIN users u ON u.id=c.user_id JOIN films f ON f.id=c.film_id WHERE (?='all' OR c.status=?) ORDER BY CASE c.status WHEN 'pending' THEN 0 ELSE 1 END,c.created_at DESC LIMIT 200").bind(status,status).all();
    return json(rows.results);
  }
  const adminCommentPath=url.pathname.match(/^\/api\/admin\/comments\/(\d+)$/);
  if(adminCommentPath && ["PATCH","DELETE"].includes(request.method)){
    if(!can(user,"comments.manage"))return json({error:"مجوز مدیریت نظرات را ندارید."},403);
    const commentId=Number(adminCommentPath[1]),existing=await env.DB.prepare("SELECT id,film_id FROM film_comments WHERE id=?").bind(commentId).first();
    if(!existing)return json({error:"نظر پیدا نشد."},404);
    if(request.method==="DELETE"){
      await env.DB.prepare("DELETE FROM film_comments WHERE id=?").bind(commentId).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(existing.film_id,"comment_deleted:by:"+user.id).run();
      return json({ok:true});
    }
    const body=await request.json().catch(()=>null),status=body?.status;
    if(!["approved","rejected"].includes(status))return json({error:"وضعیت جدید باید تأیید یا رد باشد."},400);
    await env.DB.prepare("UPDATE film_comments SET status=?,moderated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,user.id,commentId).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(existing.film_id,"comment_"+status+":by:"+user.id).run();
    return json({ok:true,status});
  }
  if(url.pathname==="/api/v1/suggestions" && request.method==="GET"){
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریتی لازم است."},403);
    const type=url.searchParams.get("type"),q=(url.searchParams.get("q")||"").trim().slice(0,80),tables={genre:"genres",actor:"actors",director:"directors",award:"awards"},table=tables[type];
    if(!table)return json({error:"نوع پیشنهاد معتبر نیست."},400);
    const {results=[]}=await env.DB.prepare("SELECT name FROM "+table+" WHERE (?='' OR name LIKE '%'||?||'%') ORDER BY name COLLATE NOCASE LIMIT 15").bind(q,q).all();
    return json(results.map(x=>x.name));
  }
  const filmAwardsPath=url.pathname.match(/^\/api\/films\/(\d+)\/awards$/);
  if(filmAwardsPath && ["GET","PUT"].includes(request.method)){
    const filmId=Number(filmAwardsPath[1]);
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریت فیلم لازم است."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="GET"){
      const {results=[]}=await env.DB.prepare("SELECT aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=? ORDER BY fa.award_year DESC,aw.name,ac.name").bind(filmId).all();
      return json(results);
    }
    const body=await request.json().catch(()=>null),awards=normalizeAwards(body?.awards);
    if(awards===null)return json({error:"نام و سال هر جایزه الزامی است."},400);
    try{await replaceFilmAwards(env.DB,filmId,awards);await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(filmId,"awards_updated:by:"+user.id).run();return json({ok:true,count:awards.length});}
    catch{return json({error:"ذخیره جوایز انجام نشد."},400);}
  }
  const filmLinksPath=url.pathname.match(/^\/api\/films\/(\d+)\/links$/);
  if(filmLinksPath && ["GET","PUT"].includes(request.method)){
    const filmId=Number(filmLinksPath[1]);
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریت فیلم لازم است."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="GET"){
      const {results=[]}=await env.DB.prepare("SELECT id,title,quality,url,audio_type,sort_order FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(filmId).all();
      return json(results);
    }
    const body=await request.json().catch(()=>null),links=normalizeLinks(body?.links);
    if(links===null)return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    try{await replaceFilmLinks(env.DB,filmId,links);await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(filmId,"links_updated:by:"+user.id).run();return json({ok:true,count:links.length});}
    catch{return json({error:"ذخیره لینک‌ها انجام نشد."},400);}
  }
  const imageSourcePath=url.pathname.match(/^\/api\/films\/(\d+)\/images\/source$/);
  if(imageSourcePath && request.method==="POST"){
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"مجوز دریافت تصویر را ندارید."},403);
    const filmId=Number(imageSourcePath[1]);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    const body=await request.json().catch(()=>null);
    if(!body || typeof body.url!=="string")return json({error:"نشانی تصویر ارسال نشده است."},400);
    try{
      const image=await fetchRemoteImage(body.url);
      return new Response(image.bytes,{headers:{"content-type":image.mimeType,"cache-control":"no-store","x-content-type-options":"nosniff"}});
    }catch(error){return json({error:error.message||"دریافت تصویر ناموفق بود."},400)}
  }
  const imagePath=url.pathname.match(/^\/api\/films\/(\d+)\/images(?:\/(\d+))?(?:\/(primary))?$/);
  if(imagePath && ["POST","DELETE","PUT","PATCH"].includes(request.method)){
    const filmId=Number(imagePath[1]),imageId=Number(imagePath[2]||0);
    if(request.method==="POST" ? (!can(user,"films.create")&&!can(user,"films.update")) : !can(user,"films.update"))return json({error:"مجوز ثبت یا ویرایش تصویر فیلم را ندارید."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="POST" && !imageId){
      const form=await request.formData().catch(()=>null),file=form?.get("file");
      if(!file || typeof file.arrayBuffer!=="function")return json({error:"فایل تصویر ارسال نشده است."},400);
      if(file.size<1 || file.size>1800000)return json({error:"حجم تصویر بهینه‌شده باید حداکثر ۱.۸ مگابایت باشد."},400);
      const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
      const mime="image/webp",ext="webp";
      if(String.fromCharCode(...bytes.slice(0,4))!=="RIFF"||String.fromCharCode(...bytes.slice(8,12))!=="WEBP"||file.type!=="image/webp")return json({error:"تصویر باید ابتدا به WebP بهینه‌شده تبدیل شود."},400);
      const objectKey="films/"+filmId+"/"+randomToken()+"."+ext;
      const current=await env.DB.prepare("SELECT COUNT(*) AS total FROM film_images WHERE film_id=?").bind(filmId).first();
      const imageData=new Uint8Array(await file.arrayBuffer());
      const inserted=await env.DB.batch([
        env.DB.prepare("INSERT INTO film_images(film_id,object_key,mime_type,size_bytes,alt_text,is_primary,sort_order) VALUES(?,?,?,?,?,?,?)").bind(filmId,objectKey,mime,file.size,String(form.get("alt_text")||"").slice(0,200),Number(current?.total||0)===0?1:0,Number(current?.total||0)),
        env.DB.prepare("INSERT INTO film_image_blobs(object_key,data) VALUES(?,?)").bind(objectKey,imageData)
      ]);
      return json({id:inserted[0].meta.last_row_id,url:"/media/v2/"+objectKey,is_primary:Number(current?.total||0)===0},201);
    }
    const existingImage=await env.DB.prepare("SELECT id,object_key FROM film_images WHERE id=? AND film_id=?").bind(imageId,filmId).first();
    if(!existingImage)return json({error:"تصویر پیدا نشد."},404);
    if(request.method==="PATCH"){
      const body=await request.json().catch(()=>null),altText=String(body?.alt_text||"").trim(),sortOrder=Number(body?.sort_order);
      if(altText.length>200||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>1000)return json({error:"متن جایگزین یا ترتیب تصویر معتبر نیست."},400);
      await env.DB.prepare("UPDATE film_images SET alt_text=?,sort_order=? WHERE id=? AND film_id=?").bind(altText||null,sortOrder,imageId,filmId).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(filmId,"image_metadata_updated:by:"+user.id).run();
      return json({ok:true});
    }
    if(request.method==="DELETE"){
      await env.DB.prepare("DELETE FROM film_images WHERE id=?").bind(imageId).run();
      const primary=await env.DB.prepare("SELECT id FROM film_images WHERE film_id=? ORDER BY sort_order,id LIMIT 1").bind(filmId).first();
      if(primary)await env.DB.prepare("UPDATE film_images SET is_primary=1 WHERE id=?").bind(primary.id).run();
      return json({ok:true});
    }
    if(request.method==="PUT" && imagePath[3]==="primary"){
      await env.DB.prepare("UPDATE film_images SET is_primary=0 WHERE film_id=?").bind(filmId).run();
      await env.DB.prepare("UPDATE film_images SET is_primary=1 WHERE id=? AND film_id=?").bind(imageId,filmId).run();
      return json({ok:true});
    }
  }
  const tokenPath=url.pathname.match(/^\/api\/tokens(?:\/(\d+))?$/);
  if(tokenPath && ["GET","POST","DELETE"].includes(request.method)) {
    if(!sessionUser || !can(sessionUser,"users.roles.manage")) return json({error:"مدیریت توکن‌ها فقط با نشست مدیر مجاز است."},403);
    if(request.method==="GET") {
      const {results=[]}=await env.DB.prepare("SELECT id,name,token_prefix,scopes_json,created_at,expires_at,last_used_at,revoked_at FROM api_tokens WHERE user_id=? ORDER BY id DESC").bind(sessionUser.id).all();
      return json(results.map(item=>{let scopes=[];try{scopes=JSON.parse(item.scopes_json||"[]")}catch{};return {...item,scopes,scopes_json:undefined}}));
    }
    if(request.method==="POST") {
      const body=await request.json().catch(()=>null);
      const name=String(body?.name||"").trim().slice(0,80);
      const days=body?.expiresInDays===undefined?90:Number(body.expiresInDays);
      const allowedScopes=["films.create","films.update","films.delete"];
      const scopes=Array.isArray(body?.scopes)?[...new Set(body.scopes.map(x=>String(x)))]:[];
      if(!name || !Number.isInteger(days) || days<1 || days>365) return json({error:"نام توکن و مدت اعتبار ۱ تا ۳۶۵ روز الزامی است."},400);
      if(!scopes.length || scopes.some(scope=>!allowedScopes.includes(scope)||!sessionUser.permissions.includes(scope))) return json({error:"حداقل یک مجوز معتبر و در دسترس مدیر انتخاب کنید."},400);
      const rawToken="mlv1_"+randomToken();
      const now=Math.floor(Date.now()/1000), expiresAt=now+days*86400;
      const result=await env.DB.prepare("INSERT INTO api_tokens(user_id,name,token_prefix,token_hash,scopes_json,created_at,expires_at) VALUES(?,?,?,?,?,?,?)").bind(sessionUser.id,name,rawToken.slice(0,14),await hash(rawToken),JSON.stringify(scopes),now,expiresAt).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("api_token_created:"+result.meta.last_row_id+":by:"+sessionUser.id).run();
      return json({id:result.meta.last_row_id,name,token:rawToken,tokenPrefix:rawToken.slice(0,14),expiresAt,warning:"این توکن فقط همین یک‌بار نمایش داده می‌شود؛ آن را محرمانه نگه دارید."},201);
    }
    const tokenId=Number(tokenPath[1]);
    if(!tokenId) return json({error:"شناسه توکن معتبر نیست."},400);
    const existing=await env.DB.prepare("SELECT id FROM api_tokens WHERE id=? AND user_id=?").bind(tokenId,sessionUser.id).first();
    if(!existing) return json({error:"توکن پیدا نشد."},404);
    await env.DB.prepare("UPDATE api_tokens SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(Math.floor(Date.now()/1000),tokenId,sessionUser.id).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("api_token_revoked:"+tokenId+":by:"+sessionUser.id).run();
    return json({ok:true});
  }
  if(url.pathname==="/api/me" && request.method==="GET") {
    return json(user?{authenticated:true,user:{id:user.id,email:user.email,display_name:user.display_name},roles:user.roles,permissions:user.permissions}:{authenticated:false,roles:[],permissions:[]});
  }
  if(url.pathname==="/api/users" && request.method==="GET") {
    if(!can(user,"users.read")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,email,display_name FROM users ORDER BY id").all();
    const out=[];
    for(const item of results) {
      const assigned=await env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(item.id).all();
      out.push({...item,roles:assigned.results.map(x=>x.name)});
    }
    return json(out);
  }
  if(url.pathname==="/api/roles" && request.method==="GET") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,name,description FROM roles ORDER BY name").all();
    return json(results);
  }
  const roleAssignment=url.pathname.startsWith("/api/users/") && url.pathname.endsWith("/roles") ? url.pathname.slice("/api/users/".length,-"/roles".length) : null;
  if(roleAssignment && /^\d+$/.test(roleAssignment) && request.method==="PUT") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const targetId=Number(roleAssignment);
    const body=await request.json().catch(()=>null);
    if(!Array.isArray(body?.roles)) return json({error:"فهرست نقش‌ها معتبر نیست."},400);
    const names=[...new Set(body.roles.map(x=>String(x)))];
    if(names.length!==body.roles.length || names.some(x=>!x.trim())) return json({error:"فهرست نقش‌ها معتبر نیست."},400);
    for(const name of names) if(!await env.DB.prepare("SELECT id FROM roles WHERE name=?").bind(name).first()) return json({error:"نقش تعریف نشده است: "+name},400);
    const target=await env.DB.prepare("SELECT id,email FROM users WHERE id=?").bind(targetId).first();
    if(!target) return json({error:"کاربر پیدا نشد."},404);
    if(norm(target.email)===norm(env.OWNER_EMAIL) && !names.includes("Admin")) return json({error:"نقش Admin مالک اصلی قابل حذف نیست."},400);
    await env.DB.prepare("DELETE FROM user_roles WHERE user_id=?").bind(targetId).run();
    for(const name of names) {
      const role=await env.DB.prepare("SELECT id FROM roles WHERE name=?").bind(name).first();
      if(!role) return json({error:"نقش تعریف نشده است: "+name},400);
      await env.DB.prepare("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").bind(targetId,role.id).run();
    }
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("roles_updated:user:"+targetId+":by:"+user.id).run();
    return json({ok:true});
  }
  if(url.pathname.startsWith("/api/") && !user) return json({error:"ابتدا با حساب کاربری وارد شوید."},401);
  if(url.pathname==="/api/permissions" && request.method==="GET") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT name,description FROM permissions ORDER BY name").all();
    return json(results);
  }
  if(url.pathname==="/api/roles" && request.method==="POST") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const body=await request.json().catch(()=>null);
    const name=String(body?.name||"").trim();
    if(!/^[A-Za-z][A-Za-z0-9_-]{1,39}$/.test(name) || norm(name)==="admin") return json({error:"نام نقش معتبر نیست."},400);
    try {
      const result=await env.DB.prepare("INSERT INTO roles(name,description) VALUES(?,?)").bind(name,String(body?.description||"").slice(0,250)).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("role_created:"+name+":by:"+user.id).run();
      return json({id:result.meta.last_row_id,name},201);
    } catch { return json({error:"این نقش از قبل وجود دارد یا قابل ثبت نیست."},409); }
  }
  const rolePermissionPath=url.pathname.startsWith("/api/roles/") && url.pathname.endsWith("/permissions") ? url.pathname.slice("/api/roles/".length,-"/permissions".length) : null;
  if(rolePermissionPath && /^\d+$/.test(rolePermissionPath) && request.method==="PUT") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const roleId=Number(rolePermissionPath), body=await request.json().catch(()=>null);
    if(!Array.isArray(body?.permissions)) return json({error:"فهرست مجوزها معتبر نیست."},400);
    const names=[...new Set(body.permissions.map(x=>String(x)))];
    if(names.length!==body.permissions.length) return json({error:"فهرست مجوزها معتبر نیست."},400);
    const role=await env.DB.prepare("SELECT id,name FROM roles WHERE id=?").bind(roleId).first();
    if(!role) return json({error:"نقش پیدا نشد."},404);
    if(role.name==="Admin") return json({error:"مجوزهای نقش پایه Admin قابل تغییر نیست."},400);
    if(names.includes("users.roles.manage")) return json({error:"مجوز مدیریت نقش‌ها فقط برای نقش Admin قابل تخصیص است."},400);
    for(const name of names) if(!await env.DB.prepare("SELECT id FROM permissions WHERE name=?").bind(name).first()) return json({error:"مجوز تعریف نشده است: "+name},400);
    await env.DB.prepare("DELETE FROM role_permissions WHERE role_id=?").bind(roleId).run();
    for(const name of names) await env.DB.prepare("INSERT INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE name=?").bind(roleId,name).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("role_permissions_updated:"+role.name+":by:"+user.id).run();
    return json({ok:true});
  }
  if (request.method==="POST" && (url.pathname==="/api/films" || url.pathname==="/api/v1/films")) {
    if(!can(user,"films.create")) return json({error:"مجوز ثبت فیلم را ندارید."},403);
    const b=await request.json().catch(()=>null);
    if(!b) return json({error:"داده نامعتبر است."},400);
    if(!Array.isArray(b.genres)||!b.genres.every(x=>validText(x,80,true))||(b.actors!==undefined&&(!Array.isArray(b.actors)||!b.actors.every(x=>validText(x,120,true)))))return json({error:"ژانرها و بازیگران باید به‌صورت متن معتبر ارسال شوند."},400);
    const genres=uniqueNames(b.genres),actors=uniqueNames(b.actors),primary=String(b.primary_genre||genres[0]||"").trim(),links=normalizeLinks(b.links),awards=normalizeAwards(b.awards);
    const fieldError=validateFilmFields(b);if(fieldError)return json({error:fieldError},400);
    const tmdbId=b.tmdb_id==null||b.tmdb_id===""?null:Number(b.tmdb_id),tmdbVoteAverage=b.tmdb_vote_average==null||b.tmdb_vote_average===""?null:Number(b.tmdb_vote_average),tmdbVoteCount=b.tmdb_vote_count==null||b.tmdb_vote_count===""?null:Number(b.tmdb_vote_count);
    if(tmdbId!==null&&(!Number.isSafeInteger(tmdbId)||tmdbId<=0))return json({error:"شناسه TMDB معتبر نیست."},400);
    if(tmdbVoteAverage!==null&&(!Number.isFinite(tmdbVoteAverage)||tmdbVoteAverage<0||tmdbVoteAverage>10))return json({error:"امتیاز TMDB معتبر نیست."},400);
    if(tmdbVoteCount!==null&&(!Number.isSafeInteger(tmdbVoteCount)||tmdbVoteCount<0))return json({error:"تعداد رأی TMDB معتبر نیست."},400);
    if(!genres.length||norm(genres[0])!==norm(primary)) return json({error:"حداقل یک ژانر لازم است و ژانر اول باید ژانر اصلی باشد."},400);
    if(links===null) return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    if(awards===null)return json({error:"اطلاعات جوایز معتبر نیست؛ نام و سال جایزه الزامی است."},400);
    if(b.imdb_url) { try { const u=new URL(b.imdb_url); if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) throw new Error("invalid"); } catch { return json({error:"لینک IMDb معتبر نیست."},400); } }
    try {
      const director=String(b.director||"").trim(),directorId=director?await resolveNamedId(env.DB,"directors",director):null;
      const ins=await env.DB.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation,tmdb_id,tmdb_vote_average,tmdb_vote_count) VALUES(?,?,?,?,?,?,?,?,?,?,0,?,?,?)").bind(b.title_fa.trim(),b.title_original.trim(),Number(b.release_year),Number(b.imdb_rating),b.imdb_url||null,directorId,b.country||null,b.runtime_minutes||null,["yes","no","unknown"].includes(b.dubbed_fa)?b.dubbed_fa:"unknown",b.synopsis||null,tmdbId,tmdbVoteAverage,tmdbVoteCount).run();
      const id=ins.meta.last_row_id;
      await env.DB.prepare("INSERT OR IGNORE INTO film_image_backfill(film_id,status) VALUES(?, 'pending')").bind(id).run();
      for(let i=0;i<genres.length;i++){const entityId=await resolveNamedId(env.DB,"genres",genres[i]);await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,entityId,norm(genres[i])===norm(primary)?1:0).run();}
      for(let i=0;i<actors.length;i++){const entityId=await resolveNamedId(env.DB,"actors",actors[i]);await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,entityId,i+1).run();}
      await replaceFilmLinks(env.DB,id,links);
      await replaceFilmAwards(env.DB,id,awards);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"create").run();
      await invalidatePublicFilmFilters(url.origin);
      return json({id},201);
    } catch(e) { return json({error:String(e).includes("UNIQUE")?"این فیلم قبلاً ثبت شده است.":"ثبت فیلم انجام نشد."},400); }
  }
  if(filmById && request.method==="PUT"){
    if(!can(user,"films.update"))return json({error:"مجوز ویرایش فیلم را ندارید."},403);
    const id=Number(filmById[1]),b=await request.json().catch(()=>null);
    if(!b)return json({error:"داده نامعتبر است."},400);
    if(!Array.isArray(b.genres)||!b.genres.every(x=>validText(x,80,true))||(b.actors!==undefined&&(!Array.isArray(b.actors)||!b.actors.every(x=>validText(x,120,true)))))return json({error:"ژانرها و بازیگران باید به‌صورت متن معتبر ارسال شوند."},400);
    const genres=uniqueNames(b.genres),actors=uniqueNames(b.actors),primary=String(b.primary_genre||genres[0]||"").trim(),links=b.links===undefined?undefined:normalizeLinks(b.links),awards=b.awards===undefined?undefined:normalizeAwards(b.awards);
    const fieldError=validateFilmFields(b);if(fieldError)return json({error:fieldError},400);
    if(!genres.length||norm(genres[0])!==norm(primary))return json({error:"حداقل یک ژانر لازم است و ژانر اول باید ژانر اصلی باشد."},400);
    if(awards===null)return json({error:"اطلاعات جوایز معتبر نیست؛ نام و سال جایزه الزامی است."},400);if(links===null)return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    if(b.imdb_url){try{const u=new URL(b.imdb_url);if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname))throw new Error("invalid")}catch{return json({error:"لینک IMDb معتبر نیست."},400)}}
    const existing=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(id).first();if(!existing)return json({error:"فیلم پیدا نشد."},404);
    try{
      const director=String(b.director||"").trim(),directorId=director?await resolveNamedId(env.DB,"directors",director):null;
      const tmdbId=b.tmdb_id===undefined?null:(b.tmdb_id===""||b.tmdb_id===null?null:Number(b.tmdb_id)),tmdbVoteAverage=b.tmdb_vote_average===undefined?null:(b.tmdb_vote_average===""||b.tmdb_vote_average===null?null:Number(b.tmdb_vote_average)),tmdbVoteCount=b.tmdb_vote_count===undefined?null:(b.tmdb_vote_count===""||b.tmdb_vote_count===null?null:Number(b.tmdb_vote_count));
      if(tmdbId!==null&&(!Number.isSafeInteger(tmdbId)||tmdbId<=0))return json({error:"شناسه TMDB معتبر نیست."},400);
      if(tmdbVoteAverage!==null&&(!Number.isFinite(tmdbVoteAverage)||tmdbVoteAverage<0||tmdbVoteAverage>10))return json({error:"امتیاز TMDB معتبر نیست."},400);
      if(tmdbVoteCount!==null&&(!Number.isSafeInteger(tmdbVoteCount)||tmdbVoteCount<0))return json({error:"تعداد رأی TMDB معتبر نیست."},400);
      await env.DB.prepare("UPDATE films SET title_fa=?,title_original=?,release_year=?,imdb_rating=?,imdb_url=?,director_id=?,country=?,runtime_minutes=COALESCE(?,runtime_minutes),dubbed_fa=?,synopsis=?,tmdb_id=COALESCE(?,tmdb_id),tmdb_vote_average=COALESCE(?,tmdb_vote_average),tmdb_vote_count=COALESCE(?,tmdb_vote_count) WHERE id=?").bind(b.title_fa.trim(),b.title_original.trim(),Number(b.release_year),Number(b.imdb_rating),b.imdb_url||null,directorId,b.country||null,b.runtime_minutes||null,["yes","no","unknown"].includes(b.dubbed_fa)?b.dubbed_fa:"unknown",b.synopsis||null,tmdbId,tmdbVoteAverage,tmdbVoteCount,id).run();
       await env.DB.prepare("INSERT OR IGNORE INTO film_image_backfill(film_id,status) SELECT id,'pending' FROM films WHERE id=? AND NOT EXISTS(SELECT 1 FROM film_images WHERE film_id=?)").bind(id,id).run();
      await env.DB.prepare("DELETE FROM film_genres WHERE film_id=?").bind(id).run();
      await env.DB.prepare("DELETE FROM film_actors WHERE film_id=?").bind(id).run();
      for(let i=0;i<genres.length;i++){const entityId=await resolveNamedId(env.DB,"genres",genres[i]);await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,entityId,norm(genres[i])===norm(primary)?1:0).run();}
      for(let i=0;i<actors.length;i++){const entityId=await resolveNamedId(env.DB,"actors",actors[i]);await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,entityId,i+1).run();}
      if(links!==undefined)await replaceFilmLinks(env.DB,id,links);
      if(awards!==undefined)await replaceFilmAwards(env.DB,id,awards);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"update").run();await invalidatePublicFilmFilters(url.origin);return json({ok:true,id});
    }catch{return json({error:"ویرایش فیلم انجام نشد."},400)}
  }
  if(filmById && request.method==="DELETE"){
    if(!can(user,"films.delete"))return json({error:"مجوز حذف فیلم را ندارید."},403);
    const id=Number(filmById[1]),existing=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(id).first();if(!existing)return json({error:"فیلم پیدا نشد."},404);
    await env.DB.batch([env.DB.prepare("DELETE FROM film_genres WHERE film_id=?").bind(id),env.DB.prepare("DELETE FROM film_actors WHERE film_id=?").bind(id),env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"delete"),env.DB.prepare("DELETE FROM films WHERE id=?").bind(id)]);
    await invalidatePublicFilmFilters(url.origin);
    return json({ok:true});
  }
  return json({error:"مسیر پیدا نشد."},404);
}

export { api };
