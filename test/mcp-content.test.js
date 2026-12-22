import test from "node:test";
import assert from "node:assert/strict";
import { CONTENT_TOOL_DEFINITIONS, callContentTool } from "../src/services/mcp-content.js";

test("MCP content workflow exposes read, write and separately scoped delete tools", () => {
  const names = CONTENT_TOOL_DEFINITIONS.map(x => x.name);
  for (const name of ["get_content_overview","list_library_films","get_library_film","find_library_duplicates","create_library_film","update_library_film","delete_library_film"]) {
    assert.ok(names.includes(name), name);
  }
});

test("MCP content reads require library.read", async () => {
  await assert.rejects(() => callContentTool("get_content_overview", {}, { DB: {} }, []), /library.read/);
});

test("MCP content writes require content.write", async () => {
  await assert.rejects(() => callContentTool("create_library_film", {}, { DB: {} }, ["library.read"]), /content.write/);
});

test("MCP permanent deletion requires its own content.delete scope", async () => {
  await assert.rejects(() => callContentTool("delete_library_film", { film_id: 1, confirm_title_original: "x" }, { DB: {} }, ["library.read","content.write"]), /content.delete/);
});
