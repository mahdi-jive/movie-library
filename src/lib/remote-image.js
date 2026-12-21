const MAX_REMOTE_IMAGE_BYTES = 8 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg","image/png","image/webp","image/gif","image/avif"]);

export function validateRemoteImageUrl(value) {
  let url;
  try { url = new URL(String(value || "").trim()); }
  catch { throw new Error("نشانی تصویر معتبر نیست."); }
  if (!["http:","https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("فقط نشانی مستقیم HTTP یا HTTPS قابل استفاده است.");
  }
  if (url.port && !["80","443"].includes(url.port)) {
    throw new Error("درگاه سفارشی برای دریافت تصویر مجاز نیست.");
  }
  const host = url.hostname.toLowerCase().replace(/\.$/,"");
  if (!host.includes(".") || host.includes(":") ||
      host === "localhost" || host.endsWith(".localhost") ||
      [".local",".internal",".lan",".home",".test",".invalid",".example",".onion"].some(suffix => host.endsWith(suffix)) ||
      /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || /^\d+$/.test(host)) {
    throw new Error("نشانی شبکه داخلی یا میزبان غیرعمومی قابل دریافت نیست.");
  }
  url.hash = "";
  return url;
}

function detectImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") return "image/webp";
  if (bytes.length >= 6 && ["GIF87a","GIF89a"].includes(String.fromCharCode(...bytes.slice(0,6)))) return "image/gif";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(4,12)).startsWith("ftyp") &&
      /^(?:ftypavif|ftypavis)$/.test(String.fromCharCode(...bytes.slice(4,12)))) return "image/avif";
  return null;
}

async function readBoundedBody(body, limit) {
  if (!body) throw new Error("فایل تصویر خالی است.");
  const reader = body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error("حجم تصویر منبع بیشتر از ۸ مگابایت است.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function fetchRemoteImage(value) {
  let target = validateRemoteImageUrl(value);
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetch(target.href, {
      method: "GET",
      redirect: "manual",
      headers: { accept: "image/avif,image/webp,image/png,image/jpeg,image/gif" },
      signal: AbortSignal.timeout(10000)
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location || redirects === 3) throw new Error("مسیر تصویر بیش از حد تغییر مسیر داد.");
      target = validateRemoteImageUrl(new URL(location, target).href);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error("دریافت تصویر از نشانی واردشده ناموفق بود.");
    }
    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > MAX_REMOTE_IMAGE_BYTES) {
      await response.body?.cancel();
      throw new Error("حجم تصویر منبع بیشتر از ۸ مگابایت است.");
    }
    const bytes = await readBoundedBody(response.body, MAX_REMOTE_IMAGE_BYTES);
    const mimeType = detectImageType(bytes);
    if (!mimeType || !SUPPORTED_IMAGE_TYPES.has(mimeType)) throw new Error("محتوای نشانی واردشده یک تصویر پشتیبانی‌شده نیست.");
    return { bytes, mimeType };
  }
  throw new Error("دریافت تصویر انجام نشد.");
}
