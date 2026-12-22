const API_BASE = "https://api.themoviedb.org/3";
const CACHE_TTL_SECONDS = 300;

function accessToken(env) {
  return String(env.TMDB_ACCESS_TOKEN || env.TMDB_API_KEY || "").trim();
}

async function tmdbRequest(env, endpoint, params = {}) {
  const token = accessToken(env);
  if (!token) return { ok: false, status: 503, error: "توکن دسترسی TMDB روی Worker تنظیم نشده است." };

  const url = new URL(API_BASE + endpoint);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }

  const cacheKey = new Request("https://tmdb-cache.movie-library.internal/" + encodeURIComponent(url.pathname + url.search));
  const cache = globalThis.caches?.default;
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) return { ok: true, status: 200, data: await cached.json(), cached: true };
    } catch {}
  }

  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { Authorization: "Bearer " + token, accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
  } catch (error) {
    return { ok: false, status: 502, error: error?.name === "TimeoutError" ? "پاسخ TMDB در زمان مقرر دریافت نشد." : "ارتباط با TMDB برقرار نشد." };
  }

  if (!response.ok) {
    const status = response.status === 429 ? 429 : response.status >= 500 ? 502 : response.status;
    return { ok: false, status, error: response.status === 401 || response.status === 403
      ? "توکن TMDB معتبر نیست یا دسترسی آن کافی نیست."
      : response.status === 404 ? "فیلم در TMDB پیدا نشد."
      : response.status === 429 ? "محدودیت درخواست TMDB؛ کمی بعد دوباره تلاش کنید."
      : "TMDB درخواست را نپذیرفت (HTTP " + response.status + ")." };
  }

  let data;
  try { data = await response.json(); }
  catch { return { ok: false, status: 502, error: "پاسخ TMDB قابل خواندن نیست." }; }

  if (cache) {
    try {
      const cachedResponse = new Response(JSON.stringify(data), {
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + CACHE_TTL_SECONDS }
      });
      await cache.put(cacheKey, cachedResponse);
    } catch {}
  }
  return { ok: true, status: 200, data, cached: false };
}

export { tmdbRequest };
