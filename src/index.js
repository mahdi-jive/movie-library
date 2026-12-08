import { api } from "./routes/api.js";
import { githubAuth, emailPasswordAuth } from "./services/auth.js";
import { json } from "./lib/http.js";
import { OPENAPI } from "./openapi.js";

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
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response("Not found",{status:404});
}};
