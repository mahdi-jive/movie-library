const HTML = String.raw`<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>بانک فیلم</title><style>
*{box-sizing:border-box}body{margin:0;background:#f5f6fa;color:#202534;font-family:Tahoma,Arial,sans-serif}header{background:#17243a;color:white;padding:24px max(20px,calc((100% - 1100px)/2))}h1{margin:0 0 8px}main{max-width:1100px;margin:24px auto;padding:0 16px}.panel,.film{background:white;border:1px solid #e4e7ef;border-radius:12px;padding:16px;margin-bottom:14px}.filters{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}input,select,button,textarea{font:inherit;padding:11px;border:1px solid #d5d9e3;border-radius:8px;width:100%}button{background:#2457c5;color:white;border:0;cursor:pointer}.muted{color:#697386;font-size:13px}.films{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.film h3{margin:0 0 8px}.tag{display:inline-block;background:#edf2ff;color:#234a9d;border-radius:20px;padding:4px 8px;margin:3px;font-size:12px}.hidden{display:none}.row{display:flex;gap:8px;align-items:center}.row>*{flex:1}@media(max-width:650px){.filters{grid-template-columns:1fr}}
</style></head><body><header><h1>بانک اطلاعات فیلم</h1><div>مجموعه‌ای منتخب از فیلم‌های سینمایی برتر جهان</div></header><main><section class="panel"><div class="filters"><input id="q" placeholder="جستجوی عنوان، کارگردان، بازیگر یا ژانر"><select id="year"><option value="">همه سال‌ها</option></select><select id="genre"><option value="">همه ژانرها</option></select></div><div class="row" style="margin-top:10px"><select id="dub"><option value="">وضعیت دوبله: همه</option><option value="yes">دوبله دارد</option><option value="no">دوبله ندارد</option><option value="unknown">نامشخص</option></select><select id="sort"><option value="year">جدیدترین سال</option><option value="rating">بالاترین امتیاز</option><option value="title">عنوان</option></select></div></section><div id="count" class="muted"></div><section id="films" class="films"></section><section class="panel" style="margin-top:24px"><details><summary>ورود مدیر</summary><form id="login"><input type="password" id="password" placeholder="رمز عبور مدیر" required style="margin:10px 0"><button>ورود</button></form><div id="admin" class="hidden"><p>مدیریت محتوا</p><form id="add"><input name="title_fa" placeholder="عنوان فارسی" required><input name="title_original" placeholder="عنوان اصلی" required style="margin-top:8px"><div class="row" style="margin-top:8px"><input name="release_year" type="number" placeholder="سال" required><input name="imdb_rating" type="number" min="7" max="10" step=".1" placeholder="IMDb (حداقل ۷)" required></div><input name="director" placeholder="کارگردان" style="margin-top:8px"><input name="country" placeholder="کشور" style="margin-top:8px"><input name="genres" placeholder="ژانرها با ویرگول؛ ژانر اول اصلی" style="margin-top:8px"><input name="actors" placeholder="حداکثر دو بازیگر با ویرگول" style="margin-top:8px"><input name="imdb_url" placeholder="لینک IMDb" style="margin-top:8px"><select name="dubbed_fa" style="margin-top:8px"><option value="unknown">دوبله نامشخص</option><option value="yes">دوبله دارد</option><option value="no">دوبله ندارد</option></select><button style="margin-top:8px">ثبت فیلم</button></form><button id="logout" style="margin-top:8px;background:#596579">خروج مدیر</button></div><p id="msg" class="muted"></p></details></section></main><script>
const $=s=>document.querySelector(s);let films=[];const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function load(){const r=await fetch('/api/films');films=await r.json();const years=[...new Set(films.map(x=>x.release_year))].sort((a,b)=>b-a);$('#year').innerHTML='<option value="">همه سال‌ها</option>'+years.map(y=>'<option>'+y+'</option>').join('');const genres=[...new Set(films.flatMap(x=>x.genres||[]))].sort();$('#genre').innerHTML='<option value="">همه ژانرها</option>'+genres.map(g=>'<option>'+esc(g)+'</option>').join('');render()}
function render(){let a=films.filter(f=>(!$('#q').value||[f.title_fa,f.title_original,f.director,f.country,...(f.actors||[]),...(f.genres||[])].join(' ').toLowerCase().includes($('#q').value.toLowerCase()))&&(!$('#year').value||f.release_year==$('#year').value)&&(!$('#genre').value||(f.genres||[]).includes($('#genre').value))&&(!$('#dub').value||f.dubbed_fa===$('#dub').value));a.sort((x,y)=>$('#sort').value==='rating'?y.imdb_rating-x.imdb_rating:$('#sort').value==='title'?x.title_original.localeCompare(y.title_original):y.release_year-x.release_year);$('#count').textContent=a.length+' فیلم';$('#films').innerHTML=a.map(f=>'<article class="film"><h3>'+esc(f.title_fa)+'</h3><div class="muted">'+esc(f.title_original)+' · '+f.release_year+'</div><p>⭐ '+f.imdb_rating+' / 10 · '+esc(f.director||'کارگردان نامشخص')+'</p><div>'+ (f.genres||[]).map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div><p class="muted">بازیگران: '+esc((f.actors||[]).join('، ')||'نامشخص')+'</p><p class="muted">دوبله فارسی: '+({yes:'دارد',no:'ندارد',unknown:'نامشخص'}[f.dubbed_fa]||'نامشخص')+'</p>'+(f.imdb_url?'<a target="_blank" rel="noopener" href="'+esc(f.imdb_url)+'">صفحه IMDb</a>':'')+'</article>').join('')||'<div class="panel">هنوز فیلمی ثبت نشده است.</div>'}
['q','year','genre','dub','sort'].forEach(id=>$('#'+id).addEventListener('input',render));$('#login').onsubmit=async e=>{e.preventDefault();const r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:$('#password').value})});const d=await r.json();$('#msg').textContent=d.error||'ورود موفق';if(r.ok){$('#admin').classList.remove('hidden');$('#login').classList.add('hidden')}};
$('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});$('#admin').classList.add('hidden');$('#login').classList.remove('hidden')};
$('#add').onsubmit=async e=>{e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.release_year=Number(x.release_year);x.imdb_rating=Number(x.imdb_rating);x.genres=x.genres.split(/[،,]/).map(s=>s.trim()).filter(Boolean);x.primary_genre=x.genres[0];x.actors=x.actors.split(/[،,]/).map(s=>s.trim()).filter(Boolean).slice(0,2);x.is_animation=false;const r=await fetch('/api/films',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)});const d=await r.json();$('#msg').textContent=d.error||'فیلم ثبت شد';if(r.ok){e.target.reset();await load()}};
load();
</script></body></html>`;
const cors = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:cors});
const norm = s => String(s||"").trim().toLowerCase();
async function hash(value) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function session(request, env) {
  const token = (request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("ml_session="))?.slice(11);
  if (!token) return false;
  const row = await env.DB.prepare("SELECT id FROM admin_sessions WHERE id=? AND expires_at>?").bind(token, Math.floor(Date.now()/1000)).first();
  return !!row;
}
async function api(request, env, url) {
  if (request.method==="GET" && url.pathname==="/api/films") {
    const {results=[]} = await env.DB.prepare("SELECT * FROM films ORDER BY release_year DESC, imdb_rating DESC").all();
    const out=[];
    for (const f of results) {
      const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(f.id).all();
      const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(f.id).all();
      out.push({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name)});
    }
    return json(out);
  }
  if (request.method==="POST" && url.pathname==="/api/login") {
    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({error:"تنظیمات مدیر هنوز انجام نشده است."},503);
    const ip=request.headers.get("CF-Connecting-IP")||"unknown", ipHash=await hash(ip+env.SESSION_SECRET), now=Math.floor(Date.now()/1000);
    const attempt=await env.DB.prepare("SELECT * FROM login_attempts WHERE ip_hash=?").bind(ipHash).first();
    if (attempt && attempt.blocked_until>now) return json({error:"تلاش‌های زیاد؛ بعداً دوباره امتحان کنید."},429);
    const body=await request.json().catch(()=>({}));
    if (body.password!==env.ADMIN_PASSWORD) {
      const count=attempt && now-attempt.window_started<900 ? attempt.attempts+1 : 1;
      await env.DB.prepare("INSERT INTO login_attempts(ip_hash,attempts,window_started,blocked_until) VALUES(?,?,?,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,window_started=excluded.window_started,blocked_until=excluded.blocked_until").bind(ipHash,count,now,count>=5?now+900:0).run();
      return json({error:"رمز عبور اشتباه است."},401);
    }
    await env.DB.prepare("DELETE FROM login_attempts WHERE ip_hash=?").bind(ipHash).run();
    const token=crypto.randomUUID()+crypto.randomUUID();
    await env.DB.prepare("INSERT INTO admin_sessions(id,expires_at,created_at) VALUES(?,?,?)").bind(token,now+86400,now).run();
    return new Response(JSON.stringify({ok:true}),{headers:{...cors,"set-cookie":"ml_session="+token+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400"}});
  }
  if (url.pathname==="/api/logout" && request.method==="POST") {
    const token=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("ml_session="))?.slice(11);
    if(token) await env.DB.prepare("DELETE FROM admin_sessions WHERE id=?").bind(token).run();
    return new Response("{}",{headers:{...cors,"set-cookie":"ml_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"}});
  }
  if (url.pathname.startsWith("/api/") && !await session(request,env)) return json({error:"ابتدا وارد پنل مدیریت شوید."},401);
  if (request.method==="POST" && url.pathname==="/api/films") {
    const b=await request.json().catch(()=>null);
    if(!b) return json({error:"داده نامعتبر است."},400);
    const genres=[...new Set((b.genres||[]).map(x=>String(x).trim()).filter(Boolean))];
    const actors=[...new Set((b.actors||[]).map(x=>String(x).trim()).filter(Boolean))];
    if(!b.title_fa?.trim()||!b.title_original?.trim()||!Number.isInteger(b.release_year)||b.release_year<1895||b.release_year>2100) return json({error:"عنوان و سال انتشار معتبر الزامی است."},400);
    if(!Number.isFinite(b.imdb_rating)||b.imdb_rating<7||b.imdb_rating>10) return json({error:"امتیاز IMDb باید حداقل ۷ و حداکثر ۱۰ باشد."},400);
    if(b.is_animation===true) return json({error:"ثبت فیلم انیمیشنی مجاز نیست."},400);
    if(genres.length<1||genres.length>3||!b.primary_genre||norm(genres[0])!==norm(b.primary_genre)) return json({error:"یک تا سه ژانر لازم است و ژانر اول باید ژانر اصلی باشد."},400);
    if(["romance","romantic","عاشقانه"].includes(norm(b.primary_genre))) return json({error:"ژانر اصلی عاشقانه قابل قبول نیست."},400);
    if(actors.length>2) return json({error:"حداکثر دو بازیگر اصلی مجاز است."},400);
    if(b.imdb_url) { try { const u=new URL(b.imdb_url); if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) throw new Error("invalid"); } catch { return json({error:"لینک IMDb معتبر نیست."},400); } }
    try {
      const ins=await env.DB.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director,country,runtime_minutes,dubbed_fa,synopsis,is_animation) VALUES(?,?,?,?,?,?,?,?,?,?,0)").bind(b.title_fa.trim(),b.title_original.trim(),b.release_year,b.imdb_rating,b.imdb_url||null,b.director||null,b.country||null,b.runtime_minutes||null,["yes","no","unknown"].includes(b.dubbed_fa)?b.dubbed_fa:"unknown",b.synopsis||null).run();
      const id=ins.meta.last_row_id;
      for(let i=0;i<genres.length;i++){let g=await env.DB.prepare("SELECT id FROM genres WHERE name=?").bind(genres[i]).first();if(!g){const r=await env.DB.prepare("INSERT INTO genres(name) VALUES(?)").bind(genres[i]).run();g={id:r.meta.last_row_id}}await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,g.id,i===0?1:0).run()}
      for(let i=0;i<actors.length;i++){let a=await env.DB.prepare("SELECT id FROM actors WHERE name=?").bind(actors[i]).first();if(!a){const r=await env.DB.prepare("INSERT INTO actors(name) VALUES(?)").bind(actors[i]).run();a={id:r.meta.last_row_id}}await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,a.id,i+1).run()}
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"create").run();
      return json({id},201);
    } catch(e) { return json({error:String(e).includes("UNIQUE")?"این فیلم قبلاً ثبت شده است.":"ثبت فیلم انجام نشد."},400); }
  }
  return json({error:"مسیر پیدا نشد."},404);
}
export default { async fetch(request,env) {
  const url=new URL(request.url);
  if(request.method==="OPTIONS") return new Response(null,{status:204});
  if(url.pathname.startsWith("/api/")) return api(request,env,url);
  if(url.pathname==="/" && request.method==="GET") return new Response(HTML,{headers:{"content-type":"text/html; charset=utf-8","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
  return new Response("Not found",{status:404});
}};
