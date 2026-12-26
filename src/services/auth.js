import { json, norm } from "../lib/http.js";
import { getSetting } from "./settings.js";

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
  const [roles, permissions] = await Promise.all([
    env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(row.id).all(),
    env.DB.prepare("SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? ORDER BY p.name").bind(row.id).all()
  ]);
  return {...row,roles:roles.results.map(x=>x.name),permissions:permissions.results.map(x=>x.name)};
}
async function authenticatedUser(request,env) {
  const auth=request.headers.get("Authorization")||"";
  if(!auth) return currentUser(request,env);
  const match=auth.match(/^Bearer\s+(mlv1_[A-Za-z0-9_-]+)$/i);
  if(!match) return null;
  const tokenHash=await hash(match[1]), now=Math.floor(Date.now()/1000);
  const token=await env.DB.prepare("SELECT user_id,scopes_json FROM api_tokens WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?").bind(tokenHash,now).first();
  if(!token) return null;
  await env.DB.prepare("UPDATE api_tokens SET last_used_at=? WHERE token_hash=?").bind(now,tokenHash).run();
  const row=await env.DB.prepare("SELECT id,auth_provider,provider_user_id,email,display_name FROM users WHERE id=?").bind(token.user_id).first();
  if(!row) return null;
  const [roles, permissions] = await Promise.all([
    env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(row.id).all(),
    env.DB.prepare("SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? ORDER BY p.name").bind(row.id).all()
  ]);
  let scopes=[];try{scopes=JSON.parse(token.scopes_json||"[]")}catch{}
  const scopedPermissions=permissions.results.map(x=>x.name).filter(name=>scopes.includes(name));
  return {...row,roles:roles.results.map(x=>x.name),permissions:scopedPermissions,tokenScopes:scopes};
}
const can=(user,permission)=>!!user && user.permissions.includes(permission);
function cookieValue(request, name) {
  return (request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1) || "";
}
function randomToken() {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function authFailure(message, status=400, extraHeaders={}) {
  return new Response(message, {status, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store",...extraHeaders}});
}
async function checkLoginRateLimit(request, env) {
  const now=Math.floor(Date.now()/1000);
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const dailyKey=await hash(ip+":"+Math.floor(now/86400));
  await env.DB.prepare(
    "INSERT INTO auth_rate_limits(key_hash,window_started_at,attempts,blocked_until,updated_at) VALUES(?,?,1,0,?) " +
    "ON CONFLICT(key_hash) DO UPDATE SET " +
    "attempts=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN 1 ELSE MIN(auth_rate_limits.attempts+1,11) END, " +
    "window_started_at=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END, " +
    "blocked_until=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN 0 WHEN auth_rate_limits.attempts>=10 THEN auth_rate_limits.window_started_at+900 ELSE auth_rate_limits.blocked_until END, " +
    "updated_at=excluded.updated_at"
  ).bind(dailyKey,now,now).run();
  const row=await env.DB.prepare("SELECT blocked_until FROM auth_rate_limits WHERE key_hash=?").bind(dailyKey).first();
  const retryAfter=Math.max(0,Number(row?.blocked_until||0)-now);
  return {allowed:retryAfter===0,retryAfter};
}

async function derivePassword(password, salt, iterations=310000) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations}, key, 256);
  return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function bytesFromHex(value) {
  return new Uint8Array((value.match(/.{2}/g)||[]).map(x=>parseInt(x,16)));
}
function constantTimeEqual(a,b) {
  const left=bytesFromHex(a),right=bytesFromHex(b);
  let diff=left.length^right.length;
  for(let i=0;i<Math.max(left.length,right.length);i++) diff|=(left[i]||0)^(right[i]||0);
  return diff===0;
}
async function createPasswordCredential(password) {
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iterations=310000;
  return {salt:[...salt].map(x=>x.toString(16).padStart(2,"0")).join(""),hash:await derivePassword(password,salt,iterations),iterations};
}
async function emailPasswordAuth(request, env) {
  const fail=(message,status=400,headers={})=>new Response(JSON.stringify({error:message}),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
  if(request.method!=="POST") return fail("روش درخواست پشتیبانی نمی‌شود.",405);
  const origin=request.headers.get("Origin");
  if(origin!==new URL(request.url).origin) return fail("درخواست نامعتبر است.",403);
  const rate=await checkLoginRateLimit(request,env);
  if(!rate.allowed) return fail("تعداد تلاش‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",429,{"retry-after":String(rate.retryAfter)});
  let body;
  try { body=await request.json(); } catch { return fail("اطلاعات ورود معتبر نیست.",400); }
  const email=norm(body?.email).slice(0,254);
  const password=typeof body?.password==="string"?body.password:"";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<1 || password.length>256) return fail("ایمیل یا رمز عبور نادرست است.",401);
  const ownerEmail=norm(await getSetting(env,"OWNER_EMAIL"));
  const account=ownerEmail && email===ownerEmail
    ? await env.DB.prepare("SELECT u.id,u.email,u.display_name FROM users u JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id WHERE lower(u.email)=? AND r.name='Admin' LIMIT 1").bind(email).first()
    : await env.DB.prepare("SELECT id,email,display_name FROM users WHERE auth_provider='email' AND lower(email)=? LIMIT 1").bind(email).first();
  let credential=account?await env.DB.prepare("SELECT password_hash,password_salt,iterations FROM user_credentials WHERE user_id=?").bind(account.id).first():null;
  if(!account || !credential) return fail("ایمیل یا رمز عبور نادرست است.",401);
  const supplied=await derivePassword(password,bytesFromHex(credential.password_salt),Number(credential.iterations));
  if(!constantTimeEqual(supplied,credential.password_hash)) return fail("ایمیل یا رمز عبور نادرست است.",401);
  const now=Math.floor(Date.now()/1000),sessionToken=randomToken()+randomToken();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
  await env.DB.prepare("DELETE FROM auth_rate_limits WHERE updated_at<?").bind(now-172800).run();
  await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),account.id,now+86400,now).run();
  await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("email_login:"+email).run();
  return new Response(JSON.stringify({authenticated:true}),{status:200,headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "set-cookie":"ml_session="+sessionToken+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400"
  }});
}

async function emailPasswordRegister(request, env) {
  const fail=(message,status=400,headers={})=>new Response(JSON.stringify({error:message}),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
  if(request.method!=="POST") return fail("روش درخواست پشتیبانی نمی‌شود.",405);
  if(request.headers.get("Origin")!==new URL(request.url).origin) return fail("درخواست نامعتبر است.",403);
  const rate=await checkLoginRateLimit(request,env);
  if(!rate.allowed) return fail("تعداد درخواست‌های ثبت‌نام بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",429,{"retry-after":String(rate.retryAfter)});
  const body=await request.json().catch(()=>null);
  if(!body) return fail("اطلاعات ثبت‌نام معتبر نیست.",400);
  const email=norm(body.email).slice(0,254);
  const password=typeof body.password==="string"?body.password:"";
  const displayName=String(body.displayName||"").trim().slice(0,80)||email.split("@")[0];
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("نشانی ایمیل معتبر نیست.",400);
  if(password.length<8 || password.length>256) return fail("رمز عبور باید حداقل ۸ و حداکثر ۲۵۶ نویسه باشد.",400);
  if(displayName.length<2) return fail("نام نمایشی باید حداقل ۲ نویسه باشد.",400);
  const ownerEmail=norm(await getSetting(env,"OWNER_EMAIL"));
  if(ownerEmail && email===ownerEmail) return fail("این ایمیل برای حساب مدیر رزرو شده است.",409);
  const duplicate=await env.DB.prepare("SELECT id FROM users WHERE lower(email)=? LIMIT 1").bind(email).first();
  if(duplicate) return fail("این ایمیل قبلاً ثبت شده است. وارد حساب شوید.",409);
  const memberRole=await env.DB.prepare("SELECT id FROM roles WHERE name='Member'").first();
  if(!memberRole) return fail("امکان ثبت‌نام در حال حاضر فعال نیست.",503);
  const credential=await createPasswordCredential(password);
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users(auth_provider,provider_user_id,email,display_name) VALUES('email',?,?,?)").bind(email,email,displayName),
      env.DB.prepare("INSERT INTO user_roles(user_id,role_id) SELECT id,? FROM users WHERE auth_provider='email' AND provider_user_id=?").bind(memberRole.id,email),
      env.DB.prepare("INSERT INTO user_credentials(user_id,password_hash,password_salt,iterations) SELECT id,?,?,? FROM users WHERE auth_provider='email' AND provider_user_id=?").bind(credential.hash,credential.salt,credential.iterations,email)
    ]);
  } catch {
    return fail("ثبت‌نام انجام نشد؛ ممکن است ایمیل قبلاً استفاده شده باشد.",409);
  }
  const account=await env.DB.prepare("SELECT id FROM users WHERE auth_provider='email' AND provider_user_id=?").bind(email).first();
  if(!account) return fail("ساخت حساب انجام نشد.",500);
  const now=Math.floor(Date.now()/1000),sessionToken=randomToken()+randomToken();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
  await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),account.id,now+86400,now).run();
  await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("member_registered:"+account.id).run();
  return new Response(JSON.stringify({authenticated:true}),{status:201,headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "set-cookie":"ml_session="+sessionToken+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400"
  }});
}

async function githubAuth(request, env, url) {
  const [clientId,clientSecret,redirectUri,ownerEmail]=await Promise.all([
    getSetting(env,"GITHUB_CLIENT_ID"),getSetting(env,"GITHUB_CLIENT_SECRET"),
    getSetting(env,"GITHUB_REDIRECT_URI"),getSetting(env,"OWNER_EMAIL")
  ]);
  if(!redirectUri) return authFailure("نشانی بازگشت OAuth تنظیم نشده است.",503);
  const appOrigin=new URL(redirectUri).origin;
  const clearState="gh_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=0";
  if((url.pathname==="/auth/github" || url.pathname==="/auth/github/mobile") && request.method==="GET") {
    if(!clientId || !clientSecret) return authFailure("تنظیمات ورود GitHub کامل نیست.",503);
    const rate=await checkLoginRateLimit(request,env);
    if(!rate.allowed) return authFailure("تعداد درخواست‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",429,{"retry-after":String(rate.retryAfter)});
    const state=(url.pathname==="/auth/github/mobile"?"mobile.":"")+randomToken();
    const authorize=new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id",clientId);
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
    if(!clientId || !clientSecret) return new Response("تنظیمات OAuth کامل نیست.",{status:503,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    try {
      const tokenResponse=await fetch("https://github.com/login/oauth/access_token",{
        method:"POST",
        headers:{"accept":"application/json","content-type":"application/json"},
        body:JSON.stringify({client_id:clientId,client_secret:clientSecret,code:url.searchParams.get("code"),redirect_uri:redirectUri})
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
      const primaryEmail=Array.isArray(emails)?emails.find(e=>e.verified===true && e.primary===true):null;
      if(!primaryEmail) throw new Error("verified_primary_email_missing");
      const email=norm(primaryEmail.email);
      const displayName=String(githubUser.name||githubUser.login||"").slice(0,160);
      let account=await env.DB.prepare("SELECT id FROM users WHERE auth_provider='github' AND provider_user_id=?").bind(String(githubUser.id)).first();
      if(account) {
        await env.DB.prepare("UPDATE users SET email=?,display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(email,displayName,account.id).run();
      } else {
        const created=await env.DB.prepare("INSERT INTO users(auth_provider,provider_user_id,email,display_name) VALUES('github',?,?,?)").bind(String(githubUser.id),email,displayName).run();
        account={id:created.meta.last_row_id};
      }
      if(norm(ownerEmail) && email===norm(ownerEmail)) {
        const adminRole=await env.DB.prepare("SELECT id FROM roles WHERE name='Admin'").first();
        if(adminRole) await env.DB.prepare("INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES(?,?)").bind(account.id,adminRole.id).run();
      }
      else {
        const memberRole=await env.DB.prepare("SELECT id FROM roles WHERE name='Member'").first();
        if(memberRole) await env.DB.prepare("INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES(?,?)").bind(account.id,memberRole.id).run();
      }
      const now=Math.floor(Date.now()/1000);
      await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
      await env.DB.prepare("DELETE FROM mobile_auth_codes WHERE expires_at<=?").bind(now).run();
      await env.DB.prepare("DELETE FROM auth_rate_limits WHERE updated_at<?").bind(now-172800).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("github_login:"+String(githubUser.id||"unknown")).run();
      if(expected.startsWith("mobile.")) {
        const mobileCode=randomToken();
        await env.DB.prepare("INSERT INTO mobile_auth_codes(code_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(mobileCode),account.id,now+180,now).run();
        const responseHeaders=new Headers({"location":"movielibrary://auth/callback?code="+encodeURIComponent(mobileCode),"cache-control":"no-store"});
        responseHeaders.append("set-cookie",clearState);
        return new Response(null,{status:302,headers:responseHeaders});
      }
      const sessionToken=randomToken()+randomToken();
      await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),account.id,now+86400,now).run();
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



async function githubMobileExchange(request, env) {
  const fail=(message,status=400)=>json({error:message},status);
  if(request.method!=="POST") return fail("روش درخواست پشتیبانی نمی‌شود.",405);
  if(request.headers.get("Origin")!==new URL(request.url).origin) return fail("درخواست نامعتبر است.",403);
  const body=await request.json().catch(()=>null);
  const code=typeof body?.code==="string"?body.code:"";
  if(!/^[A-Za-z0-9_-]{32,128}$/.test(code)) return fail("کد ورود معتبر نیست.",400);
  const now=Math.floor(Date.now()/1000);
  const redeemed=await env.DB.prepare("DELETE FROM mobile_auth_codes WHERE code_hash=? AND expires_at>? RETURNING user_id").bind(await hash(code),now).first();
  if(!redeemed?.user_id) return fail("کد ورود منقضی یا قبلاً استفاده شده است. دوباره وارد شوید.",401);
  const sessionToken=randomToken()+randomToken();
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
  await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),redeemed.user_id,now+86400,now).run();
  return new Response(JSON.stringify({authenticated:true}),{status:200,headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "set-cookie":"ml_session="+sessionToken+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400"
  }});
}

async function accountManagement(request, env) {
  const fail=(message,status=400)=>json({error:message},status);
  if(!["GET","POST"].includes(request.method)) return fail("روش درخواست پشتیبانی نمی‌شود.",405);
  const user=await currentUser(request,env);
  if(!user) return fail("برای مدیریت حساب ابتدا وارد شوید.",401);
  if(!user.roles.includes("Admin")) return fail("این بخش فقط برای حساب مدیر فعال است.",403);
  if(request.method==="GET") {
    const credential=await env.DB.prepare("SELECT created_at,updated_at FROM user_credentials WHERE user_id=?").bind(user.id).first();
    return json({user:{email:user.email,display_name:user.display_name,provider:user.auth_provider,roles:user.roles},hasPassword:!!credential,passwordUpdatedAt:credential?.updated_at||null});
  }
  if(request.headers.get("Origin")!==new URL(request.url).origin) return fail("درخواست نامعتبر است.",403);
  const body=await request.json().catch(()=>null);
  if(!body) return fail("اطلاعات ارسالی معتبر نیست.",400);
  const password=typeof body.newPassword==="string"?body.newPassword:"";
  const currentPassword=typeof body.currentPassword==="string"?body.currentPassword:"";
  if(password.length<12 || password.length>256) return fail("رمز عبور باید حداقل ۱۲ و حداکثر ۲۵۶ نویسه باشد.",400);
  const existing=await env.DB.prepare("SELECT password_hash,password_salt,iterations FROM user_credentials WHERE user_id=?").bind(user.id).first();
  if(existing) {
    if(!currentPassword) return fail("برای تغییر رمز، رمز فعلی را وارد کنید.",400);
    const supplied=await derivePassword(currentPassword,bytesFromHex(existing.password_salt),Number(existing.iterations));
    if(!constantTimeEqual(supplied,existing.password_hash)) return fail("رمز فعلی صحیح نیست.",401);
  }
  const credential=await createPasswordCredential(password);
  await env.DB.prepare("INSERT INTO user_credentials(user_id,password_hash,password_salt,iterations,created_at,updated_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET password_hash=excluded.password_hash,password_salt=excluded.password_salt,iterations=excluded.iterations,updated_at=CURRENT_TIMESTAMP")
    .bind(user.id,credential.hash,credential.salt,credential.iterations).run();
  const sessionToken=cookieValue(request,"ml_session");
  await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND id<>?").bind(user.id,await hash(sessionToken)).run();
  await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind(existing?"account_password_changed":"account_password_created").run();
  return json({ok:true,message:existing?"رمز عبور با موفقیت تغییر کرد.":"رمز عبور با موفقیت تعیین شد."});
}

export { hash, currentUser, authenticatedUser, can, cookieValue, randomToken, authFailure, checkLoginRateLimit, emailPasswordAuth, emailPasswordRegister, githubAuth, githubMobileExchange, accountManagement };
