import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { validateDataset } from "./sync-utils.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const targets = ["data/seed-repos.json", "data/latest.json"];

let totalErrors = 0;

for (const rel of targets) {
  const full = path.join(rootDir, rel);
  if (!existsSync(full)) {
    if (rel === "data/seed-repos.json") {
      console.error(`[validate-data] MISSING required file: ${rel}`);
      totalErrors++;
    } else {
      console.warn(`[validate-data] Skipping absent optional file: ${rel}`);
    }
    continue;
  }
  const dataset = JSON.parse(readFileSync(full, "utf8"));
  const errors = validateDataset(dataset, rel);
  if (errors.length > 0) {
    for (const err of errors) {
      console.error(`[validate-data] ${err}`);
    }
    totalErrors += errors.length;
  } else {
    console.log(
      `[validate-data] OK ${rel} (${dataset.stats.repos} repos, ${dataset.stats.orgs} orgs, ${dataset.ensemble_links.length} links)`
    );
  }
}

if (totalErrors > 0) {
  process.exit(1);
}
