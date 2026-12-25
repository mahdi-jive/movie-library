import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

const ignored = new Set([".git", "node_modules", ".wrangler"]);
const extensions = new Set([".js", ".mjs", ".cjs"]);
const roots = ["src", "public", "tests", "scripts"];
const files = [];

async function collect(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) await collect(join(directory, entry.name));
      continue;
    }

    if (entry.isFile() && extensions.has(entry.name.slice(entry.name.lastIndexOf(".")))) {
      files.push(join(directory, entry.name));
    }
  }
}

for (const root of roots) await collect(root);
files.sort();

if (files.length === 0) {
  console.error("No JavaScript files found to validate.");
  process.exit(1);
}

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    console.error(`Syntax check failed: ${relative(process.cwd(), file)}`);
    if (result.stdout) process.stderr.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
  }
}

if (failed) process.exit(1);
console.log(`JavaScript syntax validation passed (${files.length} files).`);
