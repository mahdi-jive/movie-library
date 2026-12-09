import { api } from "./routes/api.js";
import { githubAuth, emailPasswordAuth } from "./services/auth.js";
import { json } from "./lib/http.js";
import { OPENAPI } from "./openapi.js";


async function serveAssets(request,env,url) {
  const response=await env.ASSETS.fetch(request);
  if(!response.ok || request.method!=="GET" || !["/","/assets/js/app.js"].includes(url.pathname)) return response;
  let content=await response.text();
  if(url.pathname==="/" && !content.includes('id="email-login-form"')) {
    const modalPattern=/<dialog\\b(?=[^>]*\\bid=["']login-modal["'])[^>]*>[\\s\\S]*?<\\/dialog>/i;
    const loginMarkup='<dialog id="login-modal" class="modal"><div class="loginbox"><button class="close" id="login-close" style="float:left">×</button><div class="logo">♙</div><h2>ورود به حساب</h2><p>با حساب ایمیل مدیر یا GitHub وارد شوید.</p><form id="email-login-form"><label>ایمیل<input class="field" name="email" type="email" autocomplete="username" required maxlength="254" value="mahdi.jive@gmail.com"></label><label>رمز عبور<input class="field" name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button class="btn primary" type="submit" id="email-login-submit">ورود با ایمیل</button></form><div class="section-help">یا</div><a class="btn outline" href="/auth/github">ورود با GitHub</a><p id="login-error" role="alert"></p></div></dialog>';
    if(modalPattern.test(content)) content=content.replace(modalPattern,loginMarkup);
    else content=content.replace(/<\\/body>/i,loginMarkup+"</body>");
  }
  if(url.pathname==="/" && !content.includes('href="/auth/github"')) {
    const modalPattern=/<dialog\\b(?=[^>]*\\bid=["']login-modal["'])[^>]*>[\\s\\S]*?<\\/dialog>/i;
    content=content.replace(modalPattern,modal=>modal.replace(/<\\/dialog>/i,'<div class="section-help">یا</div><a class="btn outline" href="/auth/github">ورود با GitHub</a></dialog>'));
  }
    const modalPattern=/<dialog\b(?=[^>]*\bid=["']login-modal["'])[^>]*>[\s\S]*?<\/dialog>/i;
    const loginMarkup='<dialog id="login-modal" class="modal"><div class="loginbox"><button class="close" id="login-close" style="float:left">×</button><div class="logo">♙</div><h2>ورود به حساب</h2><p>با حساب ایمیل مدیر یا GitHub وارد شوید.</p><form id="email-login-form"><label>ایمیل<input class="field" name="email" type="email" autocomplete="username" required maxlength="254" value="mahdi.jive@gmail.com"></label><label>رمز عبور<input class="field" name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button class="btn primary" type="submit" id="email-login-submit">ورود با ایمیل</button></form><div class="section-help">یا</div><a class="btn outline" href="/auth/github">ورود با GitHub</a><p id="login-error" role="alert"></p></div></dialog>';
    if(modalPattern.test(content)) content=content.replace(modalPattern,loginMarkup);
    else content=content.replace(/<\/body>/i,loginMarkup+"</body>");
  }
  if(url.pathname==="/assets/js/app.js" && !content.includes("email-login-form")) {
    const anchor="$('#login-open').onclick=()=>login.showModal();";
    const handler=`$('#email-login-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=$('#email-login-submit'),error=$('#login-error');button.disabled=true;error.textContent='در حال ورود...';try{const data=Object.fromEntries(new FormData(form));const r=await fetch('/auth/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const result=await r.json().catch(()=>({}));if(!r.ok)throw new Error(result.error||'ورود ناموفق بود.');form.reset();login.close();await refreshMe();if(me?.authenticated&&me.permissions?.includes('films.create')){setView(true);adminPage=1;writeAdminUrl(true);await loadAdmin()}else{setView(false);await loadPublic()}}catch(err){error.textContent=err.message}finally{button.disabled=false}};\n`;
    if(content.includes(anchor)) content=content.replace(anchor,handler+anchor);
  }
  const headers=new Headers(response.headers);
  headers.set("cache-control","no-store");
  return new Response(content,{status:response.status,statusText:response.statusText,headers});
}

export default { async fetch(request,env) {
  const url=new URL(request.url);
  if(request.method==="OPTIONS") return new Response(null,{status:204});
  if(url.pathname==="/auth/email") return emailPasswordAuth(request,env);
  if(url.pathname==="/auth/github" || url.pathname==="/auth/github/callback") { const authResponse=await githubAuth(request,env,url); if(authResponse) return authResponse; }
  if(url.pathname==="/openapi.json" && request.method==="GET") return json(OPENAPI);
  if(url.pathname.startsWith("/media/") && request.method==="GET"){
    if(!env.IMAGES)return new Response("Image storage unavailable",{status:503});
    let key;try{key=decodeURIComponent(url.pathname.slice("/media/".length));}catch{return new Response("Not found",{status:404});}
    if(!key || key.includes("..") || key.startsWith("/"))return new Response("Not found",{status:404});
    const object=await env.IMAGES.get(key);if(!object)return new Response("Not found",{status:404});
    const headers=new Headers();object.writeHttpMetadata(headers);headers.set("etag",object.httpEtag);headers.set("x-content-type-options","nosniff");headers.set("cache-control","public, max-age=31536000, immutable");
    return new Response(object.body,{headers});
  }
  if(url.pathname.startsWith("/api/")) return api(request,env,url);
  if (env.ASSETS) return serveAssets(request,env,url);
  return new Response("Not found",{status:404});
}};
