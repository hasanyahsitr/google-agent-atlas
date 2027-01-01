import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { validateDataset, validateHistorySnapshot } from "./sync-utils.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const targets = ["data/seed-repos.json", "data/latest.json"];

let totalErrors = 0;

for (const rel of targets) {
  const full = path.join(rootDir, rel);
  if (!existsSync(full)) {
    console.error(`[validate-data] MISSING required file: ${rel}`);
    totalErrors++;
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

const historyDir = path.join(rootDir, "data", "history");
if (existsSync(historyDir)) {
  const files = readdirSync(historyDir).filter((f) => f.endsWith(".json")).sort();
  let historyCount = 0;
  for (const file of files) {
    const rel = `data/history/${file}`;
    const snap = JSON.parse(readFileSync(path.join(historyDir, file), "utf8"));
    const errors = validateHistorySnapshot(snap, rel);
    if (errors.length > 0) {
      for (const err of errors) console.error(`[validate-data] ${err}`);
      totalErrors += errors.length;
    } else {
      historyCount++;
    }
  }
  console.log(`[validate-data] OK data/history (${historyCount}/${files.length} snapshots)`);
}

if (totalErrors > 0) {
  process.exit(1);
}
