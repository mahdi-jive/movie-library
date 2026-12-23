const ALLOWED_SIZES = new Set(["w185", "w342", "w500", "w780"]);
const MAX_BYTES = 5 * 1024 * 1024;
const CACHE_TTL = 30 * 24 * 60 * 60;
const MAIN_MEDIA_ORIGIN = "https://movie-library.buildordev.workers.dev";

function fail(body, status, extra = {}) {
  return new Response(body, { status, headers: {
    "content-type":"text/plain; charset=utf-8",
    "cache-control":"no-store",
    "x-content-type-options":"nosniff",
    ...extra
  }});
}
async function readLimited(body) {
  if (!body) return new Uint8Array();
  const reader=body.getReader(), chunks=[]; let total=0;
  try {
    while(true) {
      const part=await reader.read();
      if(part.done) break;
      total+=part.value.byteLength;
      if(total>MAX_BYTES){await reader.cancel();throw new Error("too_large");}
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes=new Uint8Array(total); let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes;
}
function makeHeaders(upstream,status) {
  const h=new Headers({
    "content-type":upstream.headers.get("content-type")||"image/jpeg",
    "cache-control":"public, max-age=31536000, immutable",
    "cdn-cache-control":"public, max-age="+CACHE_TTL,
    "access-control-allow-origin":"*",
    "cross-origin-resource-policy":"cross-origin",
    "x-content-type-options":"nosniff",
    "x-image-proxy-cache":status
  });
  const etag=upstream.headers.get("etag"); if(etag) h.set("etag",etag);
  return h;
}
function parseTarget(pathname) {
  const d1=pathname.match(/^\/d1\/(.+)$/);
  if(d1) {
    let key;
    try { key=decodeURIComponent(d1[1]); } catch { return null; }
    if(!key||key.length>180||key.startsWith("/")||key.includes("..")||!/^[-A-Za-z0-9_./]+$/.test(key)) return null;
    return {cachePath:"/d1/"+encodeURIComponent(key),url:MAIN_MEDIA_ORIGIN+"/media/v2/"+encodeURIComponent(key)};
  }
  const tmdb=pathname.match(/^\/tmdb\/(w185|w342|w500|w780)\/([A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp))$/i);
  if(tmdb&&ALLOWED_SIZES.has(tmdb[1])) {
    return {cachePath:"/tmdb/"+tmdb[1]+"/"+tmdb[2],url:"https://image.tmdb.org/t/p/"+tmdb[1]+"/"+tmdb[2]};
  }
  return null;
}
export default { async fetch(request) {
  if(request.method!=="GET"&&request.method!=="HEAD") return fail("Method not allowed",405,{allow:"GET, HEAD"});
  const url=new URL(request.url);
  if(url.search||url.pathname.includes("..")) return fail("Not found",404);
  const target=parseTarget(url.pathname);
  if(!target) return fail("Not found",404);
  const cacheRequest=new Request("https://movie-library-images-cache.invalid"+target.cachePath);
  const cache=caches.default;
  try {
    const cached=await cache.match(cacheRequest);
    if(cached) {
      const h=new Headers(cached.headers); h.set("x-image-proxy-cache","HIT");
      return new Response(request.method==="HEAD"?null:cached.body,{status:cached.status,headers:h});
    }
  } catch {}
  let upstream;
  try {
    upstream=await fetch(target.url,{method:"GET",redirect:"error",headers:{accept:"image/jpeg,image/png,image/webp"},signal:AbortSignal.timeout(10000)});
  } catch { return fail("Image source unavailable",502); }
  if(!upstream.ok){await upstream.body?.cancel();return fail("Image not found",upstream.status===404?404:502);}
  const mime=(upstream.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
  if(!["image/jpeg","image/png","image/webp"].includes(mime)){await upstream.body?.cancel();return fail("Unsupported image type",415);}
  if(Number(upstream.headers.get("content-length")||0)>MAX_BYTES){await upstream.body?.cancel();return fail("Image too large",413);}
  let bytes; try { bytes=await readLimited(upstream.body); } catch { return fail("Image too large",413); }
  if(!bytes.byteLength) return fail("Empty image",502);
  const headers=makeHeaders(upstream,"MISS"); headers.set("content-length",String(bytes.byteLength));
  const result=new Response(bytes.slice(),{status:200,headers});
  try { await cache.put(cacheRequest,result.clone()); } catch {}
  return request.method==="HEAD"?new Response(null,{status:200,headers}):result;
} };