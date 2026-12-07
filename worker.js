const HTML = String.raw`<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#101827"><title>بانک فیلم | CineVault</title>
<style>
:root{color-scheme:light;--bg:#f4f6fb;--surface:#fff;--ink:#172033;--muted:#758097;--line:#e6eaf2;--primary:#5367e8;--primary-dark:#4052cf;--navy:#101827;--soft:#eef1ff;--radius:18px;--shadow:0 12px 36px rgba(24,38,70,.07)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:Vazirmatn,Tahoma,Arial,sans-serif;line-height:1.7}button,input,select{font:inherit}button{cursor:pointer}a{color:var(--primary);text-decoration:none}
.topbar{background:linear-gradient(120deg,#101827,#1d2b48);color:#fff;padding:22px max(20px,calc((100% - 1180px)/2));}
.top-inner{max-width:1180px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:20px}.brand{display:flex;align-items:center;gap:14px}.brand-mark{width:46px;height:46px;border-radius:15px;background:linear-gradient(145deg,#7182ff,#4556d8);display:grid;place-items:center;font-size:23px;box-shadow:0 8px 20px #111a3d}.brand h1{font-size:21px;margin:0;font-weight:800;letter-spacing:-.4px}.brand p{margin:2px 0 0;color:#bac4d8;font-size:13px}.btn{border:0;border-radius:12px;padding:11px 18px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:.18s}.btn-primary{background:var(--primary);color:#fff;box-shadow:0 6px 16px #5367e833}.btn-primary:hover{background:var(--primary-dark);transform:translateY(-1px)}.btn-ghost{background:#ffffff14;color:#fff;border:1px solid #ffffff2b}.btn-ghost:hover{background:#ffffff24}
.container{max-width:1180px;margin:32px auto;padding:0 20px}.intro{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:20px}.intro h2{margin:0;font-size:23px;letter-spacing:-.5px}.intro p{margin:5px 0 0;color:var(--muted);font-size:14px}.surface{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}.filter-panel{padding:18px;margin-bottom:18px}.filters{display:grid;grid-template-columns:minmax(240px,2fr) 1fr 1fr;gap:12px}.filter-bottom{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.field{width:100%;min-width:0;border:1px solid #dfe4ee;background:#fff;color:var(--ink);border-radius:11px;padding:12px 14px;outline:none;transition:border-color .15s,box-shadow .15s}.field:focus{border-color:#8794f2;box-shadow:0 0 0 3px #5367e81c}.field::placeholder{color:#9aa3b5}
.results-head{display:flex;align-items:center;justify-content:space-between;margin:18px 2px 12px;color:var(--muted);font-size:13px}.films{display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:16px}.film{padding:18px;transition:transform .18s,box-shadow .18s}.film:hover{transform:translateY(-3px);box-shadow:0 16px 36px rgba(24,38,70,.1)}.film h3{margin:0 0 5px;font-size:17px}.film .original{color:var(--muted);font-size:13px}.film .rating{font-weight:800;color:#b7791f}.film p{margin:12px 0 8px;font-size:13px}.tags{display:flex;flex-wrap:wrap;gap:6px}.tag{background:var(--soft);color:#4d5dd0;border-radius:8px;padding:4px 9px;font-size:11px}.film-meta{color:var(--muted);font-size:12px}
.empty{grid-column:1/-1;text-align:center;padding:56px 20px}.empty-icon{width:64px;height:64px;margin:0 auto 14px;border-radius:20px;background:#eef1ff;color:#5367e8;display:grid;place-items:center;font-size:28px}.empty h3{margin:0 0 5px}.empty p{color:var(--muted);margin:0;font-size:13px}
.admin-panel{margin-top:24px;padding:22px}.admin-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.admin-head h3{margin:0;font-size:18px}.admin-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.admin-form .wide{grid-column:1/-1}.admin-actions{display:flex;gap:10px;align-items:center}.hidden{display:none!important}.muted{color:var(--muted);font-size:13px}
dialog{border:0;padding:0;border-radius:22px;width:min(440px,calc(100% - 28px));box-shadow:0 24px 80px #0b142c55;color:var(--ink)}dialog::backdrop{background:#101827a8;backdrop-filter:blur(4px)}.login-card{padding:28px}.login-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.login-icon{width:48px;height:48px;border-radius:15px;background:var(--soft);color:var(--primary);display:grid;place-items:center;font-size:22px}.close-btn{border:0;background:#f1f3f8;color:#68738a;border-radius:10px;width:34px;height:34px;font-size:20px}.login-card h2{margin:18px 0 3px;font-size:21px}.login-card .sub{margin:0 0 22px;color:var(--muted);font-size:13px}.login-card label,.admin-form label{display:block;font-size:12px;font-weight:700;margin-bottom:6px}.login-field{margin-bottom:14px}.login-card .btn{width:100%;margin-top:5px;padding:13px}.login-message{min-height:22px;margin:12px 0 0;text-align:center}
@media(max-width:720px){.topbar{padding:16px 18px}.top-inner{align-items:flex-start}.brand{gap:10px}.brand-mark{width:40px;height:40px;border-radius:13px}.brand h1{font-size:17px}.brand p{font-size:11px}.btn{padding:10px 12px;font-size:12px}.container{margin:22px auto;padding:0 14px}.intro h2{font-size:20px}.filters{grid-template-columns:1fr}.filter-bottom{grid-template-columns:1fr 1fr}.filter-panel{padding:13px}.films{grid-template-columns:1fr}.admin-form{grid-template-columns:1fr}.admin-form .wide{grid-column:auto}.admin-panel{padding:16px}}
@media(max-width:390px){.brand p{display:none}.top-inner{align-items:center}.filter-bottom{grid-template-columns:1fr}.intro{align-items:flex-start;flex-direction:column}}
</style></head>
<body>
<header class="topbar"><div class="top-inner"><div class="brand"><div class="brand-mark">▣</div><div><h1>بانک اطلاعات فیلم</h1><p>مجموعه‌ای منتخب از سینمای جهان</p></div></div><button class="btn btn-ghost" id="open-login" type="button">♙ ورود</button></div></header>
<main class="container">
<section class="intro"><div><h2>کشف فیلم‌های برتر</h2><p>جستجو و مرور فیلم‌ها بر اساس سال، ژانر و امتیاز</p></div></section>
<section class="surface filter-panel"><div class="filters"><input class="field" id="q" placeholder="⌕  جستجوی عنوان، کارگردان، بازیگر یا ژانر"><select class="field" id="year"><option value="">همه سال‌ها</option></select><select class="field" id="genre"><option value="">همه ژانرها</option></select></div><div class="filter-bottom"><select class="field" id="dub"><option value="">وضعیت دوبله: همه</option><option value="yes">دوبله دارد</option><option value="no">دوبله ندارد</option><option value="unknown">نامشخص</option></select><select class="field" id="sort"><option value="year">مرتب‌سازی: جدیدترین سال</option><option value="rating">بالاترین امتیاز</option><option value="title">عنوان</option></select></div></section>
<div class="results-head"><span id="count">در حال بارگذاری...</span><span>IMDb 7.0+</span></div><section id="films" class="films"></section>
<section id="admin" class="surface admin-panel hidden"><div class="admin-head"><div><h3>مدیریت محتوای فیلم‌ها</h3><div class="muted">افزودن فیلم جدید به کتابخانه</div></div><button id="logout" class="btn" style="background:#eef0f5;color:#596579">خروج</button></div>
<form id="add" class="admin-form">
<div><label>عنوان فارسی</label><input class="field" name="title_fa" placeholder="عنوان فارسی فیلم" required></div><div><label>عنوان اصلی</label><input class="field" name="title_original" placeholder="Original title" required></div>
<div><label>سال انتشار</label><input class="field" name="release_year" type="number" placeholder="2024" required></div><div><label>امتیاز IMDb</label><input class="field" name="imdb_rating" type="number" min="7" max="10" step=".1" placeholder="7.5" required></div>
<div><label>کارگردان</label><input class="field" name="director" placeholder="نام کارگردان"></div><div><label>کشور</label><input class="field" name="country" placeholder="کشور سازنده"></div>
<div class="wide"><label>ژانرها</label><input class="field" name="genres" placeholder="ژانرها با ویرگول؛ ژانر اول اصلی" required></div><div class="wide"><label>بازیگران اصلی</label><input class="field" name="actors" placeholder="حداکثر دو بازیگر با ویرگول"></div>
<div class="wide"><label>لینک IMDb</label><input class="field" name="imdb_url" placeholder="https://www.imdb.com/title/tt..."></div><div><label>وضعیت دوبله فارسی</label><select class="field" name="dubbed_fa"><option value="unknown">نامشخص</option><option value="yes">دارد</option><option value="no">ندارد</option></select></div>
<div class="wide admin-actions"><button class="btn btn-primary" type="submit">＋ ثبت فیلم</button><span id="msg" class="muted" role="status"></span></div>
</form></section>
</main>
<dialog id="login-dialog"><div class="login-card"><div class="login-top"><div class="login-icon">♙</div><button type="button" class="close-btn" id="close-login" aria-label="بستن">×</button></div><h2>ورود</h2><p class="sub">برای ادامه با حساب GitHub خود وارد شوید.</p><a class="btn btn-primary" style="width:100%;margin-top:4px;padding:13px" href="/auth/github">ورود با GitHub</a><p class="sub" style="text-align:center;margin:14px 0 0">فقط حساب GitHub متصل به ایمیل مالک سایت مجاز است.</p><p id="login-msg" class="login-message muted" role="status"></p></div></dialog>
<script>
const $=s=>document.querySelector(s);let films=[];const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dialog=$('#login-dialog');$('#open-login').onclick=()=>dialog.showModal();$('#close-login').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});const authError=new URLSearchParams(location.search).get('auth');if(authError==='github_failed'){$('#login-msg').textContent='ورود با GitHub ناموفق بود؛ دسترسی حساب را بررسی کنید.';dialog.showModal();history.replaceState({},'',location.pathname)}
async function checkAuth(){
 try {
  const response=await fetch('/api/me');
  const data=await response.json();
  if(response.ok && data.authenticated && data.permissions.includes('films.create')) $('#admin').classList.remove('hidden');
  else {
   $('#admin').classList.add('hidden');
   if(response.ok && data.authenticated) { $('#login-msg').textContent='ورود انجام شد؛ برای این حساب هنوز نقشی تخصیص داده نشده است.'; dialog.showModal(); }
  }
 } catch { $('#admin').classList.add('hidden'); }
}
async function load(){try{const r=await fetch('/api/films');if(!r.ok)throw new Error('دریافت اطلاعات ناموفق بود');films=await r.json();const years=[...new Set(films.map(x=>x.release_year))].sort((a,b)=>b-a);$('#year').innerHTML='<option value="">همه سال‌ها</option>'+years.map(y=>'<option>'+y+'</option>').join('');const genres=[...new Set(films.flatMap(x=>x.genres||[]))].sort();$('#genre').innerHTML='<option value="">همه ژانرها</option>'+genres.map(g=>'<option>'+esc(g)+'</option>').join('');render();await checkAuth()}catch(e){$('#count').textContent='خطا در دریافت اطلاعات';$('#films').innerHTML='<div class="surface empty"><h3>ارتباط با سرور برقرار نشد</h3><p>لطفاً صفحه را دوباره بارگذاری کنید.</p></div>'}}
function render(){let a=films.filter(f=>(!$('#q').value||[f.title_fa,f.title_original,f.director,f.country,...(f.actors||[]),...(f.genres||[])].join(' ').toLowerCase().includes($('#q').value.toLowerCase()))&&(!$('#year').value||f.release_year==$('#year').value)&&(!$('#genre').value||(f.genres||[]).includes($('#genre').value))&&(!$('#dub').value||f.dubbed_fa===$('#dub').value));a.sort((x,y)=>$('#sort').value==='rating'?y.imdb_rating-x.imdb_rating:$('#sort').value==='title'?x.title_original.localeCompare(y.title_original):y.release_year-x.release_year);$('#count').textContent=a.length+' فیلم';$('#films').innerHTML=a.map(f=>'<article class="surface film"><h3>'+esc(f.title_fa)+'</h3><div class="original">'+esc(f.title_original)+' · '+f.release_year+'</div><p><span class="rating">★ '+f.imdb_rating+' / 10</span> <span class="film-meta"> · '+esc(f.director||'کارگردان نامشخص')+'</span></p><div class="tags">'+(f.genres||[]).map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div><p class="film-meta">بازیگران: '+esc((f.actors||[]).join('، ')||'نامشخص')+'</p><p class="film-meta">دوبله فارسی: '+({yes:'دارد',no:'ندارد',unknown:'نامشخص'}[f.dubbed_fa]||'نامشخص')+'</p>'+(f.imdb_url?'<a target="_blank" rel="noopener" href="'+esc(f.imdb_url)+'">مشاهده در IMDb ↗</a>':'')+'</article>').join('')||'<div class="surface empty"><div class="empty-icon">⌕</div><h3>هنوز فیلمی ثبت نشده است</h3><p>با تغییر فیلترها دوباره جستجو کنید یا بعداً به این بخش سر بزنید.</p></div>'}
['q','year','genre','dub','sort'].forEach(id=>$('#'+id).addEventListener('input',render));

$('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});$('#admin').classList.add('hidden')};
$('#add').onsubmit=async e=>{e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.release_year=Number(x.release_year);x.imdb_rating=Number(x.imdb_rating);x.genres=x.genres.split(/[،,]/).map(s=>s.trim()).filter(Boolean);x.primary_genre=x.genres[0];x.actors=x.actors.split(/[،,]/).map(s=>s.trim()).filter(Boolean).slice(0,2);x.is_animation=false;const r=await fetch('/api/films',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)});const d=await r.json();$('#msg').textContent=d.error||'فیلم با موفقیت ثبت شد';if(r.ok){e.target.reset();await load()}};
load();
</script></body></html>`;
const cors = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:cors});
const norm = s => String(s||"").trim().toLowerCase();
async function hash(value) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function currentUser(request, env) {
  const token = cookieValue(request,"ml_session");
  if (!token) return null;
  const tokenHash = await hash(token);
  const row = await env.DB.prepare("SELECT u.id,u.auth_provider,u.provider_user_id,u.email,u.display_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?").bind(tokenHash,Math.floor(Date.now()/1000)).first();
  if (!row) return null;
  const roles=await env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(row.id).all();
  const permissions=await env.DB.prepare("SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? ORDER BY p.name").bind(row.id).all();
  return {...row,roles:roles.results.map(x=>x.name),permissions:permissions.results.map(x=>x.name)};
}
const can=(user,permission)=>!!user && user.permissions.includes(permission);
function cookieValue(request, name) {
  return (request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1) || "";
}
function randomToken() {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function authFailure(message, status=400) {
  return new Response(message, {status, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
}
async function githubAuth(request, env, url) {
  const redirectUri=env.GITHUB_REDIRECT_URI;
  if(!redirectUri) return authFailure("نشانی بازگشت OAuth تنظیم نشده است.",503);
  const appOrigin=new URL(redirectUri).origin;
  const clearState="gh_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=0";
  if(url.pathname==="/auth/github" && request.method==="GET") {
    if(!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return authFailure("تنظیمات ورود GitHub کامل نیست.",503);
    const state=randomToken();
    const authorize=new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id",env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri",redirectUri);
    authorize.searchParams.set("scope","read:user user:email");
    authorize.searchParams.set("state",state);
    return new Response(null,{status:302,headers:{
      "location":authorize.toString(),
      "cache-control":"no-store",
      "set-cookie":"gh_oauth_state="+state+"; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=600"
    }});
  }
  if(url.pathname==="/auth/github/callback" && request.method==="GET") {
    const expected=cookieValue(request,"gh_oauth_state");
    const received=url.searchParams.get("state")||"";
    if(!expected || !received || expected!==received) return new Response("درخواست ورود معتبر نیست. دوباره تلاش کنید.",{status:400,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    if(url.searchParams.has("error") || !url.searchParams.get("code")) return new Response("ورود GitHub لغو شد یا مجوز داده نشد.",{status:401,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    if(!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return new Response("تنظیمات OAuth کامل نیست.",{status:503,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    try {
      const tokenResponse=await fetch("https://github.com/login/oauth/access_token",{
        method:"POST",
        headers:{"accept":"application/json","content-type":"application/json"},
        body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code:url.searchParams.get("code"),redirect_uri:redirectUri})
      });
      const tokenData=await tokenResponse.json();
      if(!tokenResponse.ok || !tokenData.access_token) throw new Error("token_exchange_failed");
      const ghHeaders={"authorization":"Bearer "+tokenData.access_token,"accept":"application/vnd.github+json","x-github-api-version":"2022-11-28","user-agent":"movie-library"};
      const [userResponse,emailResponse]=await Promise.all([
        fetch("https://api.github.com/user",{headers:ghHeaders}),
        fetch("https://api.github.com/user/emails",{headers:ghHeaders})
      ]);
      if(!userResponse.ok || !emailResponse.ok) throw new Error("github_profile_failed");
      const [githubUser,emails]=await Promise.all([userResponse.json(),emailResponse.json()]);
      const verifiedEmails=Array.isArray(emails)?emails.filter(e=>e.verified===true):[];
      const primaryEmail=verifiedEmails.find(e=>e.primary===true)||verifiedEmails[0];
      if(!primaryEmail) throw new Error("verified_email_missing");
      const email=norm(primaryEmail.email);
      const displayName=String(githubUser.name||githubUser.login||"").slice(0,160);
      let account=await env.DB.prepare("SELECT id FROM users WHERE auth_provider='github' AND provider_user_id=?").bind(String(githubUser.id)).first();
      if(account) {
        await env.DB.prepare("UPDATE users SET email=?,display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(email,displayName,account.id).run();
      } else {
        const created=await env.DB.prepare("INSERT INTO users(auth_provider,provider_user_id,email,display_name) VALUES('github',?,?,?)").bind(String(githubUser.id),email,displayName).run();
        account={id:created.meta.last_row_id};
      }
      if(norm(env.OWNER_EMAIL) && email===norm(env.OWNER_EMAIL)) {
        const adminRole=await env.DB.prepare("SELECT id FROM roles WHERE name='Admin'").first();
        if(adminRole) await env.DB.prepare("INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES(?,?)").bind(account.id,adminRole.id).run();
      }
      const now=Math.floor(Date.now()/1000), sessionToken=randomToken()+randomToken();
      await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),account.id,now+86400,now).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("github_login:"+String(githubUser.id||"unknown")).run();
      const responseHeaders=new Headers({"location":appOrigin+"/","cache-control":"no-store"});
      responseHeaders.append("set-cookie",clearState);
      responseHeaders.append("set-cookie","ml_session="+sessionToken+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400");
      return new Response(null,{status:302,headers:responseHeaders});
    } catch(e) {
      return new Response("احراز هویت GitHub انجام نشد. کمی بعد دوباره تلاش کنید.",{status:502,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    }
  }
  return null;
}
async function api(request, env, url) {
  if (["POST","PUT","PATCH","DELETE"].includes(request.method) && request.headers.get("Origin") !== new URL(request.url).origin) return json({error:"درخواست نامعتبر است."},403);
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
  if (url.pathname==="/api/logout" && request.method==="POST") {
    const token=cookieValue(request,"ml_session");
    if(token) await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(await hash(token)).run();
    return new Response("{}",{headers:{...cors,"set-cookie":"ml_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"}});
  }
  const user=await currentUser(request,env);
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
    if(role.name==="Admin") return json({error:"مجوزهای نقش پایه Admin قابل تغییر نیست."},400);\n    if(names.includes("users.roles.manage")) return json({error:"مجوز مدیریت نقش‌ها فقط برای نقش Admin قابل تخصیص است."},400);
    for(const name of names) if(!await env.DB.prepare("SELECT id FROM permissions WHERE name=?").bind(name).first()) return json({error:"مجوز تعریف نشده است: "+name},400);
    await env.DB.prepare("DELETE FROM role_permissions WHERE role_id=?").bind(roleId).run();
    for(const name of names) await env.DB.prepare("INSERT INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE name=?").bind(roleId,name).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("role_permissions_updated:"+role.name+":by:"+user.id).run();
    return json({ok:true});
  }
  if (request.method==="POST" && url.pathname==="/api/films") {
    if(!can(user,"films.create")) return json({error:"مجوز ثبت فیلم را ندارید."},403);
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
  if(url.pathname==="/auth/github" || url.pathname==="/auth/github/callback") { const authResponse=await githubAuth(request,env,url); if(authResponse) return authResponse; }
  if(url.pathname.startsWith("/api/")) return api(request,env,url);
  if(url.pathname==="/" && request.method==="GET") return new Response(HTML,{headers:{"content-type":"text/html; charset=utf-8","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
  return new Response("Not found",{status:404});
}};
