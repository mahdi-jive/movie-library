import { api } from "./routes/api.js";
import { githubAuth, githubMobileExchange, emailPasswordAuth, emailPasswordRegister, accountManagement } from "./services/auth.js";
import { json } from "./lib/http.js";
import { OPENAPI } from "./openapi.js";

async function serveAssets(request, env, url) {
  const isSharedCollectionPage = request.method === "GET" && /^\/collections\/[A-Za-z0-9_-]{12,32}\/?$/.test(url.pathname);
  const assetRequest = isSharedCollectionPage ? new Request(new URL("/", url.origin), request) : request;
  const response = await env.ASSETS.fetch(assetRequest);
  if (!response.ok || request.method !== "GET" || !(isSharedCollectionPage || ["/", "/assets/js/app.js"].includes(url.pathname))) {
    return response;
  }

  let content = await response.text();

  if (url.pathname === "/" || isSharedCollectionPage) {
    const modalPattern = /<dialog\b(?=[^>]*\bid=["']login-modal["'])[^>]*>[\s\S]*?<\/dialog>/i;
    const loginMarkup = '<dialog id="login-modal" class="modal"><div class="loginbox"><button class="close" id="login-close" style="float:left">×</button><div class="logo">♙</div><h2>ورود به حساب</h2><p>با حساب ایمیل مدیر یا GitHub وارد شوید.</p><form id="email-login-form"><label>ایمیل<input class="field" name="email" type="email" autocomplete="username" required maxlength="254"></label><label>رمز عبور<input class="field" name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button class="btn primary" type="submit" id="email-login-submit">ورود با ایمیل</button></form><div class="section-help">یا</div><a class="btn primary" href="/auth/github">ورود با GitHub</a><p id="login-error" role="alert"></p></div></dialog>';

    if (!content.includes('id="email-login-form"')) {
      if (modalPattern.test(content)) content = content.replace(modalPattern, loginMarkup);
      else content = content.replace(/<\/body>/i, loginMarkup + "</body>");
    } else if (!content.includes('href="/auth/github"')) {
      content = content.replace(
        modalPattern,
        modal => modal.replace(/<\/dialog>/i, '<div class="section-help">یا</div><a class="btn primary" href="/auth/github">ورود با GitHub</a></dialog>')
      );
    }
  }

  if (url.pathname === "/assets/js/app.js" && !content.includes("email-login-form")) {
    const anchor = "$('#login-open').onclick=()=>login.showModal();";
    const handler = `$('#email-login-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=$('#email-login-submit'),error=$('#login-error');button.disabled=true;error.textContent='در حال ورود...';try{const data=Object.fromEntries(new FormData(form));const r=await fetch('/auth/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const result=await r.json().catch(()=>({}));if(!r.ok)throw new Error(result.error||'ورود ناموفق بود.');form.reset();login.close();await refreshMe();if(me?.authenticated&&me.permissions?.includes('films.create')){setView(true);adminPage=1;writeAdminUrl(true);await loadAdmin()}else{setView(false);await loadPublic()}}catch(err){error.textContent=err.message}finally{button.disabled=false}};
`;
    if (content.includes(anchor)) content = content.replace(anchor, handler + anchor);
  }

  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  return new Response(content, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
    if (request.method === "OPTIONS") return new Response(null, { status: 204 });
    if (url.pathname === "/auth/email") return await emailPasswordAuth(request, env);
    if (url.pathname === "/auth/github/mobile/exchange") return await githubMobileExchange(request, env);
    if (url.pathname === "/auth/register") return await emailPasswordRegister(request, env);
    if (url.pathname === "/api/account") return await accountManagement(request, env);
    if (url.pathname === "/auth/github" || url.pathname === "/auth/github/mobile" || url.pathname === "/auth/github/callback") {
      const authResponse = await githubAuth(request, env, url);
      if (authResponse) return authResponse;
    }
    if (url.pathname === "/openapi.json" && request.method === "GET") return json(OPENAPI);
    if (url.pathname.startsWith("/media/") && request.method === "GET") {
      const cache = caches.default;
      const cacheRequest = new Request(new URL(url.pathname + "?v=2", url.origin), request);
      const cached = await cache.match(cacheRequest);
      if (cached) return cached;
      let key;
      try {
        const mediaPath = url.pathname.slice("/media/".length);
        key = decodeURIComponent(mediaPath.startsWith("v2/") ? mediaPath.slice(3) : mediaPath);
      } catch {
        return new Response("Not found", { status: 404 });
      }
      if (!key || key.includes("..") || key.startsWith("/")) return new Response("Not found", { status: 404 });
      const image = await env.DB.prepare("SELECT b.data,i.mime_type,i.size_bytes FROM film_image_blobs b JOIN film_images i ON i.object_key=b.object_key WHERE b.object_key=?").bind(key).first();
      if (!image) return new Response("Not found", { status: 404 });
      const bytes = new Uint8Array(image.data);
      if (!bytes.byteLength || bytes.byteLength !== Number(image.size_bytes)) {
        return new Response("Invalid image data", { status: 500 });
      }
      const response = new Response(bytes.slice(), { headers: {
        "content-type": image.mime_type,
        "content-length": String(bytes.byteLength),
        "etag": '"'+key+'"',
        "x-content-type-options": "nosniff",
        "cache-control": "public, max-age=31536000, immutable"
      }});
      await cache.put(cacheRequest, response.clone());
      return response;
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        const cacheablePublicList = request.method === "GET" &&
          url.pathname === "/api/v1/films" &&
          url.searchParams.get("admin") !== "1" &&
          !request.headers.has("Authorization") &&
          !request.headers.has("Cookie");
        if (cacheablePublicList) {
          const cache = caches.default;
          const canonicalUrl = new URL(url.href);
          canonicalUrl.searchParams.sort();
          const cacheKey = new Request(canonicalUrl.toString(), { method: "GET" });
          let cached = null;
          try { cached = await cache.match(cacheKey); } catch {}
          if (cached) return cached;
          const response = await api(request, env, url);
          if (response.ok) {
            const headers = new Headers(response.headers);
            // Keep public film lists fresh while reducing repeated D1 reads.
            headers.set("cache-control", "public, max-age=0, s-maxage=1800");
            const cacheable = new Response(response.body, {
              status: response.status,
              statusText: response.statusText,
              headers
            });
            try { await cache.put(cacheKey, cacheable.clone()); } catch {}
            return cacheable;
          }
          return response;
        }
        return await api(request, env, url);
      } catch (error) {
        try { await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("error:" + url.pathname + ":" + String(error?.message || "Unhandled API error").slice(0,160)).run(); } catch {}
        return json({ error: "خطای داخلی سرور رخ داد. جزئیات در گزارش خطا ثبت شد." }, 500);
      }
    }
    if (env.ASSETS) return await serveAssets(request, env, url);
    return new Response("Not found", { status: 404 });
    } catch (error) {
      const message = String(error?.message || "Unhandled Worker exception").slice(0, 160);
      try {
        await env.DB?.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)")
          .bind("unhandled:" + url.pathname + ":" + message).run();
      } catch {}
      return json({ error: "خطای داخلی سرور رخ داد. جزئیات در گزارش خطا ثبت شد." }, 500, {
        "cache-control": "no-store"
      });
    }
  }
};
