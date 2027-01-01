import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const srcData = path.join(rootDir, "data");
const destData = path.join(rootDir, "dist", "data");
const srcHistory = path.join(srcData, "history");
const destHistory = path.join(destData, "history");

mkdirSync(destData, { recursive: true });

for (const filename of ["latest.json", "seed-repos.json"]) {
  const from = path.join(srcData, filename);
  if (existsSync(from)) {
    cpSync(from, path.join(destData, filename));
  }
}

if (existsSync(srcHistory)) {
  mkdirSync(destHistory, { recursive: true });
  for (const file of readdirSync(srcHistory)) {
    if (file.endsWith(".json")) {
      cpSync(path.join(srcHistory, file), path.join(destHistory, file));
    }
  }
}

console.log("[copy-open-data] Copied open JSON snapshots into dist/data/");
