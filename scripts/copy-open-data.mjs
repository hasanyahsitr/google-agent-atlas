import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const srcData = path.join(rootDir, "data");
const destData = path.join(rootDir, "dist", "data");

function copyJsonDir(relDir) {
  const from = path.join(srcData, relDir);
  if (!existsSync(from)) return;
  const to = path.join(destData, relDir);
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      copyJsonDir(path.join(relDir, entry.name));
    } else if (entry.name.endsWith(".json") || entry.name.endsWith(".md")) {
      cpSync(path.join(from, entry.name), path.join(to, entry.name));
    }
  }
}

mkdirSync(destData, { recursive: true });

for (const filename of ["latest.json", "seed-repos.json", "community-repos.json"]) {
  const from = path.join(srcData, filename);
  if (existsSync(from)) {
    cpSync(from, path.join(destData, filename));
  }
}

copyJsonDir("history");
copyJsonDir("catalog");
copyJsonDir("digests");

console.log("[copy-open-data] Copied open JSON snapshots, catalog shards, community registry & digests into dist/data/");
