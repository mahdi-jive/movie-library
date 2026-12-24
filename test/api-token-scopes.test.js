import test from "node:test";
import assert from "node:assert/strict";
import { authenticatedUser } from "../src/services/auth.js";

function mockEnv(scopesJson) {
  return {
    DB: {
      prepare(sql) {
        const statement = {
          args: [],
          bind(...args) { this.args = args; return this; },
          async first() {
            if (sql.includes("SELECT user_id,scopes_json FROM api_tokens")) return { user_id: 7, scopes_json: scopesJson };
            if (sql.includes("SELECT id,auth_provider,provider_user_id,email,display_name FROM users")) return { id: 7, auth_provider: "github", provider_user_id: "owner", email: "owner@example.test", display_name: "Owner" };
            return null;
          },
          async all() {
            if (sql.includes("SELECT r.name FROM user_roles")) return { results: [{ name: "Admin" }] };
            if (sql.includes("SELECT DISTINCT p.name FROM user_roles")) return { results: [{ name: "films.create" }, { name: "films.update" }, { name: "films.delete" }, { name: "users.roles.manage" }] };
            return { results: [] };
          },
          async run() { return { success: true }; }
        };
        return statement;
      }
    }
  };
}

test("API token permissions are restricted to its explicit scopes", async () => {
  const request = new Request("https://example.test/api/v1/films", {
    headers: { Authorization: "Bearer mlv1_testtoken" }
  });
  const user = await authenticatedUser(request, mockEnv('["films.create","films.update"]'));
  assert.deepEqual(user.permissions, ["films.create", "films.update"]);
  assert.deepEqual(user.tokenScopes, ["films.create", "films.update"]);
  assert.equal(user.permissions.includes("users.roles.manage"), false);
});

test("API token with no scopes grants no permissions", async () => {
  const request = new Request("https://example.test/api/v1/films", {
    headers: { Authorization: "Bearer mlv1_testtoken" }
  });
  const user = await authenticatedUser(request, mockEnv("[]"));
  assert.deepEqual(user.permissions, []);
});
