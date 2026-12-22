const definitions = [
  { key: "GITHUB_CLIENT_ID", label: "شناسه برنامه GitHub", secret: true },
  { key: "GITHUB_CLIENT_SECRET", label: "رمز برنامه GitHub", secret: true },
  { key: "GITHUB_REDIRECT_URI", label: "نشانی بازگشت GitHub", secret: false },
  { key: "OWNER_EMAIL", label: "ایمیل مدیر اصلی", secret: false },
  { key: "TMDB_API_READ_ACCESS_TOKEN", label: "توکن دسترسی TMDB", secret: true }
];

const encoder = new TextEncoder();
const salt = encoder.encode("movie-library-settings-encryption-v1");

async function encryptionKey(env) {
  const master = env.GITHUB_CLIENT_SECRET || env.GITHUB_CLIENT_ID;
  if (!master) throw new Error("برای ذخیره امن تنظیمات، ابتدا حداقل یکی از مقادیر OAuth در Cloudflare باید تنظیم شده باشد.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(master), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

async function encryptValue(env, value) {
  const key = await encryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return toBase64(new Uint8Array([...iv, ...new Uint8Array(encrypted)]));
}

async function decryptValue(env, value) {
  const key = await encryptionKey(env);
  const bytes = fromBase64(value);
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));
  return new TextDecoder().decode(decrypted);
}

export async function getSetting(env, name) {
  if (!definitions.some(item => item.key === name)) return env[name] || "";
  const row = await env.DB.prepare("SELECT encrypted_value FROM app_settings WHERE setting_key=?").bind(name).first();
  if (row?.encrypted_value) return decryptValue(env, row.encrypted_value);
  return env[name] || "";
}

export async function getSettings(env) {
  const key = await encryptionKey(env);
  void key;
  for (const item of definitions) {
    const existing = await env.DB.prepare("SELECT setting_key FROM app_settings WHERE setting_key=?").bind(item.key).first();
    const fallback = env[item.key];
    if (!existing && typeof fallback === "string" && fallback.length) {
      const encrypted = await encryptValue(env, fallback);
      await env.DB.prepare("INSERT OR IGNORE INTO app_settings(setting_key,encrypted_value,source) VALUES(?,?,'cloudflare')").bind(item.key, encrypted).run();
    }
  }
  const rows = await env.DB.prepare("SELECT setting_key,source FROM app_settings").all();
  const stored = new Map(rows.results.map(row => [row.setting_key, row.source]));
  return definitions.map(item => ({
    key: item.key,
    label: item.label,
    secret: item.secret,
    configured: !!(stored.has(item.key) || env[item.key]),
    source: stored.get(item.key) || (env[item.key] ? "cloudflare" : "none")
  }));
}

export async function saveSettings(env, values, resetKeys = []) {
  const allowed = new Set(definitions.map(item => item.key));
  for (const name of resetKeys) {
    if (!allowed.has(name)) throw new Error("کلید تنظیمات معتبر نیست.");
    await env.DB.prepare("DELETE FROM app_settings WHERE setting_key=?").bind(name).run();
  }
  for (const [name, raw] of Object.entries(values || {})) {
    if (!allowed.has(name) || typeof raw !== "string") throw new Error("ساختار تنظیمات معتبر نیست.");
    const value = raw.trim();
    if (!value) continue;
    if (value.length > 4096) throw new Error("طول مقدار تنظیمات بیش از حد مجاز است.");
    const encrypted = await encryptValue(env, value);
    await env.DB.prepare("INSERT INTO app_settings(setting_key,encrypted_value,source) VALUES(?,?,'database') ON CONFLICT(setting_key) DO UPDATE SET encrypted_value=excluded.encrypted_value,source='database',updated_at=CURRENT_TIMESTAMP").bind(name, encrypted).run();
  }
  return getSettings(env);
}
