import test from "node:test";
import assert from "node:assert/strict";
import { mcpHandler } from "../src/routes/mcp.js";

test("MCP endpoint rejects requests without an integration token", async () => {
  const response=await mcpHandler(new Request("https://example.test/mcp",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize"})}),{});
  assert.equal(response.status,401);
});

test("MCP endpoint accepts POST only", async () => {
  const response=await mcpHandler(new Request("https://example.test/mcp",{method:"GET"}),{});
  assert.equal(response.status,405);
});
