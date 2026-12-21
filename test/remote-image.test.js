import test from "node:test";
import assert from "node:assert/strict";
import { validateRemoteImageUrl, fetchRemoteImage } from "../src/lib/remote-image.js";

test("remote image URL validation accepts public HTTP and HTTPS hosts", () => {
  assert.equal(validateRemoteImageUrl("https://cdn.example.org/poster.jpg").hostname, "cdn.example.org");
  assert.equal(validateRemoteImageUrl("http://images.films.net/poster.png").protocol, "http:");
});

test("remote image URL validation blocks local, private and unsafe destinations", () => {
  for (const value of [
    "http://localhost/poster.jpg",
    "http://127.0.0.1/poster.jpg",
    "http://192.168.1.2/poster.jpg",
    "http://169.254.169.254/latest/meta-data",
    "http://2130706433/poster.jpg",
    "http://metadata.google.internal/poster.jpg",
    "https://cdn.example.org:8443/poster.jpg",
    "ftp://cdn.example.org/poster.jpg",
    "https://user:password@cdn.example.org/poster.jpg"
  ]) assert.throws(() => validateRemoteImageUrl(value));
});

test("remote image fetch verifies actual image bytes and returns detected MIME type", async () => {
  const originalFetch = globalThis.fetch;
  const bytes = new Uint8Array([0x52,0x49,0x46,0x46,0x04,0,0,0,0x57,0x45,0x42,0x50]);
  globalThis.fetch = async () => new Response(bytes, { headers: { "content-type": "application/octet-stream" } });
  try {
    const result = await fetchRemoteImage("https://cdn.example.org/poster.webp");
    assert.equal(result.mimeType, "image/webp");
    assert.deepEqual([...result.bytes], [...bytes]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("remote image fetch rejects non-image responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("not an image", { headers: { "content-type": "text/plain" } });
  try {
    await assert.rejects(() => fetchRemoteImage("https://cdn.example.org/not-image"), /تصویر پشتیبانی‌شده نیست/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
