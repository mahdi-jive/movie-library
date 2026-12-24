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


test("MCP tools/call returns a standard CallToolResult", async () => {
  const token="mcp_"+ "A".repeat(86);
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  const tokenHash=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
  const db={
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              if(sql.includes("SELECT id,scopes,expires_at")) return {id:1,scopes:'["library.read"]',expires_at:Math.floor(Date.now()/1000)+3600,revoked_at:null,rate_window_started_at:0,rate_requests:0};
              if(sql.includes("UPDATE mcp_access_tokens")) return {id:1};
              if(sql.includes("SELECT COUNT(*) AS films")) return {films:1,first_year:2020,latest_year:2020,average_imdb_rating:7.5};
              if(sql.includes("SUM(CASE")) return {missing_title_fa:0,missing_synopsis:0,missing_director:0,missing_country:0,missing_imdb_url:0,unknown_dub_status:0,missing_tmdb_id:0};
              if(sql.includes("SELECT COUNT(*) AS groups")) return {groups:0};
              return {};
            },
            async all() {
              if(sql.includes("SELECT release_year,COUNT(*)")) return {results:[{release_year:2020,count:1}]};
              return {results:[]};
            }
          };
        }
      };
    }
  };
  const request=new Request("https://example.test/mcp",{
    method:"POST",
    headers:{authorization:"Bearer "+token,"content-type":"application/json"},
    body:JSON.stringify({jsonrpc:"2.0",id:7,method:"tools/call",params:{name:"get_content_overview",arguments:{}}})
  });
  const response=await mcpHandler(request,{DB:db});
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.jsonrpc,"2.0");
  assert.equal(payload.id,7);
  assert.ok(Array.isArray(payload.result.content));
  assert.equal(payload.result.content[0].type,"text");
  assert.equal(typeof payload.result.content[0].text,"string");
  assert.equal(payload.result.isError,undefined,payload.result.content?.[0]?.text||JSON.stringify(payload));
  assert.equal(payload.result.structuredContent.films,1,JSON.stringify(payload));
  assert.equal(payload.result.isError,undefined);
});
