import test from "node:test";
import assert from "node:assert/strict";
import { emailPasswordRegister } from "../src/services/auth.js";
import { api } from "../src/routes/api.js";

test("member registration rejects non-POST requests without database access", async () => {
  const request = new Request("https://movie-library.test/auth/register", { method: "GET" });
  const response = await emailPasswordRegister(request, {});
  assert.equal(response.status, 405);
});

test("member registration rejects cross-origin requests", async () => {
  const request = new Request("https://movie-library.test/auth/register", {
    method: "POST",
    headers: { origin: "https://attacker.example", "content-type": "application/json" },
    body: JSON.stringify({ email: "member@example.com", password: "password123" })
  });
  const response = await emailPasswordRegister(request, {});
  assert.equal(response.status, 403);
});

test("recommendation API requires an authenticated member", async () => {
  const request = new Request("https://movie-library.test/api/recommendations/next");
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 401);
});

test("recommendation state API rejects anonymous requests", async () => {
  const request = new Request("https://movie-library.test/api/recommendations/12/state", {
    method: "POST",
    headers: { origin: "https://movie-library.test", "content-type": "application/json" },
    body: JSON.stringify({ state: "seen" })
  });
  const response = await api(request, {}, new URL(request.url));
  assert.equal(response.status, 401);
});
